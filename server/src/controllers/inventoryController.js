const inventoryService = require('../services/inventoryService');
const AppError = require('../errors/AppError');
const { listPagination } = require('../validators/listPagination');

async function getOptions(req, res) {
  const options = await inventoryService.getOptions();
  return res.json(options);
}

async function getInventory(req, res) {
  const pagination = listPagination(req.query);
  const search = req.query.search ?? '';
  if (typeof search !== 'string' || search.length > 200) {
    throw new AppError(400, 'Invalid inventory search.');
  }
  const inventory = await inventoryService.getInventory(req.branchId, pagination, search);
  return res.json(inventory);
}

async function getReceipts(req, res) {
  const receipts = await inventoryService.getReceipts(req.branchId, listPagination(req.query));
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
