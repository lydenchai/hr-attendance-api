const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const generateObjectId = require('../utils/objectid');

const Employee = sequelize.define('Employee', {
  _id: {
    type: DataTypes.CHAR(24),
    defaultValue: () => generateObjectId(),
    primaryKey: true,
    field: '_id'
  },
  first_name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'First name is required' }
    }
  },
  last_name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Last name is required' }
    }
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: { msg: 'Email must be unique' },
    validate: {
      isEmail: { msg: 'Invalid email format' },
      notEmpty: { msg: 'Email is required' }
    }
  },
  department: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Department is required' }
    }
  },
  position: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Position is required' }
    }
  },
  telegram_chat_id: {
    type: DataTypes.STRING,
    allowNull: true
  },
  standard_hours: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true,
    defaultValue: null,
    validate: {
      min: { args: [0], msg: 'Standard hours cannot be negative' },
      max: { args: [24], msg: 'Standard hours cannot exceed 24' }
    }
  }
}, {
  tableName: 'employees'
});

module.exports = Employee;
