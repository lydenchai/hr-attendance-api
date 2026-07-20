const { Employee } = require('../models');

async function testQuery() {
  try {
    const employees = await Employee.findAll({
      order: [
        ['first_name', 'ASC'],
        ['last_name', 'ASC']
      ]
    });
    console.log('✅ Found employees successfully:', employees.length);
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to fetch employees:', error);
    process.exit(1);
  }
}

testQuery();
