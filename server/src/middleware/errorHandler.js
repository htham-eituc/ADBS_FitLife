const AppError = require('../errors/AppError');

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const isAppError = error instanceof AppError;
  const isInvalidJson = error.type === 'entity.parse.failed';
  const isTooLarge = error.type === 'entity.too.large';
  const statusCode = isAppError ? error.statusCode : isInvalidJson ? 400 : isTooLarge ? 413 : 500;

  if (statusCode >= 500) {
    console.error(error.message || 'Unhandled server error', error.cause || error);
  }

  const body = isAppError && error.responseBody
    ? error.responseBody
    : { message: isAppError ? error.message : isInvalidJson ? 'JSON không hợp lệ.' : isTooLarge ? 'File hoặc dữ liệu vượt kích thước cho phép. Ảnh tối đa 5 MB.' : 'Internal server error' };
  return res.status(statusCode).json(body);
}

module.exports = errorHandler;
