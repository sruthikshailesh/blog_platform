/**
 * routes/desk.js
 * GET /api/desk and POST /api/reading-progress.
 * Both need a signed-in reader.
 */
const express = require('express');
const db = require('../db');
const desk = require('../lib/desk');
const { requireApiLogin } = require('../middleware/auth');

const router = express.Router();

// GET /api/desk -> { reading, draft, week, following }
router.get('/desk', requireApiLogin, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(desk.getDesk(req.session.userId));
});

// POST /api/reading-progress  { postId, progress }
router.post('/reading-progress', requireApiLogin, (req, res) => {
  const postId = Number(req.body && req.body.postId);
  const progress = Number(req.body && req.body.progress);

  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Send a post id.' });
  }
  if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
    return res.status(400).json({ error: 'Progress must be between 0 and 1.' });
  }

  const post = db.prepare('SELECT id, published_at FROM posts WHERE id = ?').get(postId);
  if (!post || !post.published_at) {
    return res.status(404).json({ error: 'That note is not published.' });
  }

  desk.saveProgress(req.session.userId, post.id, progress);
  return res.json({ ok: true, progress });
});

module.exports = router;
