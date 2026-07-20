const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendance.controller');

router.post('/clock-in', attendanceController.clockIn);
router.put('/clock-out', attendanceController.clockOut);
router.get('/report', attendanceController.getAttendanceReport);
router.get('/', attendanceController.getAllAttendance);

module.exports = router;
