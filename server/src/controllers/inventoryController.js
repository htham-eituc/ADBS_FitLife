const inventoryService = require('../services/inventoryService');

async function getOptions(req, res) {
  const options = await inventoryService.getOptions();
  return res.json(options);
}

async function getInventory(req, res) {
  const inventory = await inventoryService.getInventory(req.branchId);
  return res.json(inventory);
}

async function getReceipts(req, res) {
  const receipts = await inventoryService.getReceipts(req.branchId);
  return res.json(receipts);
}

async function createReceipt(req, res) {
  const receipt = await inventoryService.createReceipt(req.body);
  return res.status(201).json(receipt);
}

async function adjustStock(req, res) {
  await inventoryService.adjustStock(req.branchId, req.productId, req.body);
  return res.status(204).end();
}

module.exports = {
  getOptions,
  getInventory,
  getReceipts,
  createReceipt,
  adjustStock,
};
