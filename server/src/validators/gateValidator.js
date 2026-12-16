const { isObject, isPositiveId } = require('./validationRules');

const GATE_STATUSES = ['Hoạt động', 'Tạm ngưng'];

// Tham số đường dẫn và query là chuỗi: "12" -> 12.
function parseId(value, message) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || Number(value) > 2147483647) {
    return { error: message };
  }

  return { value: Number(value) };
}

function isDescription(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.length <= 100);
}

function rejectUnknownKeys(body, allowed) {
  if ('gate_no' in body) {
    return 'Số cửa do database tự sinh, không gửi gate_no.';
  }

  const unknown = Object.keys(body).filter(key => !allowed.includes(key));
  return unknown.length ? `Trường không hợp lệ: ${unknown.join(', ')}.` : null;
}

function validateGateQuery(query) {
  if (query.branch_id === undefined) {
    return { value: { branchId: null } };
  }

  const branch = parseId(query.branch_id, 'Mã chi nhánh không hợp lệ.');
  return branch.error ? branch : { value: { branchId: branch.value } };
}

function validateGateCreate(body) {
  if (!isObject(body)) {
    return { error: 'Dữ liệu cửa phải là một object.' };
  }

  const keyError = rejectUnknownKeys(body, ['branch_id', 'description']);
  if (keyError) {
    return { error: keyError };
  }

  if (!isPositiveId(body.branch_id)) {
    return { error: 'Vui lòng chọn chi nhánh.' };
  }

  if (!isDescription(body.description)) {
    return { error: 'Mô tả cửa tối đa 100 ký tự.' };
  }

  return { value: body };
}

function validateGateUpdate(body) {
  if (!isObject(body)) {
    return { error: 'Dữ liệu cửa phải là một object.' };
  }

  if ('branch_id' in body) {
    return { error: 'Không đổi được chi nhánh của cửa.' };
  }

  const keyError = rejectUnknownKeys(body, ['status', 'description']);
  if (keyError) {
    return { error: keyError };
  }

  if (!GATE_STATUSES.includes(body.status)) {
    return { error: 'Trạng thái cửa phải là Hoạt động hoặc Tạm ngưng.' };
  }

  if (!isDescription(body.description)) {
    return { error: 'Mô tả cửa tối đa 100 ký tự.' };
  }

  return { value: body };
}

module.exports = { GATE_STATUSES, parseId, validateGateQuery, validateGateCreate, validateGateUpdate };
