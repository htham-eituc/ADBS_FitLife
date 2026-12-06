const express = require('express');
const staffController = require('../controllers/staffController');
const { validateBody, validateStaffBranchQuery } = require('../middleware/validate');
const { validateStaff, validateBranchId } = require('../validators/staffValidator');

const router = express.Router();

router.get('/staff', validateStaffBranchQuery(validateBranchId), staffController.getStaff);
router.post('/staff', validateBody(validateStaff), staffController.createStaff);

module.exports = router;
