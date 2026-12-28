# scribbl

A quiet home for long-form writing. Server-rendered pages, a small JSON API, and a warm, slow design.

No likes, no follower counts, no ads, no algorithmic feed. The feed is chronological.

## Stack

- Node.js 22 and Express 4
- SQLite through better-sqlite3 locally (one file, `data/scribbl.db`), or Postgres when `DATABASE_URL` is set
- EJS templates, vanilla JS (no frontend framework)
- bcrypt password hashes (cost 12), express-session with sessions stored in the database
- zod for input checks, helmet with a CSP, express-rate-limit on auth
- marked + sanitize-html for Markdown
- node:test for tests

## Setup in 5 steps

1. **Install**

   ```bash
   npm install
   ```

2. **Set the environment**

   ```bash
   cp .env.example .env
   ```

   Then edit `.env` and set `SESSION_SECRET` to a long random string. The app fails fast in production if it is missing.

3. **Seed the database (dev data)**

   ```bash
   npm run seed
   ```

4. **Start the app**

   ```bash
   npm start          # http://127.0.0.1:3000
   npm run dev        # same, restarts on file changes
   ```

5. **Check it**

   ```bash
   npm test
   ```

## Dev accounts

`npm run seed` creates 5 authors. **Dev only.** Every account uses the password `password123`.

| Name | Email | Username |
| --- | --- | --- |
| Mira Sol | mira@example.com | mira |
| Jonas Reed | jonas@example.com | jonas |
| Priya Nair | priya@example.com | priya |
| Arjun Mehta | arjun@example.com | arjun |
| Lena Das | lena@example.com | lena |

Never reuse these accounts or this password outside local development.

## Environment variables

| Name | Default | Notes |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `HOST` | `127.0.0.1` | Listen address. Set `0.0.0.0` when hosted |
| `SESSION_SECRET` | dev fallback | Required in production |
| `NODE_ENV` | `development` | `production` turns on secure cookies and long asset caching |
| `DATABASE_URL` | (unset) | Postgres connection string. When set, Postgres is used instead of SQLite |
| `BLOB_READ_WRITE_TOKEN` | (unset) | Vercel Blob token. When set, images go to Blob instead of disk |
| `DB_PATH` | `./data/scribbl.db` | SQLite file location |
| `UPLOADS_DIR` | `./public/uploads` | Where covers and scrapbook photos are saved |

## Routes

### Pages

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/` | Landing page with real posts, featured note, loader |
| GET | `/read` | Chronological feed, category filter, Load more |
| GET | `/p/:slug` | Article, comments, author card, related notes |
| GET | `/join` | Sign-up form |
| GET | `/signin` | Sign-in form |
| GET | `/write` | Editor (auth). `?id=` opens an existing note |
| GET | `/drafts` | Your drafts and published notes (auth) |
| GET | `/u/:username` | Profile |
| GET | `/settings` | Profile, password, delete account (auth) |

### API (JSON)

| Method | Path | What it does |
| --- | --- | --- |
| POST | `/api/auth/signup` | Create an account, start a session |
| POST | `/api/auth/login` | Sign in (email or username), 5 tries / 15 min |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Current user and CSRF token |
| GET | `/api/posts` | Published posts (`category`, `page`, `limit`) |
| GET | `/api/posts/:slug` | One post (published, or your own draft) |
| POST | `/api/posts` | Create a draft |
| POST | `/api/posts/preview` | Render Markdown for the live preview (auth) |
| PATCH | `/api/posts/:id` | Autosave and edits (owner only) |
| POST | `/api/posts/:id/publish` | Publish (owner only) |
| POST | `/api/posts/:id/unpublish` | Back to drafts (owner only) |
| DELETE | `/api/posts/:id` | Delete a note (owner only) |
| POST | `/api/posts/:id/cover` | Upload a cover (multipart, 2MB) |
| POST | `/api/posts/:id/images` | Upload a scrapbook photo (multipart `image`, 2MB) |
| GET | `/api/posts/:id/comments` | Threaded comments |
| POST | `/api/posts/:id/comments` | Add a comment or reply (auth) |
| DELETE | `/api/comments/:id` | Soft-delete your comment (auth) |
| GET | `/api/users/:username` | Public profile data |
| PATCH | `/api/me` | Edit name, bio, username |
| POST | `/api/me/password` | Change password (needs current one) |
| DELETE | `/api/me` | Delete the account (needs password) |

Errors always look like this:

```json
{ "error": { "code": "VALIDATION", "message": "Check the fields below.", "fields": { "email": "Use a valid email address." } } }
```

## Project layout

```
src/
  app.js            Express app (helmet, session, routes)
  server.js         Starts the server
  config.js         Env values, fail-fast checks
  db.js             SQLite open + schema
  seed.js           Dev data
  lib/              slug, text, uploads, validate, session store, covers
  middleware/       auth, CSRF, error shape
  services/         posts, users, comments, markdown
  routes/           pages, api-auth, api-posts, api-comments, api-me
