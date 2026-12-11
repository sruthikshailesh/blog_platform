/**
 * routes/pages.js
 * The public pages: landing, reading feed, one article, one author.
 */
const express = require('express');
const posts = require('../lib/posts');
const { renderMarkdown } = require('../lib/markdown');
const { CATEGORIES } = require('../lib/constants');

const router = express.Router();
const PAGE_SIZE = 10;

/* ---------- Landing ---------- */
router.get('/', (req, res) => {
  const latest = posts.listPublished({ limit: 3 });
  const liked = posts.likedPostIds(req.session.userId, latest);

  res.render('landing', {
    latest,
    liked,
    postCount: posts.countPublished(),
  });
});

/* ---------- Reading feed ---------- */
router.get('/read', (req, res) => {
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : 'All';
  const page = Math.max(1, Number(req.query.page) || 1);

  const list = posts.listPublished({
    category,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const total = posts.countPublished(category);
  const liked = posts.likedPostIds(req.session.userId, list);
  const hasMore = page * PAGE_SIZE < total;

  const data = { posts: list, liked, category, page, hasMore, total, categories: CATEGORIES };

  // "Load more" asks for the cards only, not the whole page.
  if (req.get('X-Feed-Partial') === '1') {
    return res.render('partials/feed-cards', data);
  }
  return res.render('feed', data);
});

/* ---------- One article ---------- */
router.get('/read/:slug', (req, res) => {
  const post = posts.getPublishedBySlug(req.params.slug);
  if (!post) return res.status(404).render('error', { status: 404, message: 'That note does not exist.' });

  const liked = posts.likedPostIds(req.session.userId, [post]).has(post.id);
  const comments = posts.listComments(post.id);

  // Where this reader stopped last time (used by the #resume link).
  const saved = req.session.userId
    ? require('../db').prepare('SELECT progress FROM reading_progress WHERE user_id = ? AND post_id = ?')
      .get(req.session.userId, post.id)
    : null;

  res.render('article', {
    post,
    liked,
    comments,
    resumeProgress: saved ? saved.progress : 0,
    bodyHtml: renderMarkdown(post.body),
    shareUrl: `${req.protocol}://${req.get('host')}/read/${post.slug}`,
  });
});

/* ---------- Author profile ---------- */
router.get('/u/:name', (req, res) => {
  const user = require('../db').prepare('SELECT id, name, bio, avatar_url, created_at FROM users WHERE name = ?').get(req.params.name);
  if (!user) return res.status(404).render('error', { status: 404, message: 'That writer is not here.' });

  const list = posts.listByAuthor(user.id);
  const liked = posts.likedPostIds(req.session.userId, list);

  res.render('profile', { profile: user, posts: list, liked });
});

module.exports = router;
