const PRODUCT_STATUSES = ['Đang bán', 'Ngừng bán'];
const PRODUCT_FIELDS = new Set(['name', 'category', 'price', 'status', 'image_url']);

function validImageUrl(value) {
  if (value === undefined || value === null || value === '') {
    return true;
  }

  if (typeof value !== 'string' || value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/u.test(value)) {
    return false;
  }

  if (value.startsWith('/')) {
    return value.length > 1 && !value.startsWith('//');
  }

  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && ['http:', 'https:'].includes(url.protocol)
      && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

// PUT uses the same complete writable representation as POST. Keys are DB-owned.
function validateProduct(product) {
  if (!product || typeof product !== 'object' || Array.isArray(product)) {
    return { error: 'Dữ liệu sản phẩm phải là một object.' };
  }
  if (Object.hasOwn(product, 'product_id')) {
    return { error: 'Mã sản phẩm do database tự sinh, không được nhập hoặc thay đổi.' };
  }
  if (Object.keys(product).some((key) => !PRODUCT_FIELDS.has(key))) {
    return { error: 'Dữ liệu chứa trường sản phẩm không được hỗ trợ.' };
  }
  const { name, category, price, status, image_url } = product;
  if (typeof name !== 'string' || !name.trim() || name.length > 150) {
    return { error: 'Tên sản phẩm phải từ 1 đến 150 ký tự.' };
  }
  if (typeof category !== 'string' || !category.trim() || category.length > 100) {
    return { error: 'Loại sản phẩm phải từ 1 đến 100 ký tự.' };
  }
  const cents = Math.round(price * 100);
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0
      || !Number.isSafeInteger(cents) || Math.abs(price * 100 - cents) > 0.000001) {
    return { error: 'Giá phải lớn hơn 0, có tối đa 2 chữ số thập phân và nằm trong giới hạn xử lý chính xác.' };
  }
  if (!PRODUCT_STATUSES.includes(status)) {
    return { error: 'Trạng thái phải là Đang bán hoặc Ngừng bán.' };
  }

  if (!validImageUrl(image_url)) {
    return { error: 'Ảnh phải là URL http/https hoặc đường dẫn /images/..., tối đa 2048 ký tự và không có khoảng trắng.' };
  }

  return { error: null };
}

function validateProductId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value) || Number(value) > 2147483647) {
    return { error: 'Mã sản phẩm không hợp lệ.' };
  }
  return { error: null, value: Number(value) };
}

function validateProductBranchId(value) {
  if (value === undefined) {
    return { error: null, value: null };
  }

  const result = validateProductId(value);
  if (result.error) {
    return { error: 'Mã chi nhánh không hợp lệ.' };
  }

  return result;
}

function validateProductImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { error: 'Chọn ảnh JPG, PNG hoặc WebP hợp lệ.' };
  }
  const png = buffer.length >= 45
    && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && buffer.toString('ascii', 12, 16) === 'IHDR'
    && buffer.readUInt32BE(16) > 0 && buffer.readUInt32BE(20) > 0
    && buffer.toString('ascii', buffer.length - 8, buffer.length - 4) === 'IEND';
  const jpg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
    && buffer[buffer.length - 2] === 255 && buffer[buffer.length - 1] === 217;
  const webp = buffer.length >= 20 && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP'
    && buffer.readUInt32LE(4) + 8 === buffer.length
    && ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.toString('ascii', 12, 16));
  const extension = png ? 'png' : jpg ? 'jpg' : webp ? 'webp' : null;
  return extension ? { error: null, extension } : { error: 'Nội dung file không phải ảnh JPG, PNG hoặc WebP hợp lệ.' };
}

module.exports = {
  validImageUrl,
  validateProduct,
  validateProductId,
  validateProductBranchId,
  validateProductImage,
};
