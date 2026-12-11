const checkinService = require('../services/checkinService');

async function getCheckins(req, res) {
  const checkins = await checkinService.getCheckins(req.checkinFilters);
  return res.json(checkins);
}

async function getSummary(req, res) {
  const summary = await checkinService.getSummary(req.checkinFilters.branchId);
  return res.json(summary);
}

async function checkIn(req, res) {
  const checkin = await checkinService.checkIn(req.body);
  return res.status(201).json(checkin);
}

async function checkOut(req, res) {
  const checkin = await checkinService.checkOut(req.body);
  return res.json(checkin);
}

module.exports = { getCheckins, getSummary, checkIn, checkOut };
