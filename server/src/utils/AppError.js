// An error we throw on purpose, with the HTTP status code to send back.
class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    if (details) {
      this.details = details;
    }
  }
}

module.exports = AppError;
