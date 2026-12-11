/**
 * src/app.js
 * Builds the Express app. server.js starts it; tests use it directly.
 */
const path = require('path');
const express = require('express');
// Express 4 does not catch errors thrown in async handlers; this forwards them to errorHandler.
require('express-async-errors');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');

const config = require('./config');
const users = require('./services/users');
const { formatDate, relativeTime, initials, wordCount, readingTime } = require('./lib/text');
const { coverStyle } = require('./lib/covers');
const collage = require('./lib/collage');
const { CATEGORIES } = require('./lib/validate');
const DbStore = require('./lib/session-store');
const db = require('./db');
const { attachToken, verifyToken } = require('./middleware/csrf');
const { notFoundApi, errorHandler, apiError } = require('./middleware/errors');

const pageRoutes = require('./routes/pages');
const apiAuth = require('./routes/api-auth');
const apiPosts = require('./routes/api-posts');
const apiComments = require('./routes/api-comments');
const apiMe = require('./routes/api-me');
const apiUsers = require('./routes/api-users');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        // Inline style attributes carry the cover accent colours.
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        // blob: lets the editor shrink a photo in the browser before upload.
        imgSrc: ["'self'", 'https:', 'blob:'],
        scriptSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.isProduction ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  if (!config.isProduction && process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.use(express.urlencoded({ extended: false, limit: '300kb' }));
  app.use(express.json({ limit: '300kb' }));

  const assetCache = config.isProduction ? '7d' : 0;
  app.use('/assets', express.static(path.join(__dirname, '..', 'public', 'assets'), { maxAge: assetCache }));
  app.use('/uploads', express.static(config.uploadsDir, { maxAge: assetCache, fallthrough: true }));

  // The database schema is applied once per process, before the first query.
  app.use((req, res, next) => { db.ready().then(() => next(), next); });

  const store = new DbStore({ ttl: 30 * 24 * 60 * 60 * 1000 });

  app.use(session({
    name: 'scribbl.sid',
    secret: config.sessionSecret,
    store,
    resave: false,
    saveUninitialized: true, // the CSRF token needs a session before sign-in
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.isProduction },
  }));

  // Who is looking, plus the small helpers every view uses.
  app.use(async (req, res, next) => {
    req.user = req.session.userId ? await users.byId(req.session.userId) : null;
    res.locals.currentUser = req.user;
    res.locals.currentPath = req.path;
    // Absolute links for link previews (og:image must be a full URL).
    res.locals.siteUrl = `${req.protocol}://${req.get('host')}`;
    res.locals.categories = CATEGORIES;
    res.locals.initials = initials;
    res.locals.formatDate = formatDate;
    res.locals.relativeTime = relativeTime;
    res.locals.wordCount = wordCount;
    res.locals.readingTime = readingTime;
    res.locals.coverStyle = coverStyle;
    res.locals.itemStyle = collage.itemStyle;
    res.locals.pageHeight = collage.pageHeight;
    res.locals.sortedItems = collage.sorted;
    res.locals.year = new Date().getFullYear();
    next();
  });

  app.use(attachToken);
  app.use(verifyToken);

  // JSON API. Body size errors and unknown APIs get JSON, not HTML.
  app.use('/api/auth', apiAuth);
  app.use('/api/posts', apiPosts);
  app.use('/api/comments', apiComments);
  app.use('/api/me', apiMe);
  app.use('/api/users', apiUsers);
  app.use('/api', (req, res) => notFoundApi(req, res));

  app.use(pageRoutes);

  app.use((req, res) => {
    res.status(404).render('error', { status: 404, message: 'This page does not exist.' });
  });

  app.use(errorHandler);
  return app;
}

module.exports = { createApp, apiError };
