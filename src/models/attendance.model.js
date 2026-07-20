const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const generateObjectId = require('../utils/objectid');

const Attendance = sequelize.define('Attendance', {
  _id: {
    type: DataTypes.CHAR(24),
    defaultValue: () => generateObjectId(),
    primaryKey: true,
    field: '_id'
  },
  employee_id: {
    type: DataTypes.CHAR(24),
    allowNull: false,
    references: {
      model: 'employees',
      key: '_id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    validate: {
      isDate: { msg: 'Invalid date format' },
      notEmpty: { msg: 'Date is required' }
    }
  },
  clock_in: {
    type: DataTypes.TIME,
    allowNull: true
  },
  clock_out: {
    type: DataTypes.TIME,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('Present', 'Late', 'Absent'),
    allowNull: false,
    validate: {
      isIn: {
        args: [['Present', 'Late', 'Absent']],
        msg: 'Status must be Present, Late, or Absent'
      }
    }
  }
}, {
  tableName: 'attendances'
});

module.exports = Attendance;
