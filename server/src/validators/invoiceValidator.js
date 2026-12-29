const { isPositiveId, isObject, isQuantity } = require('./validationRules');

function normalizePhone(value) {
  return typeof value === 'string' ? value.replace(/[\s.-]/g, '') : '';
}

function isAmount(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    && value <= 1000000000000 && Math.abs(value * 100 - Math.round(value * 100)) < 0.001;
}

function validateInvoiceId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || !isPositiveId(Number(value))) {
    return { error: 'Mã không hợp lệ.' };
  }

  return { error: null, value: Number(value) };
}

function validateInvoiceFilters(query) {
  let dates;
  try { dates = require('./reportValidator').filters(query); }
  catch (error) { return { error: error.message }; }
  const filters = {};
  if (query.limit !== undefined) {
    try { filters.limit = require('./listPagination').positiveInteger(query.limit, null, 100); }
    catch (error) { return { error: error.message }; }
  }
  if (dates.from) filters.from = dates.from;
  if (dates.to) filters.to = dates.to;
  if (query.status !== undefined) {
    if (!['Chờ thanh toán', 'Đã thanh toán'].includes(query.status)) return { error: 'Invalid invoice status' };
    filters.status = query.status;
  }
  if (query.branch_id !== undefined) {
    const result = validateInvoiceId(query.branch_id);
    if (result.error) {
      return result;
    }
    filters.branchId = result.value;
  }

  if (query.member_phone !== undefined) {
    const phone = normalizePhone(query.member_phone);
    if (!/^0\d{9,10}$/.test(phone)) {
      return { error: 'Số điện thoại hội viên không hợp lệ.' };
    }
    filters.memberPhone = phone;
  }

  return { error: null, value: filters };
}

function validateInvoice(body) {
  if (
    !isObject(body) || !isPositiveId(body.branch_id) ||
    !(isPositiveId(body.member_id) || /^0\d{9,10}$/.test(normalizePhone(body.member_phone)))
  ) {
    return { error: 'Chọn chi nhánh và hội viên có hồ sơ trong database.' };
  }

  if (!Array.isArray(body.lines) || !body.lines.length || body.lines.length > 100) {
    return { error: 'Hóa đơn cần từ 1 đến 100 dòng hàng.' };
  }

  const keys = new Set();
  for (const line of body.lines) {
    if (
      !isObject(line) || !isQuantity(line.quantity) || line.quantity < 1 ||
      ((line.product_id !== undefined) === (line.plan_code !== undefined)) ||
      (line.product_id !== undefined && !isPositiveId(line.product_id)) ||
      (line.plan_code !== undefined && !(typeof line.plan_code === 'string' && /^[a-z0-9_-]{1,30}$/i.test(line.plan_code))) ||
      (line.plan_code !== undefined && line.quantity > 100)
    ) {
      return { error: 'Dòng hóa đơn cần một mặt hàng và số lượng nguyên dương (tối đa 100 cho gói).' };
    }

    const key = line.product_id ? 'product:' + line.product_id : 'plan:' + line.plan_code;
    if (keys.has(key)) {
      return { error: 'Mặt hàng bị lặp trong hóa đơn.' };
    }
    keys.add(key);
  }

  return { error: null };
}

function validatePaymentConfirmation(body) {
  if (
    !isObject(body) || !['Tiền mặt', 'Chuyển khoản', 'Mô phỏng'].includes(body.method) || !isAmount(body.expected_total) ||
    (body.method === 'Tiền mặt' && !isAmount(body.cash_received)) ||
    (body.method === 'Mô phỏng' && !['success','failure'].includes(body.simulated_result)) ||
    !Array.isArray(body.expected_prices) || !body.expected_prices.length || body.expected_prices.length > 100 ||
    body.expected_prices.some(line => !isObject(line) || !isPositiveId(line.line_no) || !isAmount(line.unit_price)) ||
    new Set(body.expected_prices.map(line => line.line_no)).size !== body.expected_prices.length
  ) {
    return { error: 'Hình thức thanh toán hoặc giá đã xác nhận không hợp lệ.' };
  }

  return { error: null };
}

module.exports = {
  validateInvoice,
  validatePaymentConfirmation,
  validateInvoiceId,
  validateInvoiceFilters,
  normalizePhone,
};
