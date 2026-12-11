/**
 * lib/posts.js
 * Every SQL query about posts, likes, comments and shares lives here,
 * so the route files stay short and easy to follow.
 */
const db = require('../db');

// The fields a feed card needs, with the counts added by sub-queries.
const CARD_FIELDS = `
  p.id, p.title, p.slug, p.excerpt, p.category, p.template,
  p.cover_image_url, p.read_minutes, p.published_at, p.created_at,
  u.name AS author_name, u.avatar_url AS author_avatar,
  (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id)    AS like_count,
  (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
  (SELECT COUNT(*) FROM shares s WHERE s.post_id = p.id)   AS share_count`;

/** Published posts, newest first, for the feed and the landing page. */
function listPublished({ category = 'All', limit = 10, offset = 0 } = {}) {
  const filter = category && category !== 'All' ? 'AND p.category = ?' : '';
  const params = category && category !== 'All' ? [category, limit, offset] : [limit, offset];

  return db
    .prepare(`
      SELECT ${CARD_FIELDS}
      FROM posts p JOIN users u ON u.id = p.author_id
      WHERE p.published_at IS NOT NULL ${filter}
      ORDER BY p.published_at DESC, p.id DESC
      LIMIT ? OFFSET ?`)
    .all(...params);
}

function countPublished(category = 'All') {
  const filter = category && category !== 'All' ? 'WHERE category = ?' : 'WHERE published_at IS NOT NULL';
  const params = category && category !== 'All' ? [category] : [];
  return db.prepare(`SELECT COUNT(*) AS n FROM posts ${filter}`).get(...params).n;
}

/** The ids of the posts this user liked. Used to fill the heart. */
function likedPostIds(userId, posts) {
  if (!userId || !posts.length) return new Set();
  const ids = posts.map((post) => post.id);
  const rows = db
    .prepare(`SELECT post_id FROM likes WHERE user_id = ? AND post_id IN (${ids.map(() => '?').join(',')})`)
    .all(userId, ...ids);
  return new Set(rows.map((row) => row.post_id));
}

/** One published post with its author, by slug. */
function getPublishedBySlug(slug) {
  return db
    .prepare(`
      SELECT ${CARD_FIELDS}, p.body, p.cover_alt, p.cover_caption, u.bio AS author_bio
      FROM posts p JOIN users u ON u.id = p.author_id
      WHERE p.slug = ? AND p.published_at IS NOT NULL`)
    .get(String(slug));
}

function getById(id) {
  return db
    .prepare(`
      SELECT ${CARD_FIELDS}, p.body, p.cover_alt, p.cover_caption, p.author_id, u.bio AS author_bio
      FROM posts p JOIN users u ON u.id = p.author_id
      WHERE p.id = ?`)
    .get(Number(id));
}

/** Comments oldest first, with the author name and avatar. */
function listComments(postId) {
  return db
    .prepare(`
      SELECT c.id, c.body, c.created_at, c.author_id,
             u.name AS author_name, u.avatar_url AS author_avatar
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC, c.id ASC`)
    .all(Number(postId));
}

function addComment(postId, authorId, body) {
  const info = db
    .prepare('INSERT INTO comments (post_id, author_id, body) VALUES (?, ?, ?)')
    .run(Number(postId), authorId, body);
  return db
    .prepare(`
      SELECT c.id, c.body, c.created_at, c.author_id,
             u.name AS author_name, u.avatar_url AS author_avatar
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.id = ?`)
    .get(info.lastInsertRowid);
}

function getComment(id) {
  return db.prepare('SELECT id, post_id, author_id FROM comments WHERE id = ?').get(Number(id));
}

function deleteComment(id) {
  db.prepare('DELETE FROM comments WHERE id = ?').run(Number(id));
}

function likeCount(postId) {
  return db.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?').get(Number(postId)).n;
}

/** Add or remove one like. Returns the new state and the new count. */
function toggleLike(postId, userId) {
  const post = Number(postId);
  const existing = db.prepare('SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?').get(userId, post);

  if (existing) {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(userId, post);
    return { liked: false, count: likeCount(post) };
  }

  db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)').run(userId, post);
  return { liked: true, count: likeCount(post) };
}

/** Shares are counted only, never tied to a person. */
function addShare(postId) {
  db.prepare('INSERT INTO shares (post_id) VALUES (?)').run(Number(postId));
  return db.prepare('SELECT COUNT(*) AS n FROM shares WHERE post_id = ?').get(Number(postId)).n;
}

/** Posts by one author. Drafts stay private, so only published go out. */
function listByAuthor(authorId, { includeDrafts = false } = {}) {
  const where = includeDrafts ? 'p.author_id = ?' : 'p.author_id = ? AND p.published_at IS NOT NULL';
  return db
    .prepare(`
      SELECT ${CARD_FIELDS}
      FROM posts p JOIN users u ON u.id = p.author_id
      WHERE ${where}
      ORDER BY COALESCE(p.published_at, p.created_at) DESC`)
    .all(authorId);
}

/** Insert or update a post. Returns the post id. */
function savePost(values) {
  if (values.id) {
    db.prepare(`
      UPDATE posts SET title = ?, slug = ?, excerpt = ?, body = ?, category = ?,
        cover_image_url = ?, cover_alt = ?, cover_caption = ?, read_minutes = ?,
        published_at = COALESCE(?, published_at), updated_at = datetime('now')
      WHERE id = ? AND author_id = ?`)
      .run(values.title, values.slug, values.excerpt, values.body, values.category,
        values.coverImageUrl, values.coverAlt, values.coverCaption, values.readMinutes,
        values.publishedAt, values.id, values.authorId);
    return values.id;
  }

  const info = db.prepare(`
    INSERT INTO posts (author_id, title, slug, excerpt, body, template, category,
      cover_image_url, cover_alt, cover_caption, read_minutes, published_at)
    VALUES (?, ?, ?, ?, ?, 'normal', ?, ?, ?, ?, ?, ?)`)
    .run(values.authorId, values.title, values.slug, values.excerpt, values.body,
      values.category, values.coverImageUrl, values.coverAlt, values.coverCaption,
      values.readMinutes, values.publishedAt);
  return info.lastInsertRowid;
}

/** Make the slug unique by adding -2, -3, and so on. */
function uniqueSlug(base, ignoreId = null) {
  let slug = base;
  let n = 1;
  while (true) {
    const row = db.prepare('SELECT id FROM posts WHERE slug = ?').get(slug);
    if (!row || row.id === ignoreId) return slug;
    n += 1;
    slug = `${base}-${n}`;
  }
}

module.exports = {
  listPublished, countPublished, likedPostIds, getPublishedBySlug, getById,
  listComments, addComment, getComment, deleteComment, toggleLike, likeCount,
  addShare, listByAuthor, savePost, uniqueSlug,
};
