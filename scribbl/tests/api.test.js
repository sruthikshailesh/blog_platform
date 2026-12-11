/**
 * API tests: sign up, write, publish, read, comment, and ownership checks.
 * A temporary SQLite file keeps the real database untouched.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret-for-tests';
process.env.DB_PATH = path.join(os.tmpdir(), `scribbl-test-${Date.now()}-${Math.random().toString(16).slice(2)}.db`);

const { createApp } = require('../src/app');

let server;
let base;

test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  fs.rmSync(process.env.DB_PATH, { force: true });
  fs.rmSync(`${process.env.DB_PATH}-wal`, { force: true });
  fs.rmSync(`${process.env.DB_PATH}-shm`, { force: true });
});

/** A tiny cookie jar, so each test can act as its own person. */
function client() {
  return { cookie: '', csrf: '' };
}

async function request(who, method, url, body) {
  // A browser always loads a page first, which sets the session and CSRF token.
  if (!who.csrf && method !== 'GET') await request(who, 'GET', '/api/auth/me');

  const headers = {};
  if (who.cookie) headers.cookie = who.cookie;
  if (who.csrf) headers['x-csrf-token'] = who.csrf;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const response = await fetch(base + url, { method, headers, body: payload });
  const setCookie = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
  if (setCookie.length) {
    who.cookie = setCookie.map((line) => line.split(';')[0]).join('; ');
  }
  const token = response.headers.get('x-csrf-token');
  if (token) who.csrf = token;

  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: response.status, json, text };
}

