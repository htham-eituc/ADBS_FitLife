const express = require('express');
const healthRoutes = require('./healthRoutes');
const productRoutes = require('./productRoutes');
const inventoryRoutes = require('./inventoryRoutes');
const catalogRoutes = require('./catalogRoutes');
const staffRoutes = require('./staffRoutes');
const invoiceRoutes = require('./invoiceRoutes');
const memberRoutes = require('./memberRoutes');
const branchRoutes = require('./branchRoutes');

const gateRoutes = require('./gateRoutes');
const router = express.Router();
router.use(gateRoutes);

router.use(healthRoutes);
router.use(productRoutes);
router.use(inventoryRoutes);
router.use(catalogRoutes);
router.use(staffRoutes);
router.use(invoiceRoutes);
router.use(memberRoutes);
router.use(branchRoutes);

module.exports = router;
