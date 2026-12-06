const PRODUCT_STATUSES = ['Đang bán', 'Ngừng bán'];

function validateProduct(product) {
  const { product_id, name, category, price, status } = product;

  if (
    !Number.isInteger(product_id) ||
    product_id <= 0 ||
    product_id > 2147483647 ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 150 ||
    typeof category !== 'string' ||
    !category.trim() ||
    category.length > 100 ||
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price >= 1e17 ||
    !PRODUCT_STATUSES.includes(status)
  ) {
    return { error: 'Dữ liệu sản phẩm không hợp lệ' };
  }

  return { error: null };
}

module.exports = { validateProduct };
