/**
 * src/routes/api-comments.js
 * Delete your own comment. The row is soft-deleted.
 */
const express = require('express');
const comments = require('../services/comments');
const { requireAuthApi } = require('../middleware/auth');
const { apiError } = require('../middleware/errors');

const router = express.Router();

router.delete('/:id', requireAuthApi, async (req, res) => {
  const comment = await comments.get(req.params.id);
  if (!comment || comment.deleted_at) {
    return apiError(res, 404, 'NOT_FOUND', 'That note is already gone.');
  }
  if (comment.user_id !== req.user.id) {
    return apiError(res, 403, 'FORBIDDEN', 'You can only remove your own notes.');
  }
  await comments.softDelete(comment.id);
  return res.json({ ok: true, count: await comments.count(comment.post_id) });
});

module.exports = router;
