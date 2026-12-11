/**
 * scripts/init-db.js
 * Applies schema.sql and prints the table list. Run: npm run db:init
 */
const db = require('../db');

const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((row) => row.name);

console.log('Database ready with tables: ' + tables.join(', '));
