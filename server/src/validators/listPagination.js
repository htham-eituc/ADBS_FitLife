const AppError = require('../errors/AppError');

function positiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)
    || !Number.isSafeInteger(Number(value)) || Number(value) > maximum) {
    throw new AppError(400, 'Invalid pagination parameter.');
  }
  return Number(value);
}

function listPagination(query) {
  if (query.page === undefined && query.page_size === undefined) return null;
  return {
    page: positiveInteger(query.page, 1, 21474836),
    pageSize: positiveInteger(query.page_size, 10, 100),
  };
}

module.exports = { listPagination, positiveInteger };
