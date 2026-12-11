/**
 * src/server.js
 * Starts the app on 127.0.0.1:3000 (PORT changes the port).
 */
const fs = require('fs');
const config = require('./config');
const { createApp } = require('./app');

fs.mkdirSync(config.uploadsDir, { recursive: true });

const app = createApp();

const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(`scribbl running at http://127.0.0.1:${config.port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
