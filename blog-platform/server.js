/**
 * server.js
 * Starts scribbl: EJS views, a session cookie, static files
 * and the route groups.
 */
const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const db = require('./db');
const { formatDate, initials } = require('./lib/format');
const { CATEGORIES } = require('./lib/constants');

const authRoutes = require('./routes/auth');
const pageRoutes = require('./routes/pages');
const writeRoutes = require('./routes/write');
const apiRoutes = require('./routes/api');
const deskRoutes = require('./routes/desk');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Forms send normal fields; API calls send JSON.
app.use(express.urlencoded({ extended: true, limit: '300kb' }));
app.use(express.json({ limit: '300kb' }));

// Session cookie. In production, set SESSION_SECRET and use a store.
app.use(session({
  name: 'scribbl.sid',
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 },
}));

// Values every view can use.
app.use((req, res, next) => {
  res.locals.currentUser = req.session.userId
    ? db.prepare('SELECT id, name, email, bio, avatar_url FROM users WHERE id = ?').get(req.session.userId)
    : null;
  res.locals.currentPath = req.path;
  res.locals.formatDate = formatDate;
  res.locals.initials = initials;
  res.locals.categories = CATEGORIES;
  next();
});

/* ------------------------------------------------------------
   The static landing page. Signed-in readers get "Your desk"
   added to their copy. Signed-out visitors get the plain file.
   ------------------------------------------------------------ */
const LANDING_FILE = path.join(__dirname, 'public', 'scribbl.html');
const landingHtml = fs.readFileSync(LANDING_FILE, 'utf8');

const SIGNED_OUT_NAV = `<a class="nav-link" href="/login">Log in</a>
      <a class="btn-join" href="/signup">Join</a>`;
const SIGNED_IN_NAV = `<a class="nav-link" href="/drafts">Your notes</a>
      <button class="desk-trigger" id="desk-trigger" type="button"
              aria-expanded="false" aria-controls="desk-panel" aria-label="Open your desk">
        <span class="desk-trigger-icon" aria-hidden="true">✎</span>
        <span class="desk-trigger-text">Your desk</span>
      </button>`;
const SIGNED_IN_DRAWER = `<a href="/drafts">Your notes</a>`;

app.get('/scribbl.html', async (req, res, next) => {
  if (!req.session.userId) return next(); // fall through to the static file

  try {
    const panel = await new Promise((resolve, reject) => {
      app.render('partials/desk', { currentUser: res.locals.currentUser }, (error, html) => (
        error ? reject(error) : resolve(html)
      ));
    });

    let html = landingHtml
      .replace('</head>', '  <link rel="stylesheet" href="/css/desk.css" />\n</head>')
      .replace(SIGNED_OUT_NAV, SIGNED_IN_NAV)
      .replace(`<a href="/login">Log in</a>\n    <a href="/signup">Join</a>`, SIGNED_IN_DRAWER)
      .replace('</body>', `${panel}\n<script src="/js/desk.js" defer></script>\n</body>`);

    res.type('html').send(html);
  } catch (error) {
    next(error);
  }
});

// Static files, after the landing route.
const assetCache = process.env.NODE_ENV === 'production' ? '7d' : 0;
app.use(express.static(path.join(__dirname, 'public'), { maxAge: assetCache }));

app.use(authRoutes);
app.use(pageRoutes);
app.use(writeRoutes);
app.use('/api', deskRoutes);
app.use('/api', apiRoutes);

// Nothing matched.
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found.' });
  return res.status(404).render('error', { status: 404, message: 'This page does not exist.' });
});

// Last stop for errors.
app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    return res.status(status).json({ error: status === 500 ? 'Something went wrong.' : err.message });
  }
  return res.status(500).render('error', { status: 500, message: 'Something went wrong on our side.' });
});

if (require.main === module) {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`scribbl running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = app;
