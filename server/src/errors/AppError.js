class AppError extends Error {
  constructor(statusCode, message, { cause, responseBody } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.responseBody = responseBody;

    if (cause) {
      this.cause = cause;
    }
  }
}

module.exports = AppError;
