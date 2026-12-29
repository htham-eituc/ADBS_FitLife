const AppError = require('../errors/AppError');
const inventoryRepository = require('../repositories/inventoryRepository');

function inventoryError(error) {
  if (error instanceof AppError) {
    return error;
  }

  if (error.number === 50004) {
    return new AppError(404, error.message);
  }

  if ([50001, 50003, 50005].includes(error.number)) {
    return new AppError(400, error.message);
  }

  if (error.number === 50002) {
    return new AppError(409, error.message);
  }

  if ([2627, 2601].includes(error.number)) {
    return new AppError(409, 'Dữ liệu đã tồn tại. Kiểm tra tên hoặc mã yêu cầu.');
  }

  if (error.number === 547) {
    return new AppError(400, 'Dữ liệu vi phạm ràng buộc; kiểm tra chi nhánh, loại dịch vụ, số lượng và các mã liên quan.');
  }

  if ([515, 8115, 8152, 2628].includes(error.number)) {
    return new AppError(400, 'Dữ liệu vượt giới hạn cho phép.');
  }

  if (error.number === 1205) {
    return new AppError(409, 'Có thao tác đồng thời. Hãy tải lại và thử lại.');
  }

  return new AppError(500, 'Không thực hiện được thao tác.', { cause: error });
}

async function getOptions() {
  try {
    return await inventoryRepository.getOptions();
  } catch (error) {
    throw inventoryError(error);
  }
}

async function getInventory(branchId, pagination, search) {
  try {
    return await inventoryRepository.getInventory(branchId, pagination, search);
  } catch (error) {
    throw inventoryError(error);
  }
}

async function getReceipts(branchId, pagination) {
  try {
    return await inventoryRepository.getReceipts(branchId, null, pagination);
  } catch (error) {
    throw inventoryError(error);
  }
}

async function createReceipt(receipt) {
  try {
    return await inventoryRepository.createReceipt(receipt);
  } catch (error) {
    throw inventoryError(error);
  }
}

async function adjustStock(branchId, productId, adjustment) {
  try {
    return await inventoryRepository.adjustStock(branchId, productId, adjustment);
  } catch (error) {
    throw inventoryError(error);
  }
}

module.exports = {
  getOptions,
  getInventory,
  getReceipts,
  createReceipt,
  adjustStock,
};
