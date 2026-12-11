/**
 * src/middleware/errors.js
 * One error shape for the API: { error: { code, message, fields? } }.
 */
class AppError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function apiError(res, status, code, message, fields) {
  return res.status(status).json({ error: { code, message, ...(fields ? { fields } : {}) } });
}

/** Turn a zod result into field errors. */
function zodFields(result) {
  const fields = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] || 'form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

function notFoundApi(req, res) {
  apiError(res, 404, 'NOT_FOUND', 'That resource does not exist.');
}

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  // multer rejects big files before the route runs.
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return apiError(res, 400, 'BAD_UPLOAD', 'The image must be 2MB or smaller.');
  }
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error('[error]', err);

  if (req.path.startsWith('/api/') || req.accepts(['html', 'json']) === 'json') {
    return apiError(res, status, err.code || 'SERVER_ERROR',
      status >= 500 ? 'Something went wrong on our side.' : err.message,
      err.fields);
  }
  return res.status(status).render('error', {
    status,
    message: status >= 500 ? 'Something went wrong on our side.' : err.message,
  });
}

module.exports = { AppError, apiError, zodFields, notFoundApi, errorHandler };
