# scribbl

A quiet blog for long-form writing. Node.js, Express 4, EJS, SQLite (better-sqlite3),
session cookies, bcrypt passwords and image uploads with sharp.

## 1. What you need

- Node.js 20 or newer
- npm

## 2. Install

```bash
cd blog-platform
npm install
```

## 3. Create the database

The database file lives in `data/blog.db`. It is made and updated automatically
when the app starts, from `schema.sql`.

You can also run the migration on its own:

```bash
npm run db:init
```

`schema.sql` creates the five tables: `users`, `posts`, `likes`, `comments`
and `shares`. Every statement uses `IF NOT EXISTS`, so it is safe to run again.

## 4. Add sample data

```bash
npm run seed
```

This clears the sample tables and adds 6 writers, 6 published notes, likes,
comments and a share. Cover images are drawn as SVG files in `public/uploads`.

Sample login: **mira@example.com** / **password123**
Every sample writer uses the same password.

## 5. Run the app

```bash
npm start        # or: npm run dev  (restarts on file changes)
```

Open http://127.0.0.1:3000

Set a session secret before you share the app:

```bash
SESSION_SECRET="a-long-random-string" PORT=3000 npm start
```

## 6. Pages

| Page | Route |
| --- | --- |
| Landing with photo feed | `/` |
| Reading feed, 10 notes per page | `/read` |
| One note | `/read/:slug` |
| New note (login needed) | `/write` |
| Edit your note | `/write/:id/edit` |
| Writer profile | `/u/:name` |
| Sign in / join | `/login`, `/signup` |

Filter links look like `/read?category=Travel`. The chips are plain links, so
they work without JavaScript.

## 7. JSON API

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ email, password }` |
| POST | `/api/auth/register` | `{ name, email, password }` |
| POST | `/api/auth/logout` | clears the session |
| POST | `/api/posts/:id/like` | toggles, returns `{ liked, count }` |
| POST | `/api/posts/:id/comments` | `{ body }`, max 1,000 characters |
| DELETE | `/api/comments/:id` | the comment author only |
| POST | `/api/posts/:id/share` | returns `{ count, link }` |
| POST | `/api/uploads` | form field `image`; JPG, PNG or WebP up to 5MB |

Uploaded images are resized to a max width of 1200px and saved as WebP in
`public/uploads`.

## 8. Writing rules

- Title: 5 to 120 characters.
- Body: at least 300 characters to publish. Drafts can be any length.
- A cover photo needs a description for screen readers.
- The body is Markdown: `**bold**`, `*italic*`, `## heading`, `> quote`,
  and `![description](/uploads/file.webp)` for an image.

The text is escaped before it is turned into HTML, so a writer cannot add
their own tags.

## 9. Folder map

```
server.js            app setup, sessions, view values
schema.sql           database migration
db.js                opens SQLite and applies the schema
seed.js              sample writers and notes
routes/auth.js       sign in, sign up, log out
routes/pages.js      landing, feed, article, profile
routes/write.js      the editor and its checks
routes/api.js        likes, comments, shares, uploads
lib/posts.js         all post, like and comment queries
lib/markdown.js      safe Markdown renderer
lib/format.js        dates, initials, slugs, read time
middleware/auth.js   login guards
views/               EJS templates
public/css/styles.css
public/js/           app.js, auth.js, editor.js
public/uploads/      uploaded and seed images
```

## 10. Phase 2

Every post already stores a `template` value (`normal`). The editor shows the
template field, with `scrapbook` disabled for now. Adding the scrapbook view
later needs a new EJS template and one route choice — no database change.

## 11. Good to know

- Sessions use the default in-memory store. For a real deploy, change to a
  SQLite or Redis session store, and set `SESSION_SECRET`.
- Uploaded files stay on disk. Back up `public/uploads` with `data/blog.db`.

## Your desk — manual checklist

- [ ] Signed-out visitors see no trace of the desk (no trigger, no panel).
- [ ] "Your desk" button appears next to "Your notes" for signed-in readers.
- [ ] Clicking the button opens the glass panel and sets `aria-expanded="true"`.
- [ ] Pressing Escape closes the panel and returns focus to the trigger.
- [ ] Pressing "d" outside an input opens the panel; typing "d" in an input does not.
- [ ] A downward swipe from the top 40px of the screen opens the panel on touch.
- [ ] Scroll position is locked while open and restored on close.
- [ ] Dragging the handle up past 30% of the panel closes it.
- [ ] Reduced motion uses a 0.2s opacity fade.
- [ ] Continue reading shows the last opened published post with a progress bar and a Resume link.
- [ ] Continue writing shows the most recent draft, word count and relative save time; empty state says "Nothing in progress. Start a new note."
- [ ] This week shows words and "across N days" with no charts or streaks.
- [ ] From the notes you follow shows up to 3 posts, or "Follow a writer to see their notes here" linking to /read.
- [ ] Footer row links Drafts → /drafts and Settings → /settings.
- [ ] Below 768px the nav shows only the desk icon button labelled "Open your desk".
- [ ] No horizontal overflow at 390px width.
