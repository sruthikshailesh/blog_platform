/**
 * src/middleware/csrf.js
 * Double-submit token kept in the session, sent back in a form field or
 * in the X-CSRF-Token header. SameSite=Lax also helps.
 * A simple origin check runs first for form posts.
 */
const crypto = require('crypto');

function ensureToken(req) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}

/** Give every render a token and every response a readable one for fetch calls. */
function attachToken(req, res, next) {
  const token = ensureToken(req);
  res.locals.csrfToken = token;
  res.set('X-CSRF-Token', token);
  next();
}

function sameOrigin(req) {
  const origin = req.get('origin');
  if (!origin) return true; // non-browser clients and same-origin form posts
  try {
    return new URL(origin).host === req.get('host');
  } catch {
    return false;
  }
}

function verifyToken(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  if (!sameOrigin(req)) {
    return res.status(403).json({ error: { code: 'BAD_ORIGIN', message: 'Request blocked.' } });
  }

  const sent = req.get('x-csrf-token') || (req.body && req.body._csrf) || '';
  if (!req.session.csrf || sent !== req.session.csrf) {
    return res.status(403).json({ error: { code: 'BAD_CSRF', message: 'Your session expired. Reload the page and try again.' } });
  }
  return next();
}

module.exports = { attachToken, verifyToken };
