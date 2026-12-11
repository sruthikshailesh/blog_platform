/**
 * src/routes/api-posts.js
 * JSON API for posts: list, read, create, autosave, publish, cover, delete.
 */
const express = require('express');
const multer = require('multer');
const posts = require('../services/posts');
const comments = require('../services/comments');
const { requireAuthApi } = require('../middleware/auth');
const { postPatchSchema, publishSchema } = require('../lib/validate');
const { apiError, zodFields } = require('../middleware/errors');
const { saveImage, removeImage, UploadError } = require('../lib/uploads');
const config = require('../config');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
});

function ownedPost(req, res) {
  const post = posts.getById(req.params.id);
  if (!post) {
    apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
    return null;
  }
  if (post.user_id !== req.user.id) {
    apiError(res, 403, 'FORBIDDEN', 'This note belongs to someone else.');
    return null;
  }
  return post;
}

/* ---- public reads ------------------------------------------------ */

router.get('/', (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 9));
  const category = req.query.category && req.query.category !== 'All' ? String(req.query.category) : null;

  const items = posts.listPublished({ category, limit, offset: (page - 1) * limit });
  res.json({
    posts: items,
    page,
    limit,
    total: posts.countPublished(category),
    categories: posts.listCategories(),
  });
});

router.get('/:slug', (req, res) => {
  const post = posts.getBySlug(req.params.slug);
  if (!post) return apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
  if (post.status !== 'published' && req.session.userId !== post.user_id) {
    return apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
  }
  return res.json({ post });
});

/* ---- preview (Markdown rendered the same way as the article) ------ */

router.post('/preview', requireAuthApi, (req, res) => {
  const { renderMarkdown } = require('../services/markdown');
  const body = String((req.body && req.body.body_md) || '').slice(0, 120000);
  return res.json({ html: renderMarkdown(body) });
});

/* ---- owner writes ------------------------------------------------ */

router.post('/', requireAuthApi, (req, res) => {
  const post = posts.createDraft(req.user.id, {});
  res.status(201).json({ post });
});

router.patch('/:id', requireAuthApi, (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;

  const parsed = postPatchSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Check the fields.', zodFields(parsed));

  const updated = posts.update(owned.id, req.user.id, parsed.data);
  return res.json({ post: updated, saved_at: new Date().toISOString() });
});

router.post('/:id/publish', requireAuthApi, (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;

  const parsed = publishSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Check the fields.', zodFields(parsed));

  if (parsed.data.title !== undefined) {
    posts.update(owned.id, req.user.id, { title: parsed.data.title });
  }
  const check = posts.getById(owned.id);
  const fields = {};
  if (!check.title || check.title.trim().length < 3) fields.title = 'Give the note a title first.';
  if (!check.body_md || check.body_md.trim().length < 200) fields.body_md = 'Write at least 200 characters before you publish.';
  if (Object.keys(fields).length) {
    return apiError(res, 400, 'NOT_READY', 'This note is not ready to publish.', fields);
  }

  const post = posts.publish(owned.id, req.user.id);
  return res.json({ post });
});

router.post('/:id/unpublish', requireAuthApi, (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;
  return res.json({ post: posts.unpublish(owned.id, req.user.id) });
});

router.delete('/:id', requireAuthApi, (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;
  if (owned.cover_path) removeImage(owned.cover_path);
  posts.remove(owned.id, req.user.id);
  return res.json({ ok: true });
});

router.post('/:id/cover', requireAuthApi, upload.single('cover'), (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;

  try {
    const coverPath = saveImage(req.file && req.file.buffer);
    if (owned.cover_path) removeImage(owned.cover_path);
    return res.json({ post: posts.setCover(owned.id, req.user.id, coverPath), cover_path: coverPath });
  } catch (error) {
    if (error instanceof UploadError) return apiError(res, 400, error.code, error.message, { cover: error.message });
    if (error.code === 'LIMIT_FILE_SIZE') return apiError(res, 400, 'BAD_UPLOAD', 'The image must be 2MB or smaller.');
    return apiError(res, 500, 'SERVER_ERROR', 'Could not save that image.');
  }
});

/** A photo for the scrapbook page. Returns its path; the page layout saves it. */
router.post('/:id/images', requireAuthApi, upload.single('image'), (req, res) => {
  const owned = ownedPost(req, res);
  if (!owned) return undefined;
  try {
    return res.status(201).json({ path: saveImage(req.file && req.file.buffer) });
  } catch (error) {
    if (error instanceof UploadError) return apiError(res, 400, error.code, error.message, { image: error.message });
    return apiError(res, 500, 'SERVER_ERROR', 'Could not save that image.');
  }
});

/* ---- comments ---------------------------------------------------- */

router.get('/:id/comments', (req, res) => {
  const post = posts.getById(req.params.id);
  if (!post) return apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
  if (post.status !== 'published' && req.session.userId !== post.user_id) {
    return apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
  }
  return res.json({
    comments: comments.listForPost(post.id, req.session.userId || null),
    count: comments.count(post.id),
  });
});

router.post('/:id/comments', requireAuthApi, (req, res) => {
  const post = posts.getById(req.params.id);
  if (!post || post.status !== 'published') {
    return apiError(res, 404, 'NOT_FOUND', 'That note does not exist.');
  }

  const { commentSchema } = require('../lib/validate');
  const parsed = commentSchema.safeParse(req.body || {});
  if (!parsed.success) return apiError(res, 400, 'VALIDATION', 'Check the note.', zodFields(parsed));

  let parentId = null;
  if (parsed.data.parent_id) {
    const parent = comments.get(parsed.data.parent_id);
    if (!parent || parent.post_id !== post.id || parent.deleted_at) {
      return apiError(res, 400, 'BAD_PARENT', 'That reply target is gone.');
    }
    parentId = parent.parent_id || parent.id; // replies stay one level deep
  }

  const created = comments.create(post.id, req.user.id, parsed.data.body, parentId);
  return res.status(201).json({ comment: created, count: comments.count(post.id) });
});

module.exports = router;
