const repository = require('../repositories/reportRepository');
const AppError = require('../errors/AppError');
async function loyalty(filters) {
  if (!filters.memberId) throw new AppError(400, 'member_id is required');
  const result = await repository.loyalty(filters);
  if (!result.member) throw new AppError(404, 'Member not found');
  return result;
}
module.exports = { finance: repository.finance, operations: repository.operations, loyalty };
