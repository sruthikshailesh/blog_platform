/**
 * src/lib/session-store.js
 * A small express-session store backed by the sessions table
 * (SQLite locally, Postgres on Vercel). Sessions survive restarts
 * and work across serverless instances.
 */
const session = require('express-session');
const db = require('../db');

class DbStore extends session.Store {
  constructor(options = {}) {
    super();
    this.ttl = options.ttl || 1000 * 60 * 60 * 24 * 7;
  }

  get(sid, callback) {
    db.get('SELECT sess FROM sessions WHERE sid = ? AND expires > ?', [sid, Date.now()])
      .then((row) => callback(null, row ? JSON.parse(row.sess) : null), callback);
  }

  set(sid, sess, callback) {
    db.run(`
      INSERT INTO sessions (sid, sess, expires) VALUES (?, ?, ?)
      ON CONFLICT (sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires`,
    [sid, JSON.stringify(sess), Date.now() + this.ttl])
      .then(() => {
        // No timers on serverless: sweep old sessions now and then instead.
        if (Math.random() < 0.02) this.clearExpired().catch(() => {});
        callback(null);
      }, callback);
  }

  destroy(sid, callback) {
    db.run('DELETE FROM sessions WHERE sid = ?', [sid]).then(() => callback(null), callback);
  }

  touch(sid, sess, callback) {
    db.run('UPDATE sessions SET expires = ? WHERE sid = ?', [Date.now() + this.ttl, sid])
      .then(() => callback(null), callback);
  }

  clearExpired() {
    return db.run('DELETE FROM sessions WHERE expires <= ?', [Date.now()]);
  }
}

module.exports = DbStore;
