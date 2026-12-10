const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const AppError = require('../errors/AppError');
const { validateBody } = require('../middleware/validate');
const {
  validateReceipt,
  validateStockAdjustment,
  validateInventoryId,
  validateBranchQuery,
} = require('../validators/inventoryValidator');

const router = express.Router();

function validateInventoryParameter(req, res, next, value, name) {
  const result = validateInventoryId(value);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req[name] = result.value;
  return next();
}

function validateInventoryBranchQuery(required = true) {
  return (req, res, next) => {
    const result = validateBranchQuery(req.query.branch_id, required);
    if (result.error) {
      return next(new AppError(400, result.error));
    }

    req.branchId = result.value;
    return next();
  };
}

router.param('branchId', validateInventoryParameter);
router.param('productId', validateInventoryParameter);

// Keep the existing URL used by product and stock forms.
router.get('/catalog/options', inventoryController.getOptions);
router.get('/inventory', validateInventoryBranchQuery(), inventoryController.getInventory);
router.get('/stock-receipts', validateInventoryBranchQuery(false), inventoryController.getReceipts);
router.post('/stock-receipts', validateBody(validateReceipt), inventoryController.createReceipt);
router.put('/inventory/:branchId/:productId', validateBody(validateStockAdjustment), inventoryController.adjustStock);

module.exports = router;
