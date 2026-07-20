const TelegramBot = require("node-telegram-bot-api");
const { Employee, Attendance } = require("../models");
require("dotenv").config();

const token = process.env.TELEGRAM_BOT_TOKEN;
let bot = null;

if (!token) {
  console.warn(
    "⚠️ WARNING: TELEGRAM_BOT_TOKEN is missing in the environment (.env). Telegram features are offline.",
  );
} else {
  try {
    // Initialize the bot using polling mode
    bot = new TelegramBot(token, { polling: true });
    console.log("🤖 ChronosHR Telegram Bot listener is active.");

    // Helper: Verify and fetch synchronized employee profile
    const getSynchronizedEmployee = async (chatId) => {
      return await Employee.findOne({
        where: { telegram_chat_id: String(chatId) },
      });
    };

    // Listen for /start and catch optional deep link arguments
    bot.onText(/\/start(?:\s+(.+))?/, async (msg, match) => {
      const chatId = msg.chat.id;
      const employeeId = match[1] ? match[1].trim() : null;

      // Handle simple /start command without deep linking parameter
      if (!employeeId) {
        try {
          const employee = await getSynchronizedEmployee(chatId);
          if (employee) {
            const welcomeBackMessage =
              `👋 *Welcome Back, ${employee.first_name} ${employee.last_name}!*\n\n` +
              `Your Telegram profile is successfully synchronized with *ChronosHR*.\n` +
              `You will receive instant alerts for all check-in/out updates.\n\n` +
              `*Available Commands:*\n` +
              `• /clockin - Clock-in directly from chat\n` +
              `• /clockout - Clock-out directly from chat\n` +
              `• /status - Check today's active shift status\n` +
              `• /history - Retrieve your last 5 check-in logs`;

            bot.sendMessage(chatId, welcomeBackMessage, { parse_mode: "Markdown" });
            return;
          }
        } catch (err) {
          console.error("🤖 Telegram Bot getSynchronizedEmployee error:", err);
        }

        const welcomeMessage =
          `👋 *Welcome to ChronosHR!*\n\n` +
          `To link your employee account and receive real-time clock-in/out confirmations:\n\n` +
          `1. Go to your *Corporate Web Dashboard*\n` +
          `2. Perform your daily Clock In\n` +
          `3. Click the *'Subscribe to Telegram'* button to complete authentication.\n\n` +
          `*Available Commands once synced:*\n` +
          `• /clockin - Clock-in directly from chat\n` +
          `• /clockout - Clock-out directly from chat\n` +
          `• /status - Check today's active shift status\n` +
          `• /history - Retrieve your last 5 check-in logs`;

        bot.sendMessage(chatId, welcomeMessage, { parse_mode: "Markdown" });
        return;
      }

      // Handle deep-linked subscription (/start employee_id)
      try {
        const employee = await Employee.findByPk(employeeId);

        if (!employee) {
          const errorMessage =
            `❌ *Subscription Failed*\n\n` +
            `We couldn't find a registered employee profile matching the provided ID.\n` +
            `Please check your profile directory on the Web Dashboard.`;

          bot.sendMessage(chatId, errorMessage, { parse_mode: "Markdown" });
          return;
        }

        // Prevent hijacking: Check if this employee is already linked to a DIFFERENT Telegram chat ID
        if (employee.telegram_chat_id && employee.telegram_chat_id !== String(chatId)) {
          const errorMessage =
            `❌ *Subscription Blocked*\n\n` +
            `This employee profile (*${employee.first_name} ${employee.last_name}*) is already synchronized with another Telegram account.\n\n` +
            `For security and privacy reasons, you cannot link this profile to a different Telegram account.\n` +
            `Please contact your HR administrator if you need to reset or transfer your Telegram synchronization.`;

          bot.sendMessage(chatId, errorMessage, { parse_mode: "Markdown" });
          return;
        }

        // Check if this Telegram account is already linked to other employees
        const previouslyLinked = await Employee.findAll({
          where: { telegram_chat_id: String(chatId) },
        });

        const others = previouslyLinked.filter((emp) => emp._id !== employee._id);

        let unlinkedNotice = "";
        if (others.length > 0) {
          for (const other of others) {
            other.telegram_chat_id = null;
            await other.save();
            console.log(
              `🤖 Telegram Bot unlinked employee: ${other.first_name} ${other.last_name} from chat ID: ${chatId}`,
            );
          }
          const names = others
            .map((emp) => `*${emp.first_name} ${emp.last_name}*`)
            .join(" and ");
          unlinkedNotice = `\n\n⚠️ *Note:* This Telegram account was previously synchronized with ${names} and has now been transferred to your profile.`;
        }

        // Link employee profile to chat ID
        employee.telegram_chat_id = String(chatId);
        await employee.save();

        const successMessage =
          `🎉 *Link Completed successfully!*\n\n` +
          `Hello *${employee.first_name} ${employee.last_name}*,\n\n` +
          `Your Telegram profile is now synchronized with *ChronosHR*.\n` +
          `You will receive instant alerts for all check-in/out updates.\n\n` +
          `*Try these commands directly inside this chat:*\n` +
          `• /clockin - Quick clock-in\n` +
          `• /clockout - Quick clock-out\n` +
          `• /status - View today's status\n` +
          `• /history - Retrieve your last 5 logs` +
          unlinkedNotice;

        bot.sendMessage(chatId, successMessage, { parse_mode: "Markdown" });
        console.log(
          `🤖 Telegram Bot successfully linked employee: ${employee.first_name} ${employee.last_name} to chat ID: ${chatId}`,
        );
      } catch (error) {
        console.error("🤖 Telegram Bot linking database error:", error);
        bot.sendMessage(
          chatId,
          "⚠️ *System Error*: Could not link profile at this time. Please retry later.",
          { parse_mode: "Markdown" },
        );
      }
    });

    // Listen for /clockin command
    bot.onText(/\/clockin/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        const employee = await getSynchronizedEmployee(chatId);
        if (!employee) {
          bot.sendMessage(
            chatId,
            `❌ *Sync Required*\n\nYour Telegram profile is not linked to any active employee accounts.\nPlease log in on your Web Dashboard and subscribe to Telegram first.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        // Dynamically require the controller to bypass CommonJS circular dependencies
        const attendanceController = require("../controllers/attendance.controller");
        const result = await attendanceController.performClockInInternal(employee._id, false);

        const responseMsg =
          `⏱️ *Clock-In Confirmed via Telegram*\n\n` +
          `Hello *${employee.first_name}*,\n` +
          `Your check-in was successfully logged at *${result.clock_in}* today (*${result.date}*).\n\n` +
          `Punctuality: *${result.status}* ✅\n` +
          `Have a highly productive shift! 🚀`;

        bot.sendMessage(chatId, responseMsg, { parse_mode: "Markdown" });
      } catch (error) {
        bot.sendMessage(
          chatId,
          `⚠️ *Operation Failed*\n\n${error.message || "An unexpected error occurred during clock-in."}`,
          { parse_mode: "Markdown" }
        );
      }
    });

    // Listen for /clockout command
    bot.onText(/\/clockout/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        const employee = await getSynchronizedEmployee(chatId);
        if (!employee) {
          bot.sendMessage(
            chatId,
            `❌ *Sync Required*\n\nYour Telegram profile is not linked to any active employee accounts.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        // Dynamically require the controller to bypass CommonJS circular dependencies
        const attendanceController = require("../controllers/attendance.controller");
        const result = await attendanceController.performClockOutInternal(employee._id, false);

        const responseMsg =
          `⏱️ *Clock-Out Confirmed via Telegram*\n\n` +
          `Hello *${employee.first_name}*,\n` +
          `Your check-out was successfully logged at *${result.attendance.clock_out}* today.\n\n` +
          `*Shift Metrics:*\n` +
          `• Total Shift: *${result.metrics.duration}*\n` +
          `• Overtime: *${result.metrics.overtime} hrs*\n\n` +
          `Thank you for your hard work! Enjoy your evening! 🌟`;

        bot.sendMessage(chatId, responseMsg, { parse_mode: "Markdown" });
      } catch (error) {
        bot.sendMessage(
          chatId,
          `⚠️ *Operation Failed*\n\n${error.message || "An unexpected error occurred during clock-out."}`,
          { parse_mode: "Markdown" }
        );
      }
    });

    // Listen for /status command
    bot.onText(/\/status/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        const employee = await getSynchronizedEmployee(chatId);
        if (!employee) {
          bot.sendMessage(
            chatId,
            `❌ *Sync Required*\n\nYour Telegram profile is not linked to any active employee accounts.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        // Dynamically require to fetch datetime
        const attendanceController = require("../controllers/attendance.controller");
        const { dateStr } = attendanceController.getLocalDateTimeStrings();

        const attendance = await Attendance.findOne({
          where: { employee_id: employee._id, date: dateStr },
        });

        if (!attendance) {
          bot.sendMessage(
            chatId,
            `📊 *Daily Roster Status*\n\nHello *${employee.first_name}*,\n\nYou have *not clocked in* yet today.\nUse the /clockin command to check in now.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        let durationText = "";
        if (attendance.clock_in && attendance.clock_out) {
          const metrics = attendanceController.calculateDurationAndOvertime(attendance.clock_in, attendance.clock_out, employee.standard_hours);
          durationText = `\n• Completed Duration: *${metrics.duration}* (Overtime: *${metrics.overtime} hrs*)`;
        } else {
          durationText = `\n• Shift Duration: *Active Shift (Working...)*`;
        }

        const responseMsg =
          `📊 *Daily Roster Status*\n\n` +
          `Hello *${employee.first_name}*,\n` +
          `Here is your attendance record for today (*${attendance.date}*):\n\n` +
          `• Clock In: *${attendance.clock_in}*\n` +
          `• Clock Out: *${attendance.clock_out || "N/A"}*\n` +
          `• Punctuality: *${attendance.status}*` +
          durationText;

        bot.sendMessage(chatId, responseMsg, { parse_mode: "Markdown" });
      } catch (error) {
        bot.sendMessage(
          chatId,
          `⚠️ *Failed to Fetch Status*\n\n${error.message}`,
          { parse_mode: "Markdown" }
        );
      }
    });

    // Listen for /history command
    bot.onText(/\/history/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        const employee = await getSynchronizedEmployee(chatId);
        if (!employee) {
          bot.sendMessage(
            chatId,
            `❌ *Sync Required*\n\nYour Telegram profile is not linked to any active employee accounts.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        const records = await Attendance.findAll({
          where: { employee_id: employee._id },
          limit: 5,
          order: [
            ["date", "DESC"],
            ["clock_in", "DESC"],
          ],
        });

        if (records.length === 0) {
          bot.sendMessage(
            chatId,
            `📊 *Roster History*\n\nHello *${employee.first_name}*,\n\nWe couldn't find any historical attendance logs registered to your profile.`,
            { parse_mode: "Markdown" }
          );
          return;
        }

        const attendanceController = require("../controllers/attendance.controller");

        let logLines = records
          .map((rec, idx) => {
            const metrics = attendanceController.calculateDurationAndOvertime(rec.clock_in, rec.clock_out, employee.standard_hours);
            const durationInfo = rec.clock_out ? `(${metrics.duration})` : `(Active)`;
            return `${idx + 1}. *${rec.date}* | In: *${rec.clock_in}* | Out: *${rec.clock_out || "--:--"}* ${durationInfo} | *${rec.status}*`;
          })
          .join("\n");

        const responseMsg =
          `📊 *Roster History (Last 5 logs)*\n\n` +
          `Hello *${employee.first_name}*,\n` +
          `Here is your recent attendance history:\n\n` +
          logLines;

        bot.sendMessage(chatId, responseMsg, { parse_mode: "Markdown" });
      } catch (error) {
        bot.sendMessage(
          chatId,
          `⚠️ *Failed to Fetch History*\n\n${error.message}`,
          { parse_mode: "Markdown" }
        );
      }
    });

  } catch (error) {
    console.error("❌ Failed to bootstrap Telegram Bot API:", error);
  }
}

module.exports = bot;

