/**
 * src/routes/api-me.js
 * Profile edits, password change and account deletion.
 */
const express = require('express');
const users = require('../services/users');
const { profileSchema, passwordSchema, deleteAccountSchema } = require('../lib/validate');
const { requireAuthApi } = require('../middleware/auth');
const { apiError, zodFields } = require('../middleware/errors');

const router = express.Router();

router.patch('/', requireAuthApi, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Check the fields.', zodFields(parsed));

  const fields = {};
  if (parsed.data.username && await users.usernameTaken(parsed.data.username, req.user.id)) {
    fields.username = 'That username is taken.';
  }
  if (Object.keys(fields).length) return apiError(res, 409, 'TAKEN', 'That username is taken.', fields);

  const me = await users.byId(req.user.id);
  const patch = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.bio !== undefined) patch.bio = parsed.data.bio;
  if (parsed.data.username !== undefined) patch.username = parsed.data.username;

  return res.json({ user: await users.update(me.id, patch) });
});

router.post('/password', requireAuthApi, async (req, res) => {
  const parsed = passwordSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Check the fields.', zodFields(parsed));

  const me = await users.byUsername(req.user.username);
  if (!await users.checkPassword(me, parsed.data.current_password)) {
    return apiError(res, 400, 'BAD_PASSWORD', 'That password does not match.', { current_password: 'That password does not match.' });
  }

  await users.setPassword(req.user.id, parsed.data.new_password);
  return res.json({ ok: true });
});

router.delete('/', requireAuthApi, async (req, res) => {
  const parsed = deleteAccountSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Enter your password.', zodFields(parsed));

  const me = await users.byUsername(req.user.username);
  if (!await users.checkPassword(me, parsed.data.password)) {
    return apiError(res, 400, 'BAD_PASSWORD', 'That password does not match.', { password: 'That password does not match.' });
  }

  await users.remove(req.user.id);
  req.session.destroy(() => {
    res.clearCookie('scribbl.sid');
    res.json({ ok: true });
  });
});

module.exports = router;
