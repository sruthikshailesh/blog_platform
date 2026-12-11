/**
 * routes/auth.js
 * Sign-in and sign-up pages, and the JSON routes the forms call.
 * Passwords are hashed with bcryptjs. A successful login stores the
 * user id in the session cookie.
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, bio: row.bio, avatar_url: row.avatar_url };
}

/* ---------- Pages ---------- */

router.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/read');
  res.render('auth', { mode: 'signin', next: req.query.next || '/read', error: null });
});

router.get('/signup', (req, res) => {
  if (req.session.userId) return res.redirect('/read');
  res.render('auth', { mode: 'signup', next: req.query.next || '/read', error: null });
});

/* ---------- API ---------- */

// POST /api/auth/register  { name, email, password }
router.post('/api/auth/register', (req, res) => {
  const name = String((req.body && req.body.name) || '').trim();
  const email = String((req.body && req.body.email) || '').trim().toLowerCase();
  const password = String((req.body && req.body.password) || '');

  if (name.length < 2) return res.status(400).json({ error: 'Add your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < MIN_PASSWORD) {
    return res.status(400).json({ error: `Use at least ${MIN_PASSWORD} characters for your password.` });
  }

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'That email is already registered. Try logging in.' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hash);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);

  // Log the new account in at once.
  req.session.userId = user.id;
  return res.status(201).json({ ok: true, user: publicUser(user), redirect: '/read' });
});

// POST /api/auth/login  { email, password }
router.post('/api/auth/login', (req, res) => {
  const email = String((req.body && req.body.email) || '').trim().toLowerCase();
  const password = String((req.body && req.body.password) || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  // One message for both cases, so nobody can test which emails exist.
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }

  req.session.userId = user.id;
  const next = typeof req.body.next === 'string' && req.body.next.startsWith('/') ? req.body.next : '/read';
  return res.json({ ok: true, user: publicUser(user), redirect: next });
});

// POST /api/auth/logout
router.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('scribbl.sid');
    if (req.accepts('json')) return res.json({ ok: true });
    return res.redirect('/');
  });
});

module.exports = router;
