/**
 * src/services/users.js
 * Accounts: lookup, create, edit, password change, delete.
 * password_hash never leaves this file except for the login check.
 */
const bcrypt = require('bcryptjs');
const db = require('../db');
const config = require('../config');

const PUBLIC_FIELDS = 'id, username, name, email, bio, created_at';

function toPublic(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    bio: row.bio,
    created_at: row.created_at,
  };
}

function byId(id) {
  return db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(Number(id)) || null;
}

function byUsername(username) {
  return db.prepare(`SELECT ${PUBLIC_FIELDS}, password_hash FROM users WHERE username = ? COLLATE NOCASE`)
    .get(String(username)) || null;
}

function emailTaken(email, ignoreId = null) {
  const row = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(String(email));
  return Boolean(row) && row.id !== ignoreId;
}

function usernameTaken(username, ignoreId = null) {
  const row = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(String(username));
  return Boolean(row) && row.id !== ignoreId;
}

function hashPassword(password) {
  return bcrypt.hashSync(password, config.bcryptRounds);
}

function create({ name, username, email, password }) {
  const info = db.prepare(`
    INSERT INTO users (username, name, email, password_hash)
    VALUES (?, ?, ?, ?)`)
    .run(username, name, email, hashPassword(password));
  return toPublic(byId(info.lastInsertRowid));
}

/** Login accepts an email or a username. */
function findForLogin(identifier) {
  return db.prepare(`
    SELECT id, username, name, bio, email, password_hash FROM users
    WHERE email = ? COLLATE NOCASE OR username = ? COLLATE NOCASE`)
    .get(String(identifier), String(identifier)) || null;
}

function checkPassword(user, password) {
  if (!user) return false;
  return bcrypt.compareSync(String(password), user.password_hash);
}

function update(id, { name, bio, username }) {
  const current = byId(id);
  if (!current) return null;
  db.prepare('UPDATE users SET name = ?, bio = ?, username = ? WHERE id = ?')
    .run(name ?? current.name, bio ?? current.bio, username ?? current.username, Number(id));
  return toPublic(byId(id));
}

function setPassword(id, password) {
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .run(hashPassword(password), Number(id));
}

function remove(id) {
  // Foreign keys cascade: the user's posts and comments go too.
  db.prepare('DELETE FROM users WHERE id = ?').run(Number(id));
}

module.exports = {
  toPublic, byId, byUsername, emailTaken, usernameTaken, create,
  findForLogin, checkPassword, hashPassword, update, setPassword, remove,
};
