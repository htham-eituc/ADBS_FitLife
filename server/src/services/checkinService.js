const AppError = require('../errors/AppError');
const checkinRepository = require('../repositories/checkinRepository');

// usp_GateCheckIn / usp_GateCheckOut THROW 50001 / 50002 / 50004 kèm lý do từ chối.
function checkinError(error, failureMessage) {
  if (error instanceof AppError) {
    return error;
  }

  if (error.number === 50001) {
    return new AppError(400, error.message);
  }

  if (error.number === 50002) {
    return new AppError(409, error.message);
  }

  if (error.number === 50004) {
    return new AppError(404, error.message);
  }

  // UX_CHECKIN_open_member chặn lượt vào thứ hai khi hai cửa quét cùng lúc.
  if ([2627, 2601].includes(error.number)) {
    return new AppError(409, 'Hội viên đang có lượt vào chưa check-out.');
  }

  if (error.number === 547) {
    return new AppError(409, 'Dữ liệu ra vào vi phạm ràng buộc database.');
  }

  return new AppError(500, failureMessage, { cause: error });
}

function cleanScan(scan) {
  return {
    branch_id: scan.branch_id,
    gate_no: scan.gate_no,
    card_code: typeof scan.card_code === 'string' ? scan.card_code.trim().toUpperCase() : null,
    member_id: scan.member_id ?? null,
  };
}

async function getCheckins(filters) {
  try {
    return await checkinRepository.getCheckins(filters);
  } catch (error) {
    throw checkinError(error, 'Không thể lấy lịch sử ra vào.');
  }
}

async function getSummary(branchId) {
  try {
    const summary = await checkinRepository.getSummary(branchId);
    if (!summary) {
      throw new AppError(404, 'Không tìm thấy chi nhánh.');
    }
    return summary;
  } catch (error) {
    throw checkinError(error, 'Không thể lấy số liệu ra vào.');
  }
}

async function checkIn(scan) {
  try {
    return await checkinRepository.checkIn(cleanScan(scan));
  } catch (error) {
    throw checkinError(error, 'Không thể ghi lượt vào.');
  }
}

async function checkOut(scan) {
  try {
    return await checkinRepository.checkOut(cleanScan(scan));
  } catch (error) {
    throw checkinError(error, 'Không thể ghi lượt ra.');
  }
}

module.exports = { getCheckins, getSummary, checkIn, checkOut };
