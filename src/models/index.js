const sequelize = require('../config/database');
const Employee = require('./employee.model');
const Attendance = require('./attendance.model');

// Establish associations
Employee.hasMany(Attendance, {
  foreignKey: 'employee_id',
  as: 'attendances',
  onUpdate: 'CASCADE',
  onDelete: 'CASCADE'
});

Attendance.belongsTo(Employee, {
  foreignKey: 'employee_id',
  as: 'employee'
});

module.exports = {
  sequelize,
  Employee,
  Attendance
};
