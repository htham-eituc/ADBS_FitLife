const { validImageUrl } = require('./productValidator');
const { isPositiveId, isMoney, isText, isObject } = require('./validationRules');

function validDescription(value) {
  return value == null || (typeof value === 'string' && value.length <= 300);
}

function branchIds(ids) {
  if (!Array.isArray(ids) || !ids.every(isPositiveId) || new Set(ids).size !== ids.length) {
    return { error: 'Danh sách chi nhánh không hợp lệ.' };
  }

  return { error: null };
}

function service(body) {
  if (
    !isObject(body) || !['Gym', 'Yoga', 'GroupX', 'PT', 'Spa'].includes(body.name) ||
    !validDescription(body.description) || !validImageUrl(body.image_url)
  ) {
    return { error: 'Loại dịch vụ, mô tả hoặc ảnh không hợp lệ.' };
  }

  if (body.confirm_service_removal !== undefined && typeof body.confirm_service_removal !== 'boolean') return { error: 'Xác nhận gỡ dịch vụ không hợp lệ.' };
  return branchIds(body.branch_ids);
}

function plan(body) {
  if (
    !isObject(body) || !isPositiveId(body.service_id) || !isText(body.name, 150) ||
    !isMoney(body.price) || !['Đang bán', 'Ngừng bán'].includes(body.status) ||
    !validImageUrl(body.image_url)
  ) {
    return { error: 'Thông tin gói dịch vụ không hợp lệ.' };
  }

  if (body.duration_months != null && !isPositiveId(body.duration_months)) {
    return { error: 'Thời hạn phải là số nguyên dương.' };
  }

  if (body.session_count != null && !isPositiveId(body.session_count)) {
    return { error: 'Số buổi phải là số nguyên dương.' };
  }

  return { error: null };
}

function planType(serviceName, body) {
  if (serviceName === 'Spa' && (body.duration_months != null || body.session_count != null)) return { error: 'Vé Spa không có thời hạn hay số buổi PT.' };
  if (serviceName === 'PT' && (!isPositiveId(body.duration_months) || !isPositiveId(body.session_count))) return { error: 'Gói PT cần thời hạn và số buổi nguyên dương.' };
  if (!['Spa', 'PT'].includes(serviceName) && (![3, 6, 12].includes(body.duration_months) || body.session_count != null)) return { error: 'Gói tập cần thời hạn 3, 6 hoặc 12 tháng và không có số buổi PT.' };
  return { error: null };
}

function amenity(body) {
  if (!isObject(body) || !isText(body.name, 150) || !validDescription(body.description) || !Array.isArray(body.branches)) {
    return { error: 'Tên, mô tả hoặc chi nhánh tiện ích không hợp lệ.' };
  }

  const invalidBranch = body.branches.some((branch) =>
    !isObject(branch) || !isPositiveId(branch.branch_id) || !isPositiveId(branch.quantity)
  );
  const uniqueBranches = new Set(body.branches.map((branch) => branch?.branch_id));
  if (invalidBranch || uniqueBranches.size !== body.branches.length) {
    return { error: 'Mỗi chi nhánh chỉ xuất hiện một lần; số lượng tiện ích phải nguyên dương.' };
  }

  return { error: null };
}

function validateCatalogId(value) {
  const id = Number(value);
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || !isPositiveId(id)) {
    return { error: 'Mã không hợp lệ.' };
  }
  return { error: null, value: id };
}

function validatePlanCode(value) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,29}$/i.test(value)) {
    return { error: 'Mã gói không hợp lệ.' };
  }
  return { error: null, value };
}

module.exports = { service, plan, planType, amenity, validateCatalogId, validatePlanCode };
