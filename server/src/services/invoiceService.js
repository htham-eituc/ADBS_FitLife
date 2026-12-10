const AppError = require('../errors/AppError');
const invoiceRepository = require('../repositories/invoiceRepository');
const { normalizePhone } = require('../validators/invoiceValidator');

function invoiceError(error) {
  if (error instanceof AppError) {
    return error;
  }

  if (error.number === 50004) {
    return new AppError(404, error.message);
  }

  if (error.number === 50001) {
    return new AppError(400, error.message);
  }

  if (error.number === 50002) {
    return new AppError(409, error.message);
  }

  if (error.number === 1205) {
    return new AppError(409, 'Dữ liệu đã thay đổi. Hãy tải lại và thử lại.');
  }

  if ([547, 515, 8115, 2628].includes(error.number)) {
    return new AppError(400, 'Thông tin hóa đơn vi phạm ràng buộc dữ liệu.');
  }

  return new AppError(500, 'Không xử lý được hóa đơn.', { cause: error });
}

async function getMembers(phone) {
  try {
    return await invoiceRepository.getMembers(phone);
  } catch (error) {
    throw invoiceError(error);
  }
}

async function getInvoices(filters) {
  try {
    return await invoiceRepository.getInvoices(filters);
  } catch (error) {
    throw invoiceError(error);
  }
}

async function createInvoice(invoice) {
  const input = {
    ...invoice,
    member_phone: normalizePhone(invoice.member_phone) || null,
  };

  try {
    return await invoiceRepository.createInvoice(input);
  } catch (error) {
    throw invoiceError(error);
  }
}

async function confirmPayment(invoiceId, payment) {
  try {
    return await invoiceRepository.confirmPayment(invoiceId, payment);
  } catch (error) {
    throw invoiceError(error);
  }
}

module.exports = { getMembers, getInvoices, createInvoice, confirmPayment };
