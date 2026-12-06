const AppError = require('../errors/AppError');
const staffRepository = require('../repositories/staffRepository');

async function getStaff(branchId) {
  try {
    return await staffRepository.getStaff(branchId);
  } catch (error) {
    throw new AppError(500, 'Không thể lấy danh sách nhân viên', { cause: error });
  }
}

async function createStaff(staff) {
  try {
    return await staffRepository.createStaff(staff);
  } catch (error) {
    if ([2627, 2601].includes(error.number)) {
      throw new AppError(409, 'Mã nhân viên đã tồn tại');
    }

    if (error.number === 50001) {
      throw new AppError(409, 'Chi nhánh đã có quản lý');
    }

    if (error.number === 547) {
      throw new AppError(400, 'Chi nhánh không tồn tại');
    }

    throw new AppError(500, 'Không thể thêm nhân viên', { cause: error });
  }
}

module.exports = { getStaff, createStaff };
