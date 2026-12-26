const AppError = require('../errors/AppError');
const memberRepository = require('../repositories/memberRepository');
const { normalizePhone } = require('../validators/memberValidator');

// Các stored procedure THROW 50001 / 50002 / 50004 kèm thông báo tiếng Việt.
function memberError(error, failureMessage) {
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

  if ([2627, 2601].includes(error.number)) {
    return new AppError(409, 'Số điện thoại, email hoặc CCCD đã được dùng cho hội viên khác.');
  }

  if (error.number === 547) {
    return new AppError(409, 'Dữ liệu hội viên vi phạm ràng buộc database.');
  }

  return new AppError(500, failureMessage, { cause: error });
}

function requireMember(member) {
  if (!member) {
    throw new AppError(404, 'Không tìm thấy hội viên.');
  }

  return member;
}

function cleanMember(member) {
  return {
    full_name: member.full_name.trim(),
    phone: normalizePhone(member.phone),
    email: member.email.trim().toLowerCase(),
    national_id: member.national_id.trim(),
    gender: member.gender,
    dob: member.dob,
  };
}

async function getMembers() {
  try {
    return await memberRepository.getMembers();
  } catch (error) {
    throw memberError(error, 'Không thể lấy danh sách hội viên.');
  }
}

async function getInactiveMembers(days) {
  try {
    return await memberRepository.getInactiveMembers(days);
  } catch (error) {
    throw memberError(error, 'Không thể lấy danh sách hội viên lâu chưa quay lại.');
  }
}

async function getMember(memberId) {
  try {
    return requireMember(await memberRepository.getMember(memberId));
  } catch (error) {
    throw memberError(error, 'Không thể lấy hồ sơ hội viên.');
  }
}

async function createMember(member) {
  try {
    return await memberRepository.createMember(cleanMember(member));
  } catch (error) {
    throw memberError(error, 'Không thể thêm hội viên.');
  }
}

async function updateMember(memberId, member) {
  try {
    return await memberRepository.updateMember(memberId, cleanMember(member));
  } catch (error) {
    throw memberError(error, 'Không thể cập nhật hội viên.');
  }
}

async function deleteMember(memberId) {
  try {
    await memberRepository.deleteMember(memberId);
  } catch (error) {
    throw memberError(error, 'Không thể xóa hội viên.');
  }
}

async function getMemberPlans(memberId) {
  try {
    requireMember(await memberRepository.getMember(memberId));
    return await memberRepository.getMemberPlans(memberId);
  } catch (error) {
    throw memberError(error, 'Không thể lấy danh sách gói của hội viên.');
  }
}

module.exports = {
  getMembers,
  getInactiveMembers,
  getMember,
  createMember,
  updateMember,
  deleteMember,
  getMemberPlans,
};
