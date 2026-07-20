const { Employee } = require('../models');

exports.createEmployee = async (req, res) => {
  try {
    const { first_name, last_name, email, department, position, standard_hours } = req.body;
    
    if (!first_name || !last_name || !email || !department || !position) {
      return res.status(400).json({ success: false, error: 'All fields (first_name, last_name, email, department, position) are required.' });
    }

    const employee = await Employee.create({
      first_name,
      last_name,
      email,
      department,
      position,
      standard_hours: standard_hours ? parseFloat(standard_hours) : null
    });

    return res.status(201).json({ success: true, data: employee });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ success: false, error: 'An employee with this email already exists.' });
    }
    if (error.name === 'SequelizeValidationError') {
      const messages = error.errors.map(err => err.message);
      return res.status(400).json({ success: false, error: messages.join(', ') });
    }
    return res.status(500).json({ success: false, error: 'Internal server error occurred while creating employee.' });
  }
};

exports.getAllEmployees = async (req, res) => {
  try {
    const employees = await Employee.findAll({
      order: [
        ['first_name', 'ASC'],
        ['last_name', 'ASC']
      ]
    });
    return res.status(200).json({ success: true, data: employees });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Internal server error occurred while fetching employees.' });
  }
};
