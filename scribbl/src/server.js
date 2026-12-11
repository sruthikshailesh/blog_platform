/**
 * src/server.js
 * Starts the app on 127.0.0.1:3000. HOST and PORT change that
 * (hosts like Railway need HOST=0.0.0.0).
 */
const fs = require('fs');
const config = require('./config');
const { createApp } = require('./app');

fs.mkdirSync(config.uploadsDir, { recursive: true });

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`scribbl running at http://${config.host}:${config.port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
