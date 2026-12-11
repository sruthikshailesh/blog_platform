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

// Some shells and runners export PORT=0. Treat that as "use the default".
const requestedPort = Number(process.env.PORT);

module.exports = {
  isProduction,
  host: process.env.HOST || '127.0.0.1',
  port: Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 3000,
  sessionSecret: sessionSecret || 'dev-secret-change-me',
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'scribbl.db'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'public', 'uploads'),
  maxUploadBytes: 2 * 1024 * 1024,
  bcryptRounds: 12,
};
