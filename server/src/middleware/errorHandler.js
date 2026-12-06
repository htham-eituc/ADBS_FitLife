const AppError = require('../errors/AppError');

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? error.statusCode : 500;

  if (statusCode >= 500) {
    console.error(error.message || 'Unhandled server error', error.cause || error);
  }

  const body = isAppError && error.responseBody
    ? error.responseBody
    : { message: isAppError ? error.message : 'Internal server error' };
  return res.status(statusCode).json(body);
}

module.exports = errorHandler;
