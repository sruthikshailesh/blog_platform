/**
 * src/routes/api-auth.js
 * Sign up, sign in, sign out, and "who am I".
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const users = require('../services/users');
const { signupSchema, loginSchema } = require('../lib/validate');
const { apiError, zodFields } = require('../middleware/errors');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: async (req, res) => apiError(res, 429, 'RATE_LIMITED', 'Too many attempts. Try again in 15 minutes.'),
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: async (req, res) => apiError(res, 429, 'RATE_LIMITED', 'Too many sign-ups from this address. Try again later.'),
});

/** Start a fresh session id (avoids session fixation), keep the CSRF token. */
function logIn(req, user, remember, done) {
  const csrf = req.session.csrf;
  req.session.regenerate((error) => {
    if (error) return done(error);
    req.session.userId = user.id;
    req.session.csrf = csrf;
    if (remember) req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;
    return req.session.save(done);
  });
}

router.post('/signup', signupLimiter, async (req, res) => {
  const parsed = signupSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return apiError(res, 400, 'VALIDATION', 'Check the fields below.', zodFields(parsed));
  }

  const { name, username, email, password } = parsed.data;
  const fields = {};
  if (await users.usernameTaken(username)) fields.username = 'That username is taken.';
  if (await users.emailTaken(email)) fields.email = 'That email already has an account.';
  if (Object.keys(fields).length) {
    return apiError(res, 409, 'TAKEN', 'Some details are already in use.', fields);
  }

  const user = await users.create({ name, username, email, password });
  return logIn(req, user, false, (error) => {
    if (error) return apiError(res, 500, 'SESSION', 'Could not start your session.');
    return res.status(201).json({ user, csrfToken: req.session.csrf });
  });
});

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return apiError(res, 400, 'VALIDATION', 'Check the fields below.', zodFields(parsed));
  }

  const { identifier, password, remember } = parsed.data;
  const found = await users.findForLogin(identifier);
  if (!found || !await users.checkPassword(found, password)) {
    return apiError(res, 401, 'BAD_LOGIN', 'Email or password is incorrect.');
  }

  const user = await users.byId(found.id);
  return logIn(req, user, remember, (error) => {
    if (error) return apiError(res, 500, 'SESSION', 'Could not start your session.');
    return res.json({ user });
  });
});

router.post('/logout', async (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('scribbl.sid');
    if (req.accepts(['html', 'json']) === 'html') return res.redirect('/');
    return res.json({ ok: true });
  });
});

router.get('/me', async (req, res) => {
  const user = req.session.userId ? await users.byId(req.session.userId) : null;
  res.json({ user, csrfToken: req.session.csrf || null });
});

module.exports = router;
module.exports.logIn = logIn;
