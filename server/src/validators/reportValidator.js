const AppError = require('../errors/AppError');
function filters(query) {
  const value = { branchId: null, memberId: null, from: null, to: null, year: new Date().getFullYear() };
  for (const [key, target] of [['branch_id','branchId'],['member_id','memberId'],['year','year']]) {
    if (query[key] !== undefined) {
      if (typeof query[key] !== 'string' || !/^[1-9]\d*$/.test(query[key]) || Number(query[key]) > (key === 'year' ? 9998 : 2147483647)) throw new AppError(400, 'Invalid ' + key);
      value[target] = Number(query[key]);
    }
  }
  for (const key of ['from','to']) {
    if (query[key] !== undefined) {
      const date = query[key];
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '0001-01-01' || date > '9998-12-31' || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) throw new AppError(400, 'Invalid ' + key + ' date');
      value[key] = date;
    }
  }
  if (value.from && value.to && value.from > value.to) throw new AppError(400, 'Start date must not exceed end date');
  value.grain = query.grain === undefined ? 'day' : query.grain;
  if (!['day','month','quarter','year'].includes(value.grain)) throw new AppError(400, 'Invalid report interval');
  return value;
}
module.exports = { filters };
