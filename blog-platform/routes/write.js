/**
 * routes/write.js
 * The editor: create a post, or edit one of your own.
 * "Save draft" keeps the post private; "Publish" makes it visible.
 */
const express = require('express');
const db = require('../db');
const posts = require('../lib/posts');
const { requireLogin } = require('../middleware/auth');
const { POST_CATEGORIES } = require('../lib/constants');
const { readMinutes, makeExcerpt, slugify } = require('../lib/format');

const router = express.Router();

function emptyPost() {
  return { id: null, title: '', excerpt: '', body: '', category: 'Essays', cover_image_url: '', cover_alt: '', cover_caption: '', template: 'normal' };
}

/** Read the form fields, then check the rules for drafts and publishing. */
function readForm(req) {
  const values = {
    title: String(req.body.title || '').trim(),
    excerpt: String(req.body.excerpt || '').trim(),
    body: String(req.body.body || '').trim(),
    category: POST_CATEGORIES.includes(req.body.category) ? req.body.category : 'Essays',
    coverImageUrl: String(req.body.cover_image_url || '').trim() || null,
    coverAlt: String(req.body.cover_alt || '').trim() || null,
    coverCaption: String(req.body.cover_caption || '').trim() || null,
    template: 'normal', // phase 2 will read this from the form
    publish: req.body.action === 'publish',
    authorId: req.session.userId,
  };

  if (values.title.length < 5 || values.title.length > 120) {
    return { values, error: values.title ? 'Titles need 5 to 120 characters.' : 'Add a title before you publish.' };
  }
  if (values.coverImageUrl && !values.coverAlt) {
    return { values, error: 'Describe the cover photo in a few words. Screen readers read it aloud.' };
  }
  if (values.publish && values.body.length < 300) {
    return { values, error: 'Write at least 300 characters before you publish.' };
  }
  return { values, error: null };
}

function save(values, existingId) {
  const id = existingId || null;
  const slug = posts.uniqueSlug(slugify(values.title), id);
  return posts.savePost({
    id,
    authorId: values.authorId,
    title: values.title,
    slug,
    excerpt: values.excerpt || makeExcerpt(values.body),
    body: values.body,
    category: values.category,
    coverImageUrl: values.coverImageUrl,
    coverAlt: values.coverAlt,
    coverCaption: values.coverCaption,
    readMinutes: readMinutes(values.body),
    publishedAt: values.publish ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
  });
}

// GET /write
router.get('/write', requireLogin, (req, res) => {
  res.render('editor', {
    post: emptyPost(),
    categories: POST_CATEGORIES,
    error: null,
    saved: false,
    isNew: true,
  });
});

// GET /write/:id/edit
router.get('/write/:id/edit', requireLogin, (req, res) => {
  const post = posts.getById(req.params.id);
  if (!post) return res.status(404).render('error', { status: 404, message: 'That note does not exist.' });
  if (post.author_id !== req.session.userId) {
    return res.status(403).render('error', { status: 403, message: 'You can only edit your own notes.' });
  }

  res.render('editor', {
    post,
    categories: POST_CATEGORIES,
    error: null,
    saved: req.query.saved === '1',
    isNew: false,
  });
});

// POST /write  (new post)
router.post('/write', requireLogin, (req, res) => {
  const { values, error } = readForm(req);

  if (error) {
    return res.status(400).render('editor', {
      post: { ...emptyPost(), ...values, cover_image_url: values.coverImageUrl },
      categories: POST_CATEGORIES,
      error,
      saved: false,
      isNew: true,
    });
  }

  const id = save(values);
  if (!values.publish) return res.redirect(`/write/${id}/edit?saved=1`);

  const saved = posts.getById(id);
  return res.redirect(`/read/${saved.slug}`);
});

// POST /write/:id/edit
router.post('/write/:id/edit', requireLogin, (req, res) => {
  const existing = posts.getById(req.params.id);
  if (!existing) return res.status(404).render('error', { status: 404, message: 'That note does not exist.' });
  if (existing.author_id !== req.session.userId) {
    return res.status(403).render('error', { status: 403, message: 'You can only edit your own notes.' });
  }

  const { values, error } = readForm(req);

  if (error) {
    return res.status(400).render('editor', {
      post: { ...existing, ...values, cover_image_url: values.coverImageUrl },
      categories: POST_CATEGORIES,
      error,
      saved: false,
      isNew: false,
    });
  }

  const id = save(values, existing.id);
  if (!values.publish) return res.redirect(`/write/${id}/edit?saved=1`);

  const saved = posts.getById(id);
  return res.redirect(`/read/${saved.slug}`);
});

module.exports = router;
