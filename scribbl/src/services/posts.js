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

async function slugTaken(slug, ignoreId = null) {
  const row = await db.get('SELECT id FROM posts WHERE slug = ?', [slug]);
  return Boolean(row) && row.id !== ignoreId;
}

function makeSlug(title, ignoreId = null) {
  return uniqueSlug(slugify(title), slugTaken, ignoreId);
}

const FROM = 'FROM posts p JOIN users u ON u.id = p.user_id';

/** Published posts, newest first. */
async function listPublished({ category = null, limit = 9, offset = 0 } = {}) {
  const where = category ? 'AND p.category = ?' : '';
  const params = category ? [category, limit, offset] : [limit, offset];
  const rows = await db.all(`
    SELECT ${POST_FIELDS} ${FROM}
    WHERE p.status = 'published' AND p.published_at IS NOT NULL ${where}
    ORDER BY p.published_at DESC, p.id DESC
    LIMIT ? OFFSET ?`, params);
  return rows.map(decorate);
}

async function countPublished(category = null) {
  const row = category
    ? await db.get("SELECT COUNT(*) AS n FROM posts WHERE status = 'published' AND category = ?", [category])
    : await db.get("SELECT COUNT(*) AS n FROM posts WHERE status = 'published'");
  return row.n;
}

/** Categories in use, with a count each. */
function listCategories() {
  return db.all(`
    SELECT category, COUNT(*) AS n FROM posts
    WHERE status = 'published'
    GROUP BY category ORDER BY category ASC`);
}

async function getBySlug(slug) {
  return decorate(await db.get(`SELECT ${POST_FIELDS} ${FROM} WHERE p.slug = ?`, [String(slug)]));
}

async function getById(id) {
  const n = Number(id);
  if (!Number.isInteger(n)) return null; // Postgres rejects "abc" for an integer column
  return decorate(await db.get(`SELECT ${POST_FIELDS} ${FROM} WHERE p.id = ?`, [n]));
}

/** The landing page feature: the newest post marked featured, else the newest post. */
async function getFeatured() {
  const featured = await db.get(`
    SELECT ${POST_FIELDS} ${FROM}
    WHERE p.status = 'published' AND p.featured = 1
    ORDER BY p.published_at DESC LIMIT 1`);
  if (featured) return decorate(featured);
  return decorate(await db.get(`
    SELECT ${POST_FIELDS} ${FROM}
    WHERE p.status = 'published'
    ORDER BY p.published_at DESC LIMIT 1`));
}

async function moreFromCategory(category, excludeId, limit = 3) {
  const rows = await db.all(`
    SELECT ${POST_FIELDS} ${FROM}
    WHERE p.status = 'published' AND p.category = ? AND p.id != ?
    ORDER BY p.published_at DESC LIMIT ?`, [category, Number(excludeId), limit]);
  return rows.map(decorate);
}

/** A user's own posts, newest edit first. Drafts included only for the owner. */
async function listByUser(userId, { includeDrafts = false } = {}) {
  const draftFilter = includeDrafts ? '' : "AND p.status = 'published'";
  const rows = await db.all(`
    SELECT ${POST_FIELDS} ${FROM}
    WHERE p.user_id = ? ${draftFilter}
    ORDER BY COALESCE(p.published_at, p.updated_at) DESC`, [Number(userId)]);
  return rows.map(decorate);
}

async function createDraft(userId, values = {}) {
  const title = String(values.title || 'Untitled note').trim() || 'Untitled note';
  const slug = await makeSlug(title);
  const stamp = db.now();
  const id = await db.insert(`
    INSERT INTO posts (user_id, slug, title, dek, category, body_md, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  [Number(userId), slug, title, values.dek || '', values.category || 'Essays', values.body_md || '', stamp, stamp]);
  return getById(id);
}

const EDITABLE = ['title', 'dek', 'category', 'body_md', 'cover_path', 'layout', 'paper', 'collage'];

/** Owner-only edit. The slug is fixed once created. */
async function update(id, userId, patch) {
  const post = await getById(id);
  if (!post || post.user_id !== Number(userId)) return null;

  const next = { ...post };
  for (const key of EDITABLE) {
    if (patch[key] !== undefined) next[key] = patch[key];
  }

  // A draft follows its title. A published note keeps the slug it was born with.
  let slug = post.slug;
  if (post.status === 'draft' && patch.title !== undefined && patch.title.trim()) {
    slug = await makeSlug(patch.title, post.id);
  }

  await db.run(`
    UPDATE posts SET slug = ?, title = ?, dek = ?, category = ?, body_md = ?, cover_path = ?,
      layout = ?, paper = ?, collage = ?, updated_at = ?
    WHERE id = ? AND user_id = ?`,
  [slug, next.title, next.dek, next.category, next.body_md, next.cover_path || null,
    next.layout || 'plain', next.paper || 'lined', JSON.stringify(next.collage || []),
    db.now(), post.id, Number(userId)]);
  return getById(post.id);
}

async function publish(id, userId) {
  const post = await getById(id);
  if (!post || post.user_id !== Number(userId)) return null;
  const stamp = db.now();
  await db.run(`
    UPDATE posts SET status = 'published',
      published_at = COALESCE(published_at, ?),
      updated_at = ?
    WHERE id = ? AND user_id = ?`, [stamp, stamp, post.id, Number(userId)]);
  return getById(post.id);
}

async function unpublish(id, userId) {
  const post = await getById(id);
  if (!post || post.user_id !== Number(userId)) return null;
  await db.run(`
    UPDATE posts SET status = 'draft', published_at = NULL, updated_at = ?
    WHERE id = ? AND user_id = ?`, [db.now(), post.id, Number(userId)]);
  return getById(post.id);
}

async function remove(id, userId) {
  const info = await db.run('DELETE FROM posts WHERE id = ? AND user_id = ?', [Number(id), Number(userId)]);
  return info.changes > 0;
}

async function setCover(id, userId, coverPath) {
  const info = await db.run(`
    UPDATE posts SET cover_path = ?, updated_at = ?
    WHERE id = ? AND user_id = ?`, [coverPath, db.now(), Number(id), Number(userId)]);
  return info.changes > 0 ? getById(id) : null;
}

module.exports = {
  decorate, listPublished, countPublished, listCategories, getBySlug, getById,
  getFeatured, moreFromCategory, listByUser, createDraft, update, publish,
  unpublish, remove, setCover, makeSlug,
};
