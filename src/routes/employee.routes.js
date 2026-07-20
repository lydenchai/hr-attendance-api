const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employee.controller');

router.post('/', employeeController.createEmployee);
router.get('/', employeeController.getAllEmployees);

module.exports = router;
