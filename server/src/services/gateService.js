const AppError = require('../errors/AppError');
const gateRepository = require('../repositories/gateRepository');

function gateError(error, failureMessage) {
  if (error instanceof AppError) {
    return error;
  }

  if (error.number === 50001) {
    return new AppError(400, error.message);
  }

  if (error.number === 50004) {
    return new AppError(404, error.message);
  }

  // FK_CHECKIN_ENTRY / FK_CHECKIN_EXIT: cửa đã có lượt ra vào.
  if (error.number === 547) {
    return new AppError(409, 'Cửa đã có lượt ra vào nên không thể xóa. Hãy chuyển sang Tạm ngưng.');
  }

  return new AppError(500, failureMessage, { cause: error });
}

function requireGate(gate) {
  if (!gate) {
    throw new AppError(404, 'Không tìm thấy cửa.');
  }

  return gate;
}

async function getGates(branchId) {
  try {
    return await gateRepository.getGates(branchId);
  } catch (error) {
    throw gateError(error, 'Không thể lấy danh sách cửa.');
  }
}

async function createGate(gate) {
  try {
    return await gateRepository.createGate(gate);
  } catch (error) {
    throw gateError(error, 'Không thể thêm cửa.');
  }
}

async function updateGate(branchId, gateNo, gate) {
  try {
    return requireGate(await gateRepository.updateGate(branchId, gateNo, gate));
  } catch (error) {
    throw gateError(error, 'Không thể cập nhật cửa.');
  }
}

async function deleteGate(branchId, gateNo) {
  try {
    if (!await gateRepository.deleteGate(branchId, gateNo)) {
      throw new AppError(404, 'Không tìm thấy cửa.');
    }
  } catch (error) {
    throw gateError(error, 'Không thể xóa cửa.');
  }
}

module.exports = { getGates, createGate, updateGate, deleteGate };
