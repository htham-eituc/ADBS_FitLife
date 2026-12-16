const gateService = require('../services/gateService');

async function getGates(req, res) {
  const gates = await gateService.getGates(req.gateFilters.branchId);
  return res.json(gates);
}

async function createGate(req, res) {
  const gate = await gateService.createGate(req.body);
  return res.status(201).json(gate);
}

async function updateGate(req, res) {
  const gate = await gateService.updateGate(req.branchId, req.gateNo, req.body);
  return res.json(gate);
}

async function deleteGate(req, res) {
  await gateService.deleteGate(req.branchId, req.gateNo);
  return res.status(204).end();
}

module.exports = { getGates, createGate, updateGate, deleteGate };
