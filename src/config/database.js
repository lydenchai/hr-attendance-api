const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
  process.env.DB_NAME || 'hr_attendance',
  process.env.DB_USER || 'root',
  process.env.DB_PASS || '',
  {
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: false, // Set to console.log to debug queries if needed
    pool: {
      max: 10,        // Maximum number of connections in pool
      min: 0,         // Minimum number of connections in pool
      acquire: 30000, // Maximum time (ms) to try to get a connection before throwing error
      idle: 10000     // Maximum time (ms) a connection can be idle before release
    },
    define: {
      timestamps: true,
      underscored: true // Use snake_case for auto-generated fields (created_at, updated_at)
    }
  }
);

module.exports = sequelize;
