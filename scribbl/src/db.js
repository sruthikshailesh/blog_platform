/**
 * src/db.js
 * Opens the SQLite file and applies schema.sql. better-sqlite3 is synchronous,
 * which keeps the route code short and easy to read.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./config');

function openDatabase(file = config.dbPath) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  return db;
}

const db = openDatabase();

module.exports = db;
module.exports.openDatabase = openDatabase;
