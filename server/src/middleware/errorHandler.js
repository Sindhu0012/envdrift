const AppError = require('../utils/AppError');

// One place that turns every error into a clean JSON response.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.statusCode).json(body);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid id' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'This item already exists' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server' });
}

module.exports = errorHandler;
