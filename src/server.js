const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { sequelize } = require("./models");
const employeeRoutes = require("./routes/employee.routes");
const attendanceRoutes = require("./routes/attendance.routes");

dotenv.config();

// Bootstrap Telegram Bot Listener
require("./utils/telegram-bot");

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "healthy", timestamp: new Date() });
});

// Mounted Routes
app.use("/api/employees", employeeRoutes);
app.use("/api/attendance", attendanceRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Unhandled Server Error:", err.stack);
  res.status(500).json({ error: "Something went wrong on the server." });
});

// Async Database Connection & Server Startup
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log("Successfully connected to the MySQL database.");

    // Sync database models (alter: true ensures tables are updated dynamically without dropping them)
    await sequelize.sync({ alter: true });
    console.log("Database schemas verified and synchronized.");

    app.listen(PORT, () => {
      console.log(`HR Attendance Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection or synchronization failed:", error);
    process.exit(1);
  }
};

startServer();
