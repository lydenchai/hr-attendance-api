const { Attendance, Employee } = require("../models");
const telegramBot = require("../utils/telegram-bot");
const { Parser } = require("json2csv");
const { Op } = require("sequelize");

// Helper to get today's date and time in local format (YYYY-MM-DD for database consistency)
const getLocalDateTimeStrings = () => {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const dateStr = `${year}-${month}-${day}`; // Standard SQL Format YYYY-MM-DD

  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const timeStr = `${hours}:${minutes}:${seconds}`;

  return {
    dateStr,
    timeStr,
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
  };
};

// Helper to calculate working hours duration and overtime with dynamic shift configuration
const calculateDurationAndOvertime = (clockIn, clockOut, standardHoursLimit = null) => {
  if (!clockIn || !clockOut) return { duration: null, overtime: 0, totalHours: 0 };

  const [inH, inM, inS] = clockIn.split(":").map(Number);
  const [outH, outM, outS] = clockOut.split(":").map(Number);

  const inSeconds = inH * 3600 + inM * 60 + (inS || 0);
  const outSeconds = outH * 3600 + outM * 60 + (outS || 0);

  let diffSeconds = outSeconds - inSeconds;
  if (diffSeconds < 0) diffSeconds = 0; // Prevent negative durations

  const totalHours = diffSeconds / 3600;
  const hours = Math.floor(totalHours);
  const minutes = Math.floor((diffSeconds % 3600) / 60);

  // Parse shift limit from override parameters, global environment configurations, or default fallback (8 hours)
  const limit = standardHoursLimit !== null ? Number(standardHoursLimit) : Number(process.env.STANDARD_SHIFT_HOURS || 8);
  const overtime = Math.max(0, totalHours - limit);

  return {
    duration: `${hours}h ${minutes}m`,
    overtime: parseFloat(overtime.toFixed(2)),
    totalHours: parseFloat(totalHours.toFixed(2)),
  };
};

// --- CORE SHARED BUSINESS ENGINE (USED BY BOTH WEB CONTROLLER & TELEGRAM BOT) ---

const performClockInInternal = async (employee_id, triggerTelegramNotification = true) => {
  // Verify employee exists
  const employee = await Employee.findByPk(employee_id);
  if (!employee) {
    throw new Error("Employee profile not found in directory.");
  }

  const { dateStr, timeStr, hours, minutes, seconds } = getLocalDateTimeStrings();

  // Check if employee already has an attendance record for today
  const existingRecord = await Attendance.findOne({
    where: {
      employee_id,
      date: dateStr,
    },
  });

  if (existingRecord) {
    throw new Error("Employee has already clocked in today.");
  }

  // Determine status (Late if after 09:00:00 AM)
  const isLate = hours > 9 || (hours === 9 && (minutes > 0 || seconds > 0));
  const status = isLate ? "Late" : "Present";

  const attendance = await Attendance.create({
    employee_id,
    date: dateStr,
    clock_in: timeStr,
    clock_out: null,
    status,
  });

  // Return created attendance with employee details
  const result = await Attendance.findByPk(attendance._id, {
    include: [
      {
        model: Employee,
        as: "employee",
        attributes: ["first_name", "last_name", "telegram_chat_id", "standard_hours"],
      },
    ],
  });

  // Dispatch Telegram Alert if chat ID is bound & notification is requested
  if (telegramBot && employee.telegram_chat_id && triggerTelegramNotification) {
    try {
      const messageText =
        `⏱️ *ChronosHR - Clock-In Confirmed*\n\n` +
        `Hello *${employee.first_name}*,\n\n` +
        `Your clock-in has been successfully logged at *${timeStr}* on *${dateStr}*.\n` +
        `Punctuality Rating: *${status}*.\n\n` +
        `Have a productive day ahead! 🚀`;

      await telegramBot.sendMessage(employee.telegram_chat_id, messageText, {
        parse_mode: "Markdown",
      });
    } catch (tgError) {
      console.error(
        `🤖 Telegram notification failed for ${employee.first_name}:`,
        tgError.message
      );
    }
  }

  return result;
};

const performClockOutInternal = async (employee_id, triggerTelegramNotification = true) => {
  // Verify employee exists
  const employee = await Employee.findByPk(employee_id);
  if (!employee) {
    throw new Error("Employee profile not found in directory.");
  }

  const { dateStr, timeStr } = getLocalDateTimeStrings();

  // Find today's attendance record
  const attendance = await Attendance.findOne({
    where: {
      employee_id,
      date: dateStr,
    },
  });

  if (!attendance) {
    throw new Error("No clock-in record found for today. Please clock in first.");
  }

  if (attendance.clock_out) {
    throw new Error("Employee has already clocked out today.");
  }

  // Update clock_out time
  attendance.clock_out = timeStr;
  await attendance.save();

  // Fetch updated record with employee details
  const result = await Attendance.findByPk(attendance._id, {
    include: [
      {
        model: Employee,
        as: "employee",
        attributes: ["first_name", "last_name", "telegram_chat_id", "standard_hours"],
      },
    ],
  });

  // Calculate shift duration and overtime metrics using employee's configurable limits
  const shiftMetrics = calculateDurationAndOvertime(result.clock_in, result.clock_out, result.employee?.standard_hours);

  // Dispatch Telegram Alert if chat ID is bound & notification is requested
  if (telegramBot && employee.telegram_chat_id && triggerTelegramNotification) {
    try {
      const messageText =
        `⏱️ *ChronosHR - Clock-Out Confirmed*\n\n` +
        `Hello *${employee.first_name}*,\n\n` +
        `Your clock-out has been successfully logged at *${timeStr}* on *${dateStr}*.\n` +
        `Total Shift: *${shiftMetrics.duration}*\n` +
        `Calculated Overtime: *${shiftMetrics.overtime} hrs*\n\n` +
        `Thank you for your hard work today! Have a wonderful evening! 🌟`;

      await telegramBot.sendMessage(employee.telegram_chat_id, messageText, {
        parse_mode: "Markdown",
      });
    } catch (tgError) {
      console.error(
        `🤖 Telegram notification failed for ${employee.first_name}:`,
        tgError.message
      );
    }
  }

  return { attendance: result, metrics: shiftMetrics };
};

