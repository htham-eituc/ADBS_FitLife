const express = require('express');
const checkinController = require('../controllers/checkinController');
const { validateBody } = require('../middleware/validate');
const { validateScan, validateCheckinQuery, validateSummaryQuery } = require('../validators/checkinValidator');
const AppError = require('../errors/AppError');

const router = express.Router();

function validateQuery(validator) {
  return (req, res, next) => {
    const result = validator(req.query);
    if (result.error) {
      return next(new AppError(400, result.error));
    }

    req.checkinFilters = result.value;
    return next();
  };
}

router.get('/checkins', validateQuery(validateCheckinQuery), checkinController.getCheckins);
router.get('/checkins/summary', validateQuery(validateSummaryQuery), checkinController.getSummary);
router.post('/checkins', validateBody(validateScan), checkinController.checkIn);
router.post('/checkins/check-out', validateBody(validateScan), checkinController.checkOut);

module.exports = router;
