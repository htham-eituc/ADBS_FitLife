const express = require('express');
const healthRoutes = require('./healthRoutes');
const productRoutes = require('./productRoutes');
const staffRoutes = require('./staffRoutes');

const router = express.Router();

router.use(healthRoutes);
router.use(productRoutes);
router.use(staffRoutes);

module.exports = router;
