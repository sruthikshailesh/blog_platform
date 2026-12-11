/**
 * src/services/posts.js
 * All SQL about posts. Every query is parameterized.
 */
const db = require('../db');
const { readingTime } = require('../lib/text');
const { slugify, uniqueSlug } = require('../lib/slug');

const POST_FIELDS = `
  p.id, p.user_id, p.slug, p.title, p.dek, p.category, p.body_md, p.cover_path,
  p.layout, p.paper, p.collage,
  p.status, p.featured, p.published_at, p.created_at, p.updated_at,
  u.name AS author_name, u.username AS author_username, u.bio AS author_bio`;

/** Add the derived fields the views need. */
function decorate(row) {
  if (!row) return null;
  let collage = [];
  try { collage = JSON.parse(row.collage || '[]'); } catch (e) { collage = []; }
  return {
    ...row,
    collage: Array.isArray(collage) ? collage : [],
    read_minutes: readingTime(row.body_md),
    is_published: row.status === 'published',
    author_initial: String(row.author_name || '?').trim().slice(0, 1).toUpperCase(),
  };
}

function slugTaken(slug, ignoreId = null) {
  const row = db.prepare('SELECT id FROM posts WHERE slug = ?').get(slug);
  return Boolean(row) && row.id !== ignoreId;
}

function makeSlug(title, ignoreId = null) {
  return uniqueSlug(slugify(title), slugTaken, ignoreId);
}

/** Published posts, newest first. */
function listPublished({ category = null, limit = 9, offset = 0 } = {}) {
  const where = category ? 'AND p.category = ?' : '';
  const params = category ? [category, limit, offset] : [limit, offset];
  return db.prepare(`
    SELECT ${POST_FIELDS}
    FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.status = 'published' AND p.published_at IS NOT NULL ${where}
    ORDER BY p.published_at DESC, p.id DESC
    LIMIT ? OFFSET ?`)
    .all(...params)
    .map(decorate);
}

function countPublished(category = null) {
  if (category) {
    return db.prepare("SELECT COUNT(*) AS n FROM posts WHERE status = 'published' AND category = ?")
      .get(category).n;
  }
  return db.prepare("SELECT COUNT(*) AS n FROM posts WHERE status = 'published'").get().n;
}

/** Categories in use, with a count each. */
function listCategories() {
  return db.prepare(`
    SELECT category, COUNT(*) AS n FROM posts
    WHERE status = 'published'
    GROUP BY category ORDER BY category ASC`).all();
}

function getBySlug(slug) {
  return decorate(db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.slug = ?`).get(String(slug)));
}

function getById(id) {
  return decorate(db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.id = ?`).get(Number(id)));
}

/** The landing page feature: the newest post marked featured, else the newest post. */
function getFeatured() {
  return decorate(db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.status = 'published' AND p.featured = 1
    ORDER BY p.published_at DESC LIMIT 1`).get())
    || decorate(db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.status = 'published'
    ORDER BY p.published_at DESC LIMIT 1`).get());
}

function moreFromCategory(category, excludeId, limit = 3) {
  return db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.status = 'published' AND p.category = ? AND p.id != ?
    ORDER BY p.published_at DESC LIMIT ?`)
    .all(category, Number(excludeId), limit)
    .map(decorate);
}

/** A user's own posts, newest edit first. Drafts included only for the owner. */
function listByUser(userId, { includeDrafts = false } = {}) {
  const draftFilter = includeDrafts ? '' : "AND p.status = 'published'";
  return db.prepare(`
    SELECT ${POST_FIELDS} FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.user_id = ? ${draftFilter}
    ORDER BY COALESCE(p.published_at, p.updated_at) DESC`)
    .all(Number(userId))
    .map(decorate);
}

function createDraft(userId, values = {}) {
  const title = String(values.title || 'Untitled note').trim() || 'Untitled note';
  const slug = makeSlug(title);
  const info = db.prepare(`
    INSERT INTO posts (user_id, slug, title, dek, category, body_md)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(Number(userId), slug, title, values.dek || '', values.category || 'Essays', values.body_md || '');
  return getById(info.lastInsertRowid);
}

const EDITABLE = ['title', 'dek', 'category', 'body_md', 'cover_path', 'layout', 'paper', 'collage'];

/** Owner-only edit. The slug is fixed once created. */
function update(id, userId, patch) {
  const post = getById(id);
  if (!post || post.user_id !== Number(userId)) return null;

  const next = { ...post };
  for (const key of EDITABLE) {
    if (patch[key] !== undefined) next[key] = patch[key];
  }

  // A draft follows its title. A published note keeps the slug it was born with.
  let slug = post.slug;
  if (post.status === 'draft' && patch.title !== undefined && patch.title.trim()) {
    slug = makeSlug(patch.title, post.id);
  }

  db.prepare(`
    UPDATE posts SET slug = ?, title = ?, dek = ?, category = ?, body_md = ?, cover_path = ?,
      layout = ?, paper = ?, collage = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?`)
    .run(slug, next.title, next.dek, next.category, next.body_md, next.cover_path || null,
      next.layout || 'plain', next.paper || 'lined', JSON.stringify(next.collage || []),
      post.id, Number(userId));
  return getById(post.id);
}

function publish(id, userId) {
  const post = getById(id);
  if (!post || post.user_id !== Number(userId)) return null;
  db.prepare(`
    UPDATE posts SET status = 'published',
      published_at = COALESCE(published_at, datetime('now')),
      updated_at = datetime('now')
    WHERE id = ? AND user_id = ?`).run(post.id, Number(userId));
  return getById(post.id);
}

function unpublish(id, userId) {
  const post = getById(id);
  if (!post || post.user_id !== Number(userId)) return null;
  db.prepare(`
    UPDATE posts SET status = 'draft', published_at = NULL, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?`).run(post.id, Number(userId));
  return getById(post.id);
}

function remove(id, userId) {
  const info = db.prepare('DELETE FROM posts WHERE id = ? AND user_id = ?').run(Number(id), Number(userId));
  return info.changes > 0;
}

function setCover(id, userId, coverPath) {
  const info = db.prepare(`
    UPDATE posts SET cover_path = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?`).run(coverPath, Number(id), Number(userId));
  return info.changes > 0 ? getById(id) : null;
}

module.exports = {
  decorate, listPublished, countPublished, listCategories, getBySlug, getById,
  getFeatured, moreFromCategory, listByUser, createDraft, update, publish,
  unpublish, remove, setCover, makeSlug,
};
