/**
 * src/services/users.js
 * Accounts: lookup, create, edit, password change, delete.
 * password_hash never leaves this file except for the login check.
 * Usernames and emails match case-insensitively (LOWER on both sides).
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

async function byId(id) {
  return db.get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [Number(id)]);
}

async function byUsername(username) {
  return db.get(`SELECT ${PUBLIC_FIELDS}, password_hash FROM users WHERE LOWER(username) = LOWER(?)`,
    [String(username)]);
}

async function emailTaken(email, ignoreId = null) {
  const row = await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [String(email)]);
  return Boolean(row) && row.id !== ignoreId;
}

async function usernameTaken(username, ignoreId = null) {
  const row = await db.get('SELECT id FROM users WHERE LOWER(username) = LOWER(?)', [String(username)]);
  return Boolean(row) && row.id !== ignoreId;
}

function hashPassword(password) {
  return bcrypt.hash(password, config.bcryptRounds);
}

async function create({ name, username, email, password }) {
  const id = await db.insert(`
    INSERT INTO users (username, name, email, password_hash, created_at)
    VALUES (?, ?, ?, ?, ?)`,
  [username, name, email, await hashPassword(password), db.now()]);
  return toPublic(await byId(id));
}

/** Login accepts an email or a username. */
async function findForLogin(identifier) {
  return db.get(`
    SELECT id, username, name, bio, email, password_hash FROM users
    WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)`,
  [String(identifier), String(identifier)]);
}

async function checkPassword(user, password) {
  if (!user) return false;
  return bcrypt.compare(String(password), user.password_hash);
}

async function update(id, { name, bio, username }) {
  const current = await byId(id);
  if (!current) return null;
  await db.run('UPDATE users SET name = ?, bio = ?, username = ? WHERE id = ?',
    [name ?? current.name, bio ?? current.bio, username ?? current.username, Number(id)]);
  return toPublic(await byId(id));
}

async function setPassword(id, password) {
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), Number(id)]);
}

async function remove(id) {
  // Foreign keys cascade: the user's posts and comments go too.
  await db.run('DELETE FROM users WHERE id = ?', [Number(id)]);
}

module.exports = {
  toPublic, byId, byUsername, emailTaken, usernameTaken, create,
  findForLogin, checkPassword, hashPassword, update, setPassword, remove,
};
