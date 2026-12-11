/**
 * src/config.js
 * Reads the environment once. Fails fast in production when a secret is missing.
 */
const path = require('path');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET;

if (isProduction && !sessionSecret) {
  throw new Error('SESSION_SECRET is required in production.');
}

// Vercel's file system is read-only and wiped between requests, so a SQLite
// file cannot work there. Say so plainly instead of failing on mkdir.
if (process.env.VERCEL && !(process.env.DATABASE_URL || process.env.POSTGRES_URL)) {
  throw new Error('No database: on Vercel, add Storage -> Neon (Postgres) to this project so DATABASE_URL is set.');
}

// Some shells and runners export PORT=0. Treat that as "use the default".
const requestedPort = Number(process.env.PORT);

module.exports = {
  isProduction,
  host: process.env.HOST || '127.0.0.1',
  // Set on Vercel by the Neon integration. When present, Postgres is used instead of SQLite.
  databaseUrl: process.env.DATABASE_URL || process.env.POSTGRES_URL || '',
  // Set on Vercel by the Blob integration. When present, uploads go to Vercel Blob.
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || '',
  port: Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 3000,
  sessionSecret: sessionSecret || 'dev-secret-change-me',
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'scribbl.db'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'public', 'uploads'),
  maxUploadBytes: 2 * 1024 * 1024,
  bcryptRounds: 12,
};
