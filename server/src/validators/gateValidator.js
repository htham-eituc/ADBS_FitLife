const { isPositiveId, isObject } = require('./validationRules');
function id(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && isPositiveId(Number(value));
}
function scan(body) {
  if (!isObject(body) || Object.keys(body).some(key => !['branch_id','gate_no','card_code','direction'].includes(key))
    || !isPositiveId(body.branch_id) || !isPositiveId(body.gate_no) || !['in','out'].includes(body.direction)
    || typeof body.card_code !== 'string' || !body.card_code.trim() || body.card_code.length > 50) {
    return { error: 'Chọn chi nhánh, cửa, nhập mã thẻ và thao tác quét hợp lệ.' };
  }
  return { error: null };
}
module.exports = { id, scan };
