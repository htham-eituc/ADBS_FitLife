const staffService = require('../services/staffService');

async function getStaff(req, res) {
  const staff = await staffService.getStaff(req.branchId);
  return res.json(staff);
}

async function createStaff(req, res) {
  const staff = await staffService.createStaff(req.body);
  return res.status(201).json(staff);
}

module.exports = { getStaff, createStaff };
