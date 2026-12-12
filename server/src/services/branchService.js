const AppError = require('../errors/AppError');
const repository = require('../repositories/branchRepository');
const { normalizePhone } = require('../validators/branchValidator');
function branchError(error) {
  if (error instanceof AppError) return error;
  if (error.number === 50004) return new AppError(404,error.message);
  if ([50002,50006].includes(error.number)) return new AppError(409,error.message);
  if (error.number === 50001) return new AppError(400,error.message);
  if ([2627,2601].includes(error.number)) return new AppError(409,'Điện thoại hoặc dữ liệu liên kết bị trùng.');
  if ([547,515,8115,8152,2628].includes(error.number)) return new AppError(400,'Dữ liệu vi phạm ràng buộc chi nhánh. Kiểm tra các mã và độ dài trường.');
  if (error.number === 1205) return new AppError(409,'Có cập nhật đồng thời. Tải lại và thử lưu lần nữa.');
  return new AppError(500,'Không xử lý được chi nhánh. Vui lòng thử lại.',{cause:error});
}
async function getBranches() {
  try { return await repository.getBranches(); } catch(error) { throw branchError(error); }
}
async function getBranch(id) {
  try {
    const branch=(await repository.getBranches(id))[0];
    if (!branch) throw new AppError(404,'Không tìm thấy chi nhánh.');
    return branch;
  } catch(error) { throw branchError(error); }
}
async function saveBranch(id,body) {
  const input={...body,phones:body.phones.map(normalizePhone)};
  try { return await repository.saveBranch(id,input); } catch(error) { throw branchError(error); }
}
async function deleteBranch(id) {
  try { await repository.deleteBranch(id); } catch(error) { throw branchError(error); }
}
module.exports = { getBranches, getBranch, saveBranch, deleteBranch };
