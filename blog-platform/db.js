/**
 * db.js
 * Opens the SQLite file and applies schema.sql.
 * better-sqlite3 is synchronous, so the route code stays simple.
 */
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// Tests point DB_PATH at a temporary file.
const dbFile = process.env.DB_PATH || path.join(dataDir, 'blog.db');
const db = new Database(dbFile);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Apply the migration file. Every statement uses IF NOT EXISTS.
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Small follow-up migrations for databases made by an older version.
// SQLite cannot add a column "if it does not exist", so we check first.
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
  if (!columns.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[db] added missing column ${table}.${column}`);
  }
}

ensureColumn('posts', 'cover_alt', 'TEXT');
ensureColumn('posts', 'cover_caption', 'TEXT');
ensureColumn('posts', 'category', "TEXT NOT NULL DEFAULT 'Essays'");
ensureColumn('posts', 'template', "TEXT NOT NULL DEFAULT 'normal'");
ensureColumn('posts', 'published_at', 'TEXT');
ensureColumn('posts', 'read_minutes', 'INTEGER NOT NULL DEFAULT 1');

module.exports = db;
