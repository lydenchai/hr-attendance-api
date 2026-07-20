# ⚙️ ChronosHR - Backend API Engine

This is the backend server engine for **ChronosHR**, built on top of Express, Sequelize ORM, and MySQL. It exposes robust REST APIs for employee management and attendance tracking, and runs a background daemon listening to the Telegram Bot API.

---

## ⚡ Quick Start

### 1. Prerequisites
*   [Node.js](https://nodejs.org/) (v18.x or later)
*   [MySQL Server](https://dev.mysql.com/downloads/installer/) (v8.0 or later)

### 2. Installation
Navigate to this folder and install the dependencies:
```bash
npm install
```

### 3. Database Initialization
Log in to your local MySQL instance and run:
```sql
CREATE DATABASE hr_attendance;
```

### 4. Configuration
Create a `.env` file in this directory with the following variables:
```ini
PORT=5000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=hr_attendance
DB_USER=your_mysql_username
DB_PASS=your_mysql_password
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
```

### 5. Running the Backend Server
Start the Express server:
```bash
npm run dev
```
The server will start on [http://localhost:5000](http://localhost:5000). On start, Sequelize will automatically sync and create all database schemas (`Employees` and `Attendances` tables).

---

## 🤖 Telegram Bot Integration

This backend has a built-in Telegram Bot engine that runs in the background. It is managed via the `telegramBot.js` module, which starts automatically with the main application. 

### Supported Bot Commands:
*   `/start`: Welcomes the employee and links their Telegram account to their Employee Profile ID.
*   `/clock`: Prompts the user with an interactive keyboard to **Clock In** or **Clock Out** instantly from Telegram.
*   `/status`: Returns the employee's current shift status and today's clocked hours.

---

## 📐 Technology Stack
*   **Express 5**: Fast and robust HTTP routing.
*   **Sequelize ORM**: Clean object-relational mapping with model validation.
*   **MySQL**: Relational transaction storage.
*   **node-telegram-bot-api**: Low-latency, long-polling wrapper for Telegram communication.
*   **dotenv**: Secure local secrets injection.

> [!NOTE]
> For instructions on launching the React frontend dashboard, see the [Root README.md](../README.md).
