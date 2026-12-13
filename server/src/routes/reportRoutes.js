const router = require('express').Router();
const controller = require('../controllers/reportController');
router.get('/reports/finance', controller.finance);
router.get('/reports/operations', controller.operations);
router.get('/loyalty', controller.loyalty);
module.exports = router;
