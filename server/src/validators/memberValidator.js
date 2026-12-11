const { isText } = require('./validationRules');

const MEMBER_FIELDS = new Set(['full_name', 'phone', 'email', 'national_id', 'gender', 'dob']);
const GENDERS = ['Nam', 'Nữ', 'Khác'];

// Bỏ khoảng trắng, dấu chấm, gạch ngang: "0901 234 567" -> "0901234567"
function normalizePhone(value) {
  return typeof value === 'string' ? value.replace(/[\s.-]/g, '') : value;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isAtLeast16(dob) {
  const today = new Date();
  const limit = new Date(Date.UTC(today.getFullYear() - 16, today.getMonth(), today.getDate()));
  return new Date(`${dob}T00:00:00Z`) <= limit;
}

// POST và PUT dùng cùng một bộ trường. member_id, card_code, reg_date do database sinh.
function validateMember(member) {
  if (!member || typeof member !== 'object' || Array.isArray(member)) {
    return { error: 'Dữ liệu hội viên phải là một object.' };
  }

  if ('member_id' in member || 'card_code' in member || 'reg_date' in member) {
    return { error: 'Mã hội viên, mã thẻ và ngày đăng ký do database tự sinh, không được nhập hoặc thay đổi.' };
  }

  if (Object.keys(member).some((key) => !MEMBER_FIELDS.has(key))) {
    return { error: 'Dữ liệu chứa trường hội viên không được hỗ trợ.' };
  }

  const { full_name, email, national_id, gender, dob } = member;
  const phone = normalizePhone(member.phone);

  if (!isText(full_name, 150)) {
    return { error: 'Họ tên phải từ 1 đến 150 ký tự.' };
  }

  if (typeof phone !== 'string' || !/^0\d{9,10}$/.test(phone)) {
    return { error: 'Số điện thoại phải bắt đầu bằng 0 và có 10 hoặc 11 chữ số.' };
  }

  if (typeof email !== 'string' || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { error: 'Email không hợp lệ.' };
  }

  if (typeof national_id !== 'string' || !/^(\d{9}|\d{12})$/.test(national_id.trim())) {
    return { error: 'CCCD phải có 12 chữ số (hoặc CMND 9 chữ số).' };
  }

  if (!GENDERS.includes(gender)) {
    return { error: 'Giới tính phải là Nam, Nữ hoặc Khác.' };
  }

  if (!isValidDate(dob)) {
    return { error: 'Ngày sinh phải có dạng YYYY-MM-DD và là ngày có thật.' };
  }

  if (!isAtLeast16(dob)) {
    return { error: 'Hội viên phải đủ 16 tuổi.' };
  }

  return { error: null };
}

function validateMemberId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || Number(value) > 2147483647) {
    return { error: 'Mã hội viên không hợp lệ.' };
  }

  return { error: null, value: Number(value) };
}

module.exports = { validateMember, validateMemberId, normalizePhone };
