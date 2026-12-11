/**
 * middleware/auth.js
 * Two guards: one for pages (redirect to /login) and
 * one for JSON API calls (401 with a message).
 */

function requireLogin(req, res, next) {
  if (req.session && req.session.userId) return next();
  const target = encodeURIComponent(req.originalUrl || '/');
  return res.redirect('/login?next=' + target);
}

function requireApiLogin(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ error: 'Log in to do that.' });
}

module.exports = { requireLogin, requireApiLogin };
