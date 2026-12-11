/**
 * app.js
 * Entry point for Vercel's Express preset: the whole app runs as one
 * Vercel Function. Locally, use `npm start` (src/server.js) instead.
 * Static files in public/ are served by Vercel's CDN.
 */
require('express'); // Vercel looks for a file that imports express
const { createApp } = require('./src/app');

module.exports = createApp();
