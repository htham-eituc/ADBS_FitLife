const express = require('express');
const gateController = require('../controllers/gateController');
const { validateBody } = require('../middleware/validate');
const { parseId, validateGateQuery, validateGateCreate, validateGateUpdate } = require('../validators/gateValidator');
const AppError = require('../errors/AppError');

const router = express.Router();

function idParameter(property, message) {
  return (req, res, next, value) => {
    const result = parseId(value, message);
    if (result.error) {
      return next(new AppError(400, result.error));
    }

    req[property] = result.value;
    return next();
  };
}

function validateQuery(req, res, next) {
  const result = validateGateQuery(req.query);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.gateFilters = result.value;
  return next();
}

router.param('branchId', idParameter('branchId', 'Mã chi nhánh không hợp lệ.'));
router.param('gateNo', idParameter('gateNo', 'Số cửa không hợp lệ.'));

router.get('/gates', validateQuery, gateController.getGates);
router.post('/gates', validateBody(validateGateCreate), gateController.createGate);
router.put('/gates/:branchId/:gateNo', validateBody(validateGateUpdate), gateController.updateGate);
router.delete('/gates/:branchId/:gateNo', gateController.deleteGate);

module.exports = router;