async function signup(who, username) {
  const prime = await request(who, 'GET', '/api/auth/me');
  assert.equal(prime.status, 200);
  const created = await request(who, 'POST', '/api/auth/signup', {
    name: `${username} Test`,
    username,
    email: `${username}@example.com`,
    password: 'password123',
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  return created.json.user;
}

test('the feed starts empty', async () => {
  const who = client();
  const result = await request(who, 'GET', '/api/posts');
  assert.equal(result.status, 200);
  assert.deepEqual(result.json.posts, []);
  assert.equal(result.json.total, 0);
});

test('signup validates fields and rejects duplicates', async () => {
  const who = client();
  await request(who, 'GET', '/auth-me-not-a-route');

  const bad = await request(who, 'POST', '/api/auth/signup', {
    name: 'A', username: 'AB', email: 'nope', password: 'short',
  });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.error.fields.username);
  assert.ok(bad.json.error.fields.email);

  await signup(who, 'alice');
  const again = await request(who, 'POST', '/api/auth/signup', {
    name: 'Someone Else', username: 'alice', email: 'other@example.com', password: 'password123',
  });
  assert.equal(again.status, 409);
  assert.equal(again.json.error.fields.username, 'That username is taken.');
});

test('a writer can create, save, and publish a note', async () => {
  const who = client();
  await signup(who, 'writer');

  const created = await request(who, 'POST', '/api/posts', {});
  assert.equal(created.status, 201);
  const id = created.json.post.id;
  assert.equal(created.json.post.status, 'draft');

  const saved = await request(who, 'PATCH', `/api/posts/${id}`, {
    title: 'A Test Note', dek: 'A dek for the test.', category: 'Essays',
    body_md: 'A short body that is not long enough yet.',
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.post.slug, 'a-test-note');

  const tooShort = await request(who, 'POST', `/api/posts/${id}/publish`, {});
  assert.equal(tooShort.status, 400);
  assert.equal(tooShort.json.error.code, 'NOT_READY');

  const longBody = 'This is a paragraph of a test note. '.repeat(12);
  await request(who, 'PATCH', `/api/posts/${id}`, { body_md: longBody });
  const published = await request(who, 'POST', `/api/posts/${id}/publish`, {});
  assert.equal(published.status, 200);
  assert.equal(published.json.post.status, 'published');
  assert.ok(published.json.post.published_at);

  const feed = await request(client(), 'GET', '/api/posts?category=Essays');
  assert.equal(feed.status, 200);
  assert.equal(feed.json.posts.length, 1);
  assert.equal(feed.json.posts[0].slug, 'a-test-note');
  assert.equal(feed.json.posts[0].author_name, 'writer Test');
});

test('the article page renders markdown and escapes raw HTML', async () => {
  const who = client();
  await signup(who, 'escapes');
  const created = await request(who, 'POST', '/api/posts', {});
  const id = created.json.post.id;
  await request(who, 'PATCH', `/api/posts/${id}`, {
    title: 'Escapes Test',
    body_md: 'A paragraph of quiet text. '.repeat(12) + '\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))',
  });
  await request(who, 'POST', `/api/posts/${id}/publish`, {});

  const page = await request(client(), 'GET', '/api/posts/escapes-test');
  assert.equal(page.status, 200);

  const html = await request(client(), 'GET', '/p/escapes-test');
  assert.equal(html.status, 200);
  assert.ok(!html.text.includes('<script>alert(1)</script>'));
  assert.ok(!html.text.includes('javascript:alert'));
});

test('drafts are private and only the owner may edit', async () => {
  const owner = client();
  const other = client();
  await signup(owner, 'owner');
  await signup(other, 'other');

  const created = await request(owner, 'POST', '/api/posts', {});
  const id = created.json.post.id;
  await request(owner, 'PATCH', `/api/posts/${id}`, { title: 'Private Draft' });

  const bySlug = await request(other, 'GET', '/api/posts/private-draft');
  assert.equal(bySlug.status, 404);

  const page = await request(other, 'GET', '/p/private-draft');
  assert.equal(page.status, 404);

  const edit = await request(other, 'PATCH', `/api/posts/${id}`, { title: 'Hijacked' });
  assert.equal(edit.status, 403);

  const remove = await request(other, 'DELETE', `/api/posts/${id}`);
  assert.equal(remove.status, 403);
});

test('comments work for signed-in readers and can be deleted by their author', async () => {
  const author = client();
  const reader = client();
  await signup(author, 'author');
  await signup(reader, 'reader');

  const created = await request(author, 'POST', '/api/posts', {});
  const id = created.json.post.id;
  await request(author, 'PATCH', `/api/posts/${id}`, {
    title: 'Comment Test', body_md: 'Body text for comments. '.repeat(10),
  });
  await request(author, 'POST', `/api/posts/${id}/publish`, {});

  const anonymous = await request(client(), 'POST', `/api/posts/${id}/comments`, { body: 'Hello' });
  assert.equal(anonymous.status, 401);

  const comment = await request(reader, 'POST', `/api/posts/${id}/comments`, { body: 'A quiet note.' });
  assert.equal(comment.status, 201);

  const reply = await request(author, 'POST', `/api/posts/${id}/comments`, {
    body: 'Thank you.', parent_id: comment.json.comment.id,
  });
  assert.equal(reply.status, 201);

  const list = await request(reader, 'GET', `/api/posts/${id}/comments`);
  assert.equal(list.status, 200);
  assert.equal(list.json.count, 2);
  assert.equal(list.json.comments[0].replies.length, 1);

  const tooLong = await request(reader, 'POST', `/api/posts/${id}/comments`, { body: 'x'.repeat(1001) });
  assert.equal(tooLong.status, 400);

  const notMine = await request(author, 'DELETE', `/api/comments/${comment.json.comment.id}`);
  assert.equal(notMine.status, 403);

  const ownDelete = await request(reader, 'DELETE', `/api/comments/${comment.json.comment.id}`);
  assert.equal(ownDelete.status, 200);

  const after = await request(reader, 'GET', `/api/posts/${id}/comments`);
  assert.equal(after.json.count, 1);
});

test('login is generic about failures and accepts email or username', async () => {
  const who = client();
  await signup(who, 'loginuser');

  const wrong = await request(client(), 'POST', '/api/auth/login', {
    identifier: 'loginuser', password: 'wrong-password',
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.json.error.message, 'Email or password is incorrect.');

  const stranger = await request(client(), 'POST', '/api/auth/login', {
    identifier: 'nobody@example.com', password: 'password123',
  });
  assert.equal(stranger.status, 401);
  assert.equal(stranger.json.error.message, 'Email or password is incorrect.');

  const byUsername = await request(client(), 'POST', '/api/auth/login', {
    identifier: 'loginuser', password: 'password123', remember: true,
  });
  assert.equal(byUsername.status, 200);

  const byEmail = await request(client(), 'POST', '/api/auth/login', {
    identifier: 'loginuser@example.com', password: 'password123',
  });
  assert.equal(byEmail.status, 200);
});

test('API writes without a CSRF token are refused', async () => {
  const who = client();
  await signup(who, 'nocsrf');
  const saved = who.csrf;
  who.csrf = 'wrong-token';
  const result = await request(who, 'POST', '/api/posts', {});
  assert.equal(result.status, 403);
  assert.equal(result.json.error.code, 'BAD_CSRF');
  who.csrf = saved;
});

test('unknown API routes return a JSON error, pages return 404 HTML', async () => {
  const api = await request(client(), 'GET', '/api/does-not-exist');
  assert.equal(api.status, 404);
  assert.equal(api.json.error.code, 'NOT_FOUND');

  const page = await request(client(), 'GET', '/no-such-page');
  assert.equal(page.status, 404);
  assert.match(page.text, /This page is not here/);
});

test('profile edits, password change, and account deletion', async () => {
  const who = client();
  await signup(who, 'settingsuser');

  const updated = await request(who, 'PATCH', '/api/me', {
    name: 'New Name', bio: 'A short bio.', username: 'settingsnew',
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.user.username, 'settingsnew');

  const badPassword = await request(who, 'POST', '/api/me/password', {
    current_password: 'nope', new_password: 'another-pass-1',
  });
  assert.equal(badPassword.status, 400);

  const changed = await request(who, 'POST', '/api/me/password', {
    current_password: 'password123', new_password: 'another-pass-1',
  });
  assert.equal(changed.status, 200);

  const deleted = await request(who, 'DELETE', '/api/me', { password: 'another-pass-1' });
  assert.equal(deleted.status, 200);

  const login = await request(client(), 'POST', '/api/auth/login', {
    identifier: 'settingsnew', password: 'another-pass-1',
  });
  assert.equal(login.status, 401);
});

test('a scrapbook page saves its pieces, rejects bad ones, and renders them', async () => {
  const who = client();
  await signup(who, 'scrapper');
  const id = (await request(who, 'POST', '/api/posts', {})).json.post.id;

  // A tiny valid PNG for the photo upload.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'p.png');
  const uploaded = await request(who, 'POST', `/api/posts/${id}/images`, form);
  assert.equal(uploaded.status, 201);
  assert.match(uploaded.json.path, /^\/uploads\/[a-f0-9]{24}\.png$/);

  const collage = [
    { id: 'p1', kind: 'photo', style: 'polaroid', x: 10, y: 20, w: 30, a: 1, r: -4, z: 1, src: uploaded.json.path, caption: 'flea <market>' },
    { id: 'l1', kind: 'label', style: 'ransom', x: 60, y: 5, w: 22, r: 3, z: 2, text: 'cutie' },
    { id: 't1', kind: 'tape', style: 'mint', x: 2, y: 2, w: 15, r: -30, z: 3 },
  ];
  const saved = await request(who, 'PATCH', `/api/posts/${id}`, {
    title: 'Scrap test', layout: 'scrapbook', paper: 'grid', collage,
    body_md: 'A paragraph long enough to publish this scrapbook page. '.repeat(6),
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.json));
  assert.equal(saved.json.post.layout, 'scrapbook');
  assert.equal(saved.json.post.collage.length, 3);

  // Outside images, unknown kinds and stray keys are refused.
  const badSrc = await request(who, 'PATCH', `/api/posts/${id}`, {
    collage: [{ ...collage[0], src: 'https://evil.example/x.jpg' }],
  });
  assert.equal(badSrc.status, 400);
  const badKind = await request(who, 'PATCH', `/api/posts/${id}`, {
    collage: [{ ...collage[1], kind: 'script' }],
  });
  assert.equal(badKind.status, 400);
  const extraKey = await request(who, 'PATCH', `/api/posts/${id}`, {
    collage: [{ ...collage[2], onclick: 'x' }],
  });
  assert.equal(extraKey.status, 400);

  await request(who, 'POST', `/api/posts/${id}/publish`, {});
  const page = await request(client(), 'GET', '/p/scrap-test');
  assert.equal(page.status, 200);
  assert.match(page.text, /class="scrap-page paper-grid"/);
  assert.match(page.text, /ci ci-photo frame-polaroid/);
  assert.match(page.text, /flea &lt;market&gt;/);
  assert.match(page.text, /<span>c<\/span><span>u<\/span>/);
});
