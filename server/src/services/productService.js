const AppError = require('../errors/AppError');
const productRepository = require('../repositories/productRepository');

async function getProducts() {
  try {
    return await productRepository.getProducts();
  } catch (error) {
    throw new AppError(500, 'Không thể lấy danh sách sản phẩm', { cause: error });
  }
}

async function createProduct(product) {
  try {
    return await productRepository.createProduct(product);
  } catch (error) {
    if ([2627, 2601].includes(error.number)) {
      throw new AppError(409, 'Mã sản phẩm đã tồn tại');
    }

    throw new AppError(500, 'Không thể thêm sản phẩm', { cause: error });
  }
}

module.exports = { getProducts, createProduct };
