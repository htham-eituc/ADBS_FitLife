const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const AppError = require('../errors/AppError');
const { validateProductImage } = require('../validators/productValidator');
const { PRODUCT_IMAGE_DIRECTORY } = require('../config/storage');

async function uploadProductImage(buffer) {
  const { error, extension } = validateProductImage(buffer);
  if (error) {
    throw new AppError(415, error);
  }

  const filename = randomUUID() + '.' + extension;
  try {
    await fs.mkdir(PRODUCT_IMAGE_DIRECTORY, { recursive: true });
    await fs.writeFile(path.join(PRODUCT_IMAGE_DIRECTORY, filename), buffer, { flag: 'wx' });
  } catch (cause) {
    throw new AppError(500, 'Không lưu được ảnh. Vui lòng thử lại.', { cause });
  }
  return { image_url: '/uploads/products/' + filename };
}

module.exports = { uploadProductImage };
