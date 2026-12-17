const { isObject, isPositiveId } = require('./validationRules');
const { parseId } = require('./gateValidator');

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Cửa gửi mã thẻ; lễ tân ghi thủ công thì gửi mã hội viên. Chỉ được gửi một trong hai.
function validateScan(body) {
  if (!isObject(body)) {
    return { error: 'Dữ liệu quét thẻ phải là một object.' };
  }

  const unknown = Object.keys(body).filter(key => !['branch_id', 'gate_no', 'card_code', 'member_id'].includes(key));
  if (unknown.length) {
    return { error: `Trường không hợp lệ: ${unknown.join(', ')}.` };
  }

  if (!isPositiveId(body.branch_id) || !isPositiveId(body.gate_no)) {
    return { error: 'Vui lòng chọn chi nhánh và cửa.' };
  }

  const hasCard = body.card_code !== undefined && body.card_code !== null;
  const hasMember = body.member_id !== undefined && body.member_id !== null;
  if (hasCard === hasMember) {
    return { error: 'Cần đúng một trong hai: mã thẻ hoặc mã hội viên.' };
  }

  if (hasCard && (typeof body.card_code !== 'string' || !body.card_code.trim() || body.card_code.length > 50)) {
    return { error: 'Mã thẻ/QR không hợp lệ.' };
  }

  if (hasMember && !isPositiveId(body.member_id)) {
    return { error: 'Mã hội viên không hợp lệ.' };
  }

  return { value: body };
}

function validateCheckinQuery(query) {
  const filters = { branchId: null, memberId: null, date: null, fromHour: null, toHour: null, open: null, limit: 200 };

  if (query.branch_id !== undefined) {
    const branch = parseId(query.branch_id, 'Mã chi nhánh không hợp lệ.');
    if (branch.error) return branch;
    filters.branchId = branch.value;
  }

  if (query.member_id !== undefined) {
    const member = parseId(query.member_id, 'Mã hội viên không hợp lệ.');
    if (member.error) return member;
    filters.memberId = member.value;
  }

  if (query.date !== undefined) {
    if (!isIsoDate(query.date)) {
      return { error: 'Ngày phải có dạng YYYY-MM-DD.' };
    }
    filters.date = query.date;
  }

  // Khung giờ vào: từ from_hour đến trước to_hour.
  for (const [key, name, min, max] of [['from_hour', 'fromHour', 0, 23], ['to_hour', 'toHour', 1, 24]]) {
    if (query[key] === undefined) continue;
    const hour = Number(query[key]);
    if (!/^\d{1,2}$/.test(query[key]) || hour < min || hour > max) {
      return { error: 'Khung giờ không hợp lệ.' };
    }
    filters[name] = hour;
  }

  if (filters.fromHour !== null && filters.toHour !== null && filters.fromHour >= filters.toHour) {
    return { error: 'Giờ bắt đầu phải trước giờ kết thúc.' };
  }

  if (query.open !== undefined) {
    if (!['true', 'false'].includes(query.open)) {
      return { error: 'Tham số open phải là true hoặc false.' };
    }
    filters.open = query.open === 'true';
  }

  if (query.limit !== undefined) {
    const limit = parseId(query.limit, 'Giới hạn phải từ 1 đến 500.');
    if (limit.error || limit.value > 500) return { error: 'Giới hạn phải từ 1 đến 500.' };
    filters.limit = limit.value;
  }

  return { value: filters };
}

function validateSummaryQuery(query) {
  const branch = parseId(query.branch_id, 'Vui lòng chọn chi nhánh hợp lệ.');
  return branch.error ? branch : { value: { branchId: branch.value } };
}

module.exports = { validateScan, validateCheckinQuery, validateSummaryQuery };
