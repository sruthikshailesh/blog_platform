const fs = require('fs');
const http = require('http');
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_PATH = `/tmp/desk-test-${process.pid}.db`;
process.env.SESSION_SECRET = 'test-secret';
try { fs.unlinkSync(process.env.DB_PATH); } catch (e) {}

const app = require('../server');
const db = require('../db');

let server;
let baseUrl;
let cookie;
let userId;
let publishedId;
let draftId;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', (err) => (err ? reject(err) : resolve()));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Desk Tester', email: 'desk@test.com', password: 'password123' }),
  });
  assert.equal(res.status, 201);
  cookie = res.headers.get('set-cookie').split(';')[0];
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get('desk@test.com');
  userId = user.id;

  publishedId = db.prepare(`
    INSERT INTO posts (author_id, title, slug, excerpt, body, category, read_minutes, published_at)
    VALUES (?, 'Published note', 'published-note', 'excerpt', 'one two three four', 'Essays', 1, datetime('now'))
  `).run(userId).lastInsertRowid;

  draftId = db.prepare(`
    INSERT INTO posts (author_id, title, slug, excerpt, body, category, read_minutes)
    VALUES (?, 'Draft note', 'draft-note', 'excerpt', 'old body', 'Essays', 1)
  `).run(userId).lastInsertRowid;
});

test.after(() => { server.close(); });

test('GET /api/desk requires auth', async () => {
  const res = await fetch(`${baseUrl}/api/desk`);
  assert.equal(res.status, 401);
});

test('GET /api/desk returns the expected shape', async () => {
  const res = await fetch(`${baseUrl}/api/desk`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(Object.keys(body), ['reading', 'draft', 'week', 'following']);
  assert.equal(body.reading, null);
  assert.equal(body.draft.id, draftId);
  assert.equal(body.draft.words, 2);
  assert.deepEqual(body.week, { words: 0, days: 0 });
  assert.deepEqual(body.following, []);
  const text = JSON.stringify(body);
  assert.ok(!text.includes('password_hash'));
  assert.ok(!text.includes('email'));
});

test('POST /api/reading-progress rejects bad input', async () => {
  const cases = [
    { postId: publishedId, progress: 1.5 },
    { postId: publishedId, progress: -0.1 },
    { postId: 'abc', progress: 0.5 },
    { postId: draftId, progress: 0.5 },
  ];
  for (const c of cases) {
    const res = await fetch(`${baseUrl}/api/reading-progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(c),
    });
    assert.ok(res.status >= 400, `expected rejection for ${JSON.stringify(c)}`);
  }
});

test('POST /api/reading-progress saves progress', async () => {
  const res = await fetch(`${baseUrl}/api/reading-progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ postId: publishedId, progress: 0.37 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.progress, 0.37);

  const desk = await (await fetch(`${baseUrl}/api/desk`, { headers: { Cookie: cookie } })).json();
  assert.equal(desk.reading.slug, 'published-note');
  assert.equal(desk.reading.progress, 0.37);
});

test('PATCH /api/posts/:id adds daily words on autosave', async () => {
  const res = await fetch(`${baseUrl}/api/posts/${draftId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ body: 'one two three four' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.words, 4);

  let desk = await (await fetch(`${baseUrl}/api/desk`, { headers: { Cookie: cookie } })).json();
  assert.equal(desk.week.words, 2);
  assert.equal(desk.week.days, 1);

  await fetch(`${baseUrl}/api/posts/${draftId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ body: 'one two three four five' }),
  });
  desk = await (await fetch(`${baseUrl}/api/desk`, { headers: { Cookie: cookie } })).json();
  assert.equal(desk.week.words, 3);
});

test('PATCH /api/posts/:id is owner-only', async () => {
  const res2 = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Other', email: 'other@test.com', password: 'password123' }),
  });
  const otherCookie = res2.headers.get('set-cookie').split(';')[0];

  const res = await fetch(`${baseUrl}/api/posts/${draftId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: otherCookie },
    body: JSON.stringify({ body: 'hijack' }),
  });
  assert.equal(res.status, 403);
});