// --- EXPRESS APIS ---

exports.clockIn = async (req, res) => {
  try {
    const { employee_id } = req.body;

    if (!employee_id) {
      return res
        .status(400)
        .json({ success: false, error: "Employee ID is required." });
    }

    const result = await performClockInInternal(employee_id, true);

    return res.status(201).json({
      success: true,
      message: "Clocked in successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Clock-in controller error:", error.message);
    return res.status(400).json({
      success: false,
      error: error.message || "Internal server error occurred during clock-in.",
    });
  }
};

exports.clockOut = async (req, res) => {
  try {
    const { employee_id } = req.body;

    if (!employee_id) {
      return res
        .status(400)
        .json({ success: false, error: "Employee ID is required." });
    }

    const { attendance: result } = await performClockOutInternal(employee_id, true);

    return res.status(200).json({
      success: true,
      message: "Clocked out successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Clock-out controller error:", error.message);
    return res.status(400).json({
      success: false,
      error: error.message || "Internal server error occurred during clock-out.",
    });
  }
};

exports.getAllAttendance = async (req, res) => {
  try {
    const records = await Attendance.findAll({
      include: [
        {
          model: Employee,
          as: "employee",
          attributes: ["first_name", "last_name", "department", "position", "standard_hours"],
        },
      ],
      order: [
        ["date", "DESC"],
        ["clock_in", "DESC"],
      ],
    });

    // Map records to include duration and overtime dynamically with configured shift target overrides
    const enrichedRecords = records.map((record) => {
      const metrics = calculateDurationAndOvertime(record.clock_in, record.clock_out, record.employee?.standard_hours);
      return {
        ...record.toJSON(),
        duration: metrics.duration,
        overtime: metrics.overtime,
      };
    });

    return res.status(200).json({ success: true, data: enrichedRecords });
  } catch (error) {
    console.error("Fetch attendance error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error occurred while fetching attendance logs.",
    });
  }
};

exports.getAttendanceReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        error: "Both startDate and endDate query parameters are required.",
      });
    }

    // Fetch records within date range YYYY-MM-DD
    const records = await Attendance.findAll({
      where: {
        date: {
          [Op.between]: [startDate, endDate],
        },
      },
      include: [
        {
          model: Employee,
          as: "employee",
          attributes: [
            "first_name",
            "last_name",
            "email",
            "department",
            "position",
            "standard_hours",
          ],
        },
      ],
      order: [
        ["date", "ASC"],
        ["clock_in", "ASC"],
      ],
    });

    // Define CSV columns, incorporating duration and overtime calculations
    const fields = [
      { label: "Date", value: "date" },
      { label: "First Name", value: "first_name" },
      { label: "Last Name", value: "last_name" },
      { label: "Email", value: "email" },
      { label: "Department", value: "department" },
      { label: "Position", value: "position" },
      { label: "Clock In", value: "clock_in" },
      { label: "Clock Out", value: "clock_out" },
      { label: "Status", value: "status" },
      { label: "Duration", value: "duration" },
      { label: "Overtime (Hrs)", value: "overtime" },
    ];

    const data = records.map((record) => {
      const emp = record.employee || {};
      const metrics = calculateDurationAndOvertime(record.clock_in, record.clock_out, emp.standard_hours);
      return {
        date: record.date,
        first_name: emp.first_name || "",
        last_name: emp.last_name || "",
        email: emp.email || "",
        department: emp.department || "",
        position: emp.position || "",
        clock_in: record.clock_in || "N/A",
        clock_out: record.clock_out || "N/A",
        status: record.status,
        duration: metrics.duration || "N/A",
        overtime: metrics.overtime || 0,
      };
    });

    const json2csvParser = new Parser({ fields });
    const csv = json2csvParser.parse(data);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=attendance_report_${startDate}_to_${endDate}.csv`
    );
    return res.status(200).send(csv);
  } catch (error) {
    console.error("Failed to generate attendance report:", error);
    return res.status(500).json({
      error: "Internal server error occurred while generating the report.",
    });
  }
};

// Export raw business handlers for the Telegram bot interface to bypass HTTP routing
exports.performClockInInternal = performClockInInternal;
exports.performClockOutInternal = performClockOutInternal;
exports.calculateDurationAndOvertime = calculateDurationAndOvertime;
exports.getLocalDateTimeStrings = getLocalDateTimeStrings;