views/              EJS pages and partials
public/assets/      CSS and client JS
public/uploads/     Cover images (gitignored)
tests/              node:test suites
schema.sql          Tables and indexes
```

## Page styles

A note is either a **Plain page** or a **Scrapbook**. Pick one next to the category in the editor.

- **Scrapbook** shows the page as paper (lined, grid, dotted, kraft or blank) with a layer of pieces on top: polaroid, plain or torn-edge photos, washi tape, push pins, cut-out letters, sticky notes and stickers.
- Drag a piece to move it, pull its corner to resize, and drag the dot above it to turn it. Arrow keys nudge, `[` and `]` turn, Delete removes. Photos can be dropped straight onto the page.
- Photos are shrunk in the browser (longest side 1600px, JPEG) before upload, which also drops camera metadata.
- Positions are saved as % of the page width in `posts.collage` (JSON), so the page keeps its shape at any size. Below 620px wide the pieces fall into a loose collage above the text.
- Every piece is checked on save (`src/lib/validate.js`): known kinds and styles only, and photo paths must point at `/uploads/`.

## Deploying on Vercel

The app runs as one Vercel Function (root `app.js`). Vercel's disk is read-only, so data lives in hosted services:

| What | Locally | On Vercel |
|---|---|---|
| Database | SQLite file (`data/scribbl.db`) | Postgres via `DATABASE_URL` (Neon) |
| Uploaded images | `public/uploads/` | Vercel Blob via `BLOB_READ_WRITE_TOKEN` |
| Sessions | `sessions` table | `sessions` table (in Postgres) |

1. **Add New → Project**, import the repo, set **Root Directory** to `scribbl`, preset **Express**. Leave the build settings empty.
2. Add the environment variables `NODE_ENV=production` and `SESSION_SECRET=<long random string>`.
3. In the project, open **Storage** and connect a **Neon** Postgres database (this sets `DATABASE_URL`) and a **Blob** store (this sets `BLOB_READ_WRITE_TOKEN`).
4. Redeploy. The tables are created on the first request (`schema.pg.sql`).
5. Optional demo data: run `DATABASE_URL=<your Neon URL> npm run seed` from your computer. It wipes the database first, and the demo accounts use a dev password, so only do this on a fresh or test database.

The code chooses Postgres whenever `DATABASE_URL` is set, so you can also run locally against Neon.

## Deploying on Railway

1. Push this repo to GitHub. In Railway, **New project → Deploy from GitHub repo**, and set the root directory to `scribbl`.
2. Add a **Volume** to the service and mount it at `/data`. SQLite and uploads live there, so they survive deploys.
3. Set the variables: `NODE_ENV=production`, `HOST=0.0.0.0`, `SESSION_SECRET=<long random string>`, `DB_PATH=/data/scribbl.db`, `UPLOADS_DIR=/data/uploads`. Railway sets `PORT` itself.
4. Deploy, then **Settings → Networking → Generate domain**. Optionally run `npm run seed` once from the Railway shell for demo data (dev accounts only).

## Notes

- **CSRF:** a token in the session is sent back in `X-CSRF-Token` or a `_csrf` form field. SameSite=Lax is also set, and a same-origin check runs on writes.
- **Uploads:** the file type comes from the first bytes, not the extension. Names are random. Files land in `public/uploads` and are served as static files.
- **Markdown:** rendered on the server with marked, then sanitized. Raw HTML in a post is escaped or removed.
- **Draft privacy:** only the author sees a draft. Everyone else gets 404.
- **Sessions:** stored in the `sessions` table so restarts do not sign everyone out. "Remember me" extends the cookie to 30 days.
- **Reduced motion:** the loader, drawing and reveal animations are turned off.
