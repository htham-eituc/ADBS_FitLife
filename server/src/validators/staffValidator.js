const STAFF_POSITIONS = ['Quản lý chi nhánh', 'Lễ tân', 'Nhân viên bán hàng', 'HLV'];

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateStaff(staff) {
  const {
    staff_id,
    full_name,
    phone,
    position,
    branch_id,
    start_date,
    base_salary,
  } = staff;

  if (
    !Number.isInteger(staff_id) ||
    staff_id <= 0 ||
    staff_id > 2147483647 ||
    typeof full_name !== 'string' ||
    !full_name.trim() ||
    full_name.trim().length > 150 ||
    typeof phone !== 'string' ||
    !/^[0-9 ]{8,20}$/.test(phone.trim()) ||
    !STAFF_POSITIONS.includes(position) ||
    !Number.isInteger(branch_id) ||
    branch_id <= 0 ||
    branch_id > 2147483647 ||
    !isValidDate(start_date) ||
    typeof base_salary !== 'number' ||
    !Number.isFinite(base_salary) ||
    base_salary <= 0 ||
    base_salary >= 1e17
  ) {
    return { error: 'Dữ liệu nhân viên không hợp lệ' };
  }

  return { error: null };
}

function validateBranchId(value) {
  if (value === undefined) {
    return { error: null, value: null };
  }

  const branchId = Number(value);
  if (!Number.isInteger(branchId) || branchId <= 0 || branchId > 2147483647) {
    return { error: 'Mã chi nhánh không hợp lệ' };
  }

  return { error: null, value: branchId };
}

module.exports = { validateStaff, validateBranchId };
