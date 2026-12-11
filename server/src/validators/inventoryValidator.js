const { isPositiveId, isQuantity, isMoney, isObject } = require('./validationRules');

function validateReceiptStaff(receipt) {
  if (!isObject(receipt) || !isPositiveId(receipt.branch_id) || !isPositiveId(receipt.staff_id)) {
    return { error: 'Chọn chi nhánh và nhân viên nhập hàng.' };
  }

  return { error: null };
}

function validateReceipt(receipt) {
  const result = validateReceiptStaff(receipt);
  if (result.error) {
    return result;
  }

  const { lines } = receipt;

  if (!Array.isArray(lines) || !lines.length || lines.length > 100) {
    return { error: 'Phiếu nhập cần từ 1 đến 100 dòng hàng.' };
  }

  const invalidLine = lines.some((line) =>
    !isObject(line) || !isPositiveId(line.product_id) ||
    !isQuantity(line.quantity) || line.quantity <= 0 || !isMoney(line.import_price)
  );
  if (invalidLine) {
    return { error: 'Dòng nhập cần sản phẩm, số lượng nguyên dương và giá nhập hợp lệ.' };
  }

  const productIds = new Set(lines.map((line) => line.product_id));
  if (productIds.size !== lines.length) {
    return { error: 'Sản phẩm bị lặp trong phiếu nhập.' };
  }

  return { error: null };
}

function validateStockAdjustment(adjustment) {
  if (!isObject(adjustment) || !isQuantity(adjustment.quantity) || !isQuantity(adjustment.expected_quantity)) {
    return { error: 'Số lượng tồn kho phải là số nguyên không âm.' };
  }

  return { error: null };
}

function validateInventoryId(value) {
  const id = Number(value);
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || !isPositiveId(id)) {
    return { error: 'Mã không hợp lệ.' };
  }

  return { error: null, value: id };
}

function validateBranchQuery(value, required = true) {
  if (value === undefined) {
    return required
      ? { error: 'Chọn chi nhánh.' }
      : { error: null, value: null };
  }

  return validateInventoryId(value);
}

module.exports = {
  validateReceipt,
  validateStockAdjustment,
  validateInventoryId,
  validateBranchQuery,
};
