const AppError = require('../utils/AppError');

// Checks req.params, req.query and req.body against zod schemas.
// Clean data is stored on req.valid so controllers never touch raw input.
function validate(schemas) {
  return (req, res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;

      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: [part, ...issue.path].join('.'),
          message: issue.message,
        }));
        return next(new AppError(400, 'Validation failed', details));
      }
      req.valid[part] = result.data;
    }
    next();
  };
}

module.exports = validate;
