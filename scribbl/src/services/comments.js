/**
 * src/services/comments.js
 * Comments are one level deep: a reply points at a top-level comment.
 * Delete is soft: the row stays, the body is cleared for visitors.
 */
const db = require('../db');

function rowsFor(postId) {
  return db.prepare(`
    SELECT c.id, c.post_id, c.user_id, c.parent_id, c.body, c.created_at, c.deleted_at,
           u.name AS author_name, u.username AS author_username
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ?`).all(Number(postId));
}

/** Newest first inside each thread. Deleted rows are dropped with their replies. */
function listForPost(postId, viewerId = null) {
  const rows = rowsFor(postId);
  const alive = rows.filter((row) => !row.deleted_at);

  const shape = (row) => ({
    id: row.id,
    parent_id: row.parent_id,
    body: row.body,
    created_at: row.created_at,
    author_name: row.author_name,
    author_username: row.author_username,
    can_delete: viewerId === row.user_id,
    replies: [],
  });

  const top = alive
    .filter((row) => !row.parent_id)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map(shape);

  const byId = new Map(top.map((comment) => [comment.id, comment]));
  for (const row of alive.filter((r) => r.parent_id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))) {
    const parent = byId.get(row.parent_id);
    if (parent) parent.replies.push(shape(row));
  }
  return top;
}

function count(postId) {
  return db.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id = ? AND deleted_at IS NULL')
    .get(Number(postId)).n;
}

function get(id) {
  return db.prepare('SELECT id, post_id, user_id, parent_id, deleted_at FROM comments WHERE id = ?')
    .get(Number(id));
}

function create(postId, userId, body, parentId = null) {
  const info = db.prepare(`
    INSERT INTO comments (post_id, user_id, parent_id, body) VALUES (?, ?, ?, ?)`)
    .run(Number(postId), Number(userId), parentId ? Number(parentId) : null, body);
  return db.prepare(`
    SELECT c.id, c.post_id, c.parent_id, c.body, c.created_at, u.name AS author_name
    FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`).get(info.lastInsertRowid);
}

function softDelete(id) {
  db.prepare("UPDATE comments SET deleted_at = datetime('now') WHERE id = ?").run(Number(id));
}

module.exports = { listForPost, count, get, create, softDelete };
