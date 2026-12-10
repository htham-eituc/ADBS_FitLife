const express = require('express');
const invoiceController = require('../controllers/invoiceController');
const AppError = require('../errors/AppError');
const { validateBody } = require('../middleware/validate');
const {
  validateInvoice,
  validatePaymentConfirmation,
  validateInvoiceId,
  validateInvoiceFilters,
} = require('../validators/invoiceValidator');

const router = express.Router();

function validateInvoiceParameter(req, res, next, value) {
  const result = validateInvoiceId(value);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.invoiceId = result.value;
  return next();
}

function validateInvoiceQuery(req, res, next) {
  const result = validateInvoiceFilters(req.query);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.invoiceFilters = result.value;
  return next();
}

router.param('invoiceId', validateInvoiceParameter);

router.get('/invoice-members', validateInvoiceQuery, invoiceController.getMembers);
router.get('/invoices', validateInvoiceQuery, invoiceController.getInvoices);
router.post('/invoices', validateBody(validateInvoice), invoiceController.createInvoice);
router.post('/invoices/:invoiceId/confirm-payment', validateBody(validatePaymentConfirmation), invoiceController.confirmPayment);

module.exports = router;
