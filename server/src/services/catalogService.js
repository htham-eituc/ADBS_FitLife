const AppError = require('../errors/AppError');
const catalogRepository = require('../repositories/catalogRepository');

function catalogError(error, removing = false) {
  if (error instanceof AppError) {
    return error;
  }
  if (error.number === 50004) {
    return new AppError(404, error.message);
  }
  if ([50001, 50003, 50005].includes(error.number)) {
    return new AppError(400, error.message);
  }
  if ([50002, 50006].includes(error.number)) {
    return new AppError(409, error.message);
  }
  if ([2627, 2601].includes(error.number)) {
    return new AppError(409, 'Dữ liệu đã tồn tại. Kiểm tra tên hoặc mã yêu cầu.');
  }
  if (error.number === 547) {
    return removing
      ? new AppError(409, 'Dữ liệu đã được sử dụng. Hãy ngừng bán hoặc gỡ liên kết phù hợp thay vì xóa lịch sử.')
      : new AppError(400, 'Dữ liệu vi phạm ràng buộc; kiểm tra chi nhánh, loại dịch vụ, số lượng và các mã liên quan.');
  }
  if ([515, 8115, 8152, 2628].includes(error.number)) {
    return new AppError(400, 'Dữ liệu vượt giới hạn cho phép.');
  }
  if (error.number === 1205) {
    return new AppError(409, 'Có thao tác đồng thời. Hãy tải lại và thử lại.');
  }
  return new AppError(500, 'Không thực hiện được thao tác.', { cause: error });
}

function requireCatalogItem(item) {
  if (!item) {
    throw new AppError(404, 'Không tìm thấy dữ liệu.');
  }
  return item;
}

async function getBranchCatalog() {
  try { return await catalogRepository.getBranchCatalog(); } catch(error) { throw catalogError(error); }
}

async function getServices() {
  try {
    return await catalogRepository.getServices();
  } catch (error) {
    throw catalogError(error);
  }
}

async function saveService(id, data) {
  try {
    return await catalogRepository.saveService(id, data);
  } catch (error) {
    throw catalogError(error);
  }
}

async function deleteService(id) {
  try {
    return await catalogRepository.deleteService(id);
  } catch (error) {
    throw catalogError(error, true);
  }
}

async function getService(id) {
  const items = await getServices();
  return requireCatalogItem(items.find(item => item.service_id === id));
}

async function getPlans() {
  try {
    return await catalogRepository.getPlans();
  } catch (error) {
    throw catalogError(error);
  }
}

async function savePlan(id, data) {
  try {
    return await catalogRepository.savePlan(id, data);
  } catch (error) {
    throw catalogError(error);
  }
}

async function deletePlan(id) {
  try {
    return await catalogRepository.deletePlan(id);
  } catch (error) {
    throw catalogError(error, true);
  }
}

async function getPlan(id) {
  const items = await getPlans();
  return requireCatalogItem(items.find(item => item.plan_code === id));
}

async function getAmenities() {
  try {
    return await catalogRepository.getAmenities();
  } catch (error) {
    throw catalogError(error);
  }
}

async function saveAmenity(id, data) {
  try {
    return await catalogRepository.saveAmenity(id, data);
  } catch (error) {
    throw catalogError(error);
  }
}

async function deleteAmenity(id) {
  try {
    return await catalogRepository.deleteAmenity(id);
  } catch (error) {
    throw catalogError(error, true);
  }
}

async function getAmenity(id) {
  const items = await getAmenities();
  return requireCatalogItem(items.find(item => item.amenity_id === id));
}

module.exports = {
  getBranchCatalog,
  getServices,
  saveService,
  deleteService,
  getService,
  getPlans,
  savePlan,
  deletePlan,
  getPlan,
  getAmenities,
  saveAmenity,
  deleteAmenity,
  getAmenity,
};
