const { isObject, isText, isPositiveId } = require('./validationRules');
const normalizePhone = value => value.replace(/[\s.()\-]/g, '');
const fields = new Set(['name','street','ward','city','open_time','close_time','capacity','status','phones','service_ids','amenities','confirm_service_removal']);
function validateBranch(body) {
  const invalid = message => ({ error: message });
  if (!isObject(body) || Object.keys(body).some(key => !fields.has(key))) return invalid('Dữ liệu chi nhánh chứa trường không hợp lệ.');
  for (const [key, length] of [['name',150],['street',200],['ward',100],['city',100]]) {
    if (!isText(body[key],length)) return invalid('Tên và địa chỉ chi nhánh không được trống hoặc vượt độ dài cho phép.');
  }
  const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
  const fullTime = value => value.length === 5 ? value + ':00' : value;
  if (!validTime(body.open_time) || !validTime(body.close_time) || fullTime(body.open_time) >= fullTime(body.close_time)) return invalid('Giờ mở cửa phải sớm hơn giờ đóng cửa trong cùng ngày.');
  if (!isPositiveId(body.capacity) || !['Mở cửa','Tạm đóng'].includes(body.status)) return invalid('Sức chứa phải là số nguyên dương; trạng thái là Mở cửa hoặc Tạm đóng.');
  if (!Array.isArray(body.phones) || body.phones.some(phone => typeof phone !== 'string' || !/^\+?\d{9,15}$/.test(normalizePhone(phone)))) return invalid('Điện thoại phải có 9–15 chữ số, có thể bắt đầu bằng dấu +.');
  if (new Set(body.phones.map(normalizePhone)).size !== body.phones.length) return invalid('Số điện thoại chi nhánh không được trùng.');
  if (!Array.isArray(body.service_ids) || !body.service_ids.every(isPositiveId) || new Set(body.service_ids).size !== body.service_ids.length) return invalid('Danh sách dịch vụ không hợp lệ hoặc bị trùng.');
  if (!Array.isArray(body.amenities) || body.amenities.some(item => !isObject(item) || !isPositiveId(item.amenity_id) || !isPositiveId(item.quantity)) || new Set(body.amenities.map(item => item.amenity_id)).size !== body.amenities.length) return invalid('Tiện ích không được trùng; mã và số lượng phải là số nguyên dương.');
  if (body.confirm_service_removal !== undefined && typeof body.confirm_service_removal !== 'boolean') return invalid('Xác nhận gỡ dịch vụ không hợp lệ.');
  return { error: null };
}
module.exports = { validateBranch, normalizePhone };
