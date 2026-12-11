/**
 * routes/api.js
 * JSON endpoints: like, comment, delete a comment, share, upload an image.
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const posts = require('../lib/posts');
const desk = require('../lib/desk');
const { readMinutes, makeExcerpt } = require('../lib/format');
const { requireApiLogin } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Keep the file in memory, then let sharp make the smaller version.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES },
  fileFilter(req, file, done) {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return done(new Error('Use a JPG, PNG or WebP image.'));
    }
    done(null, true);
  },
});

// Find the post, or answer 404 once.
function loadPublishedPost(id, res) {
  const post = posts.getById(id);
  if (!post || !post.published_at) {
    res.status(404).json({ error: 'That note does not exist.' });
    return null;
  }
  return post;
}

// POST /api/posts/:id/like  -> { liked, count }
router.post('/posts/:id/like', requireApiLogin, (req, res) => {
  if (!loadPublishedPost(req.params.id, res)) return;
  return res.json(posts.toggleLike(req.params.id, req.session.userId));
});

// PATCH /api/posts/:id  -> autosave a draft, and add the word change to today.
router.patch('/posts/:id', requireApiLogin, (req, res) => {
  const post = posts.getById(req.params.id);
  if (!post) return res.status(404).json({ error: 'That note does not exist.' });
  if (post.author_id !== req.session.userId) {
    return res.status(403).json({ error: 'You can only edit your own notes.' });
  }

  const body = req.body || {};
  const newBody = typeof body.body === 'string' ? body.body : post.body;
  const newTitle = typeof body.title === 'string' ? body.title.trim() : post.title;
  const newExcerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : post.excerpt;
  const newCategory = typeof body.category === 'string' ? body.category : post.category;

  posts.savePost({
    id: post.id,
    authorId: post.author_id,
    title: newTitle,
    slug: post.slug,
    excerpt: newExcerpt || makeExcerpt(newBody),
    body: newBody,
    category: newCategory,
    coverImageUrl: post.cover_image_url,
    coverAlt: post.cover_alt,
    coverCaption: post.cover_caption,
    readMinutes: readMinutes(newBody),
    publishedAt: post.published_at,
  });

  // Drafts only: add the change in words to today's total.
  if (!post.published_at) {
    const before = desk.wordCount(post.body);
    const after = desk.wordCount(newBody);
    desk.addWords(req.session.userId, after - before);
  }

  return res.json({
    ok: true,
    id: post.id,
    slug: post.slug,
    words: desk.wordCount(newBody),
    saved_at: new Date().toISOString(),
  });
});

// POST /api/posts/:id/share  -> { count, link }
router.post('/posts/:id/share', (req, res) => {
  const post = loadPublishedPost(req.params.id, res);
  if (!post) return;

  const count = posts.addShare(post.id);
  return res.json({ count, link: `${req.protocol}://${req.get('host')}/read/${post.slug}` });
});

// POST /api/posts/:id/comments  { body }
router.post('/posts/:id/comments', requireApiLogin, (req, res) => {
  const post = loadPublishedPost(req.params.id, res);
  if (!post) return;

  const text = String((req.body && req.body.body) || '').trim();
  if (!text) return res.status(400).json({ error: 'Write something first.' });
  if (text.length > 1000) return res.status(400).json({ error: 'Comments can be 1,000 characters or fewer.' });

  const comment = posts.addComment(post.id, req.session.userId, text);
  return res.status(201).json({ comment });
});

// DELETE /api/comments/:id  (the author only)
router.delete('/comments/:id', requireApiLogin, (req, res) => {
  const comment = posts.getComment(req.params.id);
  if (!comment) return res.status(404).json({ error: 'That comment is already gone.' });
  if (comment.author_id !== req.session.userId) {
    return res.status(403).json({ error: 'You can only delete your own comments.' });
  }

  posts.deleteComment(comment.id);
  return res.json({ ok: true });
});

// POST /api/uploads  (form field "image") -> { url }
router.post('/uploads', requireApiLogin, (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Images must be 5MB or smaller.' : err.message;
      return res.status(400).json({ error: message });
    }
    if (!req.file) return res.status(400).json({ error: 'Choose an image first.' });

    try {
      const name = crypto.randomBytes(8).toString('hex') + '.webp';
      // Resize to a max width of 1200px, keeping the shape. Never enlarge.
      await sharp(req.file.buffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(path.join(UPLOAD_DIR, name));

      return res.status(201).json({ url: '/uploads/' + name });
    } catch (sharpError) {
      console.error(sharpError);
      return res.status(400).json({ error: 'That image could not be read.' });
    }
  });
});

module.exports = router;
