const invoiceService = require('../services/invoiceService');

async function getMembers(req, res) {
  const members = await invoiceService.getMembers(req.invoiceFilters.memberPhone);
  return res.json(members);
}

async function getInvoices(req, res) {
  const invoices = await invoiceService.getInvoices(req.invoiceFilters);
  return res.json(invoices);
}

async function createInvoice(req, res) {
  const invoice = await invoiceService.createInvoice(req.body);
  return res.status(201).json(invoice);
}

async function confirmPayment(req, res) {
  const payment = await invoiceService.confirmPayment(req.invoiceId, req.body);
  return res.json(payment);
}

module.exports = { getMembers, getInvoices, createInvoice, confirmPayment };
