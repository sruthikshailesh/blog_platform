/**
 * src/routes/pages.js
 * Every HTML page. Views get their data here, never from SQL in the template.
 */
const express = require('express');
const posts = require('../services/posts');
const users = require('../services/users');
const comments = require('../services/comments');
const { requireAuth } = require('../middleware/auth');
const { renderMarkdown } = require('../services/markdown');
const { excerpt } = require('../lib/text');
const { CATEGORIES } = require('../lib/validate');

const router = express.Router();
const PAGE_SIZE = 9;

function landingCards(post) {
  return { ...post, excerpt: excerpt(post.dek, post.body_md, 120) };
}

/* ---- landing ------------------------------------------------------ */
router.get('/', async (req, res) => {
  const latest = (await posts.listPublished({ limit: 6 })).map(landingCards);
  const featured = await posts.getFeatured();
  const categories = await posts.listCategories();
  const chips = latest.slice(0, 3).map((post) => ({
    category: post.category,
    read: post.read_minutes,
    className: ['c1', 'c2', 'c3'][latest.indexOf(post)],
  }));

  res.render('index', {
    title: 'scribbl: write slowly, read with care',
    latest,
    featured: featured ? { ...featured, excerpt: excerpt(featured.dek, featured.body_md, 220) } : null,
    categories,
    chips,
    ticker: categories.length ? categories.map((row) => row.category) : CATEGORIES.slice(0, 5),
  });
});

/* ---- feed --------------------------------------------------------- */
router.get('/read', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const category = typeof req.query.category === 'string' && req.query.category !== 'All'
    ? req.query.category : null;

  const items = await posts.listPublished({ category, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE });
  const hasMore = items.length > PAGE_SIZE;
  const visible = items.slice(0, PAGE_SIZE).map(landingCards);

  res.render('read', {
    title: category ? `${category} notes · scribbl` : 'Read · scribbl',
    posts: visible,
    categories: await posts.listCategories(),
    activeCategory: category,
    page,
    hasMore,
    total: await posts.countPublished(category),
  });
});

/* ---- article ------------------------------------------------------ */
router.get('/p/:slug', async (req, res) => {
  const post = await posts.getBySlug(req.params.slug);
  const isOwner = Boolean(post && req.user && req.user.id === post.user_id);

  if (!post || (post.status !== 'published' && !isOwner)) {
    return res.status(404).render('error', { status: 404, message: 'This note does not exist, or it is still a draft.' });
  }

  return res.render('article', {
    title: `${post.title} · scribbl`,
    description: excerpt(post.dek, post.body_md, 160),
    post,
    html: renderMarkdown(post.body_md),
    isOwner,
    threads: await comments.listForPost(post.id, req.user ? req.user.id : null),
    commentCount: await comments.count(post.id),
    more: await posts.moreFromCategory(post.category, post.id, 3),
  });
});

/* ---- auth pages --------------------------------------------------- */
router.get('/join', async (req, res) => {
  if (req.user) return res.redirect('/write');
  return res.render('join', { title: 'Join scribbl', next: '/write' });
});

router.get('/signin', async (req, res) => {
  if (req.user) return res.redirect('/read');
  const next = typeof req.query.next === 'string' && req.query.next.startsWith('/') ? req.query.next : '/read';
  return res.render('signin', { title: 'Sign in · scribbl', next });
});

/* ---- writing ------------------------------------------------------ */
router.get('/write', requireAuth, async (req, res) => {
  let post = null;
  if (req.query.id) {
    post = await posts.getById(req.query.id);
    if (!post || post.user_id !== req.user.id) {
      return res.status(404).render('error', { status: 404, message: 'That draft does not exist.' });
    }
  }
  return res.render('write', {
    title: post ? `Edit · ${post.title || 'Untitled'}` : 'Write · scribbl',
    post,
    categories: CATEGORIES,
  });
});

router.get('/drafts', requireAuth, async (req, res) => {
  const own = await posts.listByUser(req.user.id, { includeDrafts: true });
  res.render('drafts', {
    title: 'Your notes · scribbl',
    drafts: own.filter((post) => post.status === 'draft'),
    published: own.filter((post) => post.status === 'published'),
  });
});

/* ---- people ------------------------------------------------------- */
router.get('/u/:username', async (req, res) => {
  const user = await users.byUsername(req.params.username);
  if (!user) return res.status(404).render('error', { status: 404, message: 'No writer by that name.' });

  return res.render('profile', {
    title: `${user.name} · scribbl`,
    person: user,
    isMe: Boolean(req.user && req.user.id === user.id),
    posts: (await posts.listByUser(user.id)).map(landingCards),
  });
});

router.get('/settings', requireAuth, async (req, res) => {
  res.render('settings', { title: 'Settings · scribbl' });
});

module.exports = router;
