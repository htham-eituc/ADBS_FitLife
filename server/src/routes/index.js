const express = require('express');
const healthRoutes = require('./healthRoutes');
const productRoutes = require('./productRoutes');
const inventoryRoutes = require('./inventoryRoutes');
const catalogRoutes = require('./catalogRoutes');
const staffRoutes = require('./staffRoutes');
const invoiceRoutes = require('./invoiceRoutes');
const memberRoutes = require('./memberRoutes');
const branchRoutes = require('./branchRoutes');
const ptRoutes = require('./ptRoutes');
const gateRoutes = require('./gateRoutes');
const checkinRoutes = require('./checkinRoutes');

const gateRoutes = require('./gateRoutes');
const router = express.Router();
router.use(gateRoutes);

router.use(require('./reportRoutes'));
router.use(healthRoutes);
router.use(productRoutes);
router.use(inventoryRoutes);
router.use(catalogRoutes);
router.use(staffRoutes);
router.use(invoiceRoutes);
router.use(memberRoutes);
router.use(branchRoutes);
router.use(ptRoutes);
router.use(gateRoutes);
router.use(checkinRoutes);

module.exports = router;
