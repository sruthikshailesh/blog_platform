/**
 * lib/desk.js
 * Data for the "Your desk" panel: reading progress, the last draft,
 * this week's words, and notes from writers you follow.
 */
const db = require('../db');
const { plainText } = require('./format');

/** Words in a Markdown body. */
function wordCount(markdown) {
  return plainText(markdown).split(' ').filter(Boolean).length;
}

/** Local date as YYYY-MM-DD. */
function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Monday of this week, as YYYY-MM-DD. */
function weekStart(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return dayKey(d);
}

/** The last published note this reader opened. */
function lastReading(userId) {
  return db.prepare(`
    SELECT rp.progress, rp.updated_at, p.title, p.slug
    FROM reading_progress rp
    JOIN posts p ON p.id = rp.post_id
    WHERE rp.user_id = ? AND p.published_at IS NOT NULL
    ORDER BY rp.updated_at DESC
    LIMIT 1`).get(userId) || null;
}

/** The most recently edited draft. */
function latestDraft(userId) {
  const row = db.prepare(`
    SELECT id, title, body, updated_at
    FROM posts
    WHERE author_id = ? AND published_at IS NULL
    ORDER BY updated_at DESC
    LIMIT 1`).get(userId);
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || 'Untitled note',
    words: wordCount(row.body),
    updated_at: row.updated_at,
    url: `/write/${row.id}/edit`,
  };
}

/** Words written this week, and how many days have words on them. */
function weekWords(userId) {
  const start = weekStart();
  const row = db.prepare(`
    SELECT COALESCE(SUM(words), 0) AS words, COUNT(CASE WHEN words > 0 THEN 1 END) AS days
    FROM daily_words WHERE user_id = ? AND day >= ?`).get(userId, start);
  return { words: Math.max(0, row.words), days: row.days };
}

/** Recent published notes from the writers this user follows. */
function followingNotes(userId, limit = 3) {
  return db.prepare(`
    SELECT p.title, p.slug, p.read_minutes, p.published_at, u.name AS author_name
    FROM follows f
    JOIN posts p ON p.author_id = f.followed_id AND p.published_at IS NOT NULL
    JOIN users u ON u.id = f.followed_id
    WHERE f.follower_id = ?
    ORDER BY p.published_at DESC
    LIMIT ?`).all(userId, limit);
}

/** Everything the panel needs, in one shape. */
function getDesk(userId) {
  const reading = lastReading(userId);
  return {
    reading: reading ? {
      title: reading.title,
      slug: reading.slug,
      progress: Math.min(1, Math.max(0, reading.progress)),
      updated_at: reading.updated_at,
    } : null,
    draft: latestDraft(userId),
    week: weekWords(userId),
    following: followingNotes(userId),
  };
}

/** Save how far through a post the reader is. */
function saveProgress(userId, postId, progress) {
  db.prepare(`
    INSERT INTO reading_progress (user_id, post_id, progress, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, post_id)
    DO UPDATE SET progress = excluded.progress, updated_at = excluded.updated_at`)
    .run(userId, postId, progress);
}

/** Add a word-count change to today's total. */
function addWords(userId, delta, date = new Date()) {
  if (!delta) return;
  db.prepare(`
    INSERT INTO daily_words (user_id, day, words)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, day)
    DO UPDATE SET words = daily_words.words + excluded.words`)
    .run(userId, dayKey(date), delta);
}

module.exports = {
  wordCount, dayKey, weekStart, getDesk, saveProgress, addWords,
  lastReading, latestDraft, weekWords, followingNotes,
};
