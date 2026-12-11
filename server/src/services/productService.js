const AppError = require('../errors/AppError');
const productRepository = require('../repositories/productRepository');

function productError(error, failureMessage, deleting = false) {
  if (error instanceof AppError) {
    return error;
  }

  if (error.number === 50001) {
    return new AppError(400, error.message);
  }

  if (error.number === 50004) {
    return new AppError(404, error.message);
  }

  if (error.number === 50002) {
    return new AppError(409, error.message);
  }

  if (error.number === 547) {
    return deleting
      ? new AppError(409, 'Sản phẩm đã liên kết với tồn kho hoặc giao dịch. Hãy dùng Ngừng bán để giữ dữ liệu liên quan.')
      : new AppError(400, 'Dữ liệu sản phẩm vi phạm ràng buộc database.');
  }

  if ([2627, 2601].includes(error.number)) {
    return new AppError(409, 'Dữ liệu sản phẩm bị trùng.');
  }

  if ([515, 8115, 8152, 2628].includes(error.number)) {
    return new AppError(400, 'Dữ liệu sản phẩm vượt giới hạn cho phép.');
  }

  return new AppError(500, failureMessage, { cause: error });
}

function requireProduct(product) {
  if (!product) {
    throw new AppError(404, 'Không tìm thấy sản phẩm.');
  }

  return product;
}

async function getProducts(branchId) {
  try {
    return await productRepository.getProducts(branchId);
  } catch (error) {
    throw productError(error, 'Không thể lấy danh sách sản phẩm.');
  }
}

async function getProduct(productId) {
  try {
    const product = await productRepository.getProduct(productId);
    return requireProduct(product);
  } catch (error) {
    throw productError(error, 'Không thể lấy sản phẩm.');
  }
}

async function createProduct(product) {
  try {
    return await productRepository.createProduct(product);
  } catch (error) {
    throw productError(error, 'Không thể thêm sản phẩm.');
  }
}

async function updateProduct(productId, product) {
  try {
    const updated = await productRepository.updateProduct(productId, product);
    return requireProduct(updated);
  } catch (error) {
    throw productError(error, 'Không thể cập nhật sản phẩm.');
  }
}

async function deleteProduct(productId) {
  try {
    const deleted = await productRepository.deleteProduct(productId);
    requireProduct(deleted);
  } catch (error) {
    throw productError(error, 'Không thể xóa sản phẩm.', true);
  }
}

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct };
