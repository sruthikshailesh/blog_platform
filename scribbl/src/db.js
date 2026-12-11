/**
 * src/db.js
 * Opens the SQLite file and applies schema.sql. better-sqlite3 is synchronous,
 * which keeps the route code short and easy to read.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./config');

/** Add columns that older databases are missing. Safe to run every start. */
function migrate(db) {
  const have = new Set(db.prepare('PRAGMA table_info(posts)').all().map((c) => c.name));
  const add = {
    layout: "ALTER TABLE posts ADD COLUMN layout TEXT NOT NULL DEFAULT 'plain'",
    paper: "ALTER TABLE posts ADD COLUMN paper TEXT NOT NULL DEFAULT 'lined'",
    collage: "ALTER TABLE posts ADD COLUMN collage TEXT NOT NULL DEFAULT '[]'",
  };
  for (const [column, sql] of Object.entries(add)) {
    if (!have.has(column)) db.exec(sql);
  }
}

function openDatabase(file = config.dbPath) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  migrate(db);
  return db;
}

const db = openDatabase();

module.exports = db;
module.exports.openDatabase = openDatabase;
