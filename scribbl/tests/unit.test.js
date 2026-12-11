/**
 * Unit tests for the slug and reading-time helpers.
 * Run with: npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const { slugify, uniqueSlug } = require('../src/lib/slug');
const { readingTime, wordCount, initials, relativeTime } = require('../src/lib/text');

test('slugify lowercases and hyphenates', () => {
  assert.equal(slugify('In Praise of Slow Mornings'), 'in-praise-of-slow-mornings');
  assert.equal(slugify('  Hello,   World!  '), 'hello-world');
  assert.equal(slugify('Café & Crème'), 'cafe-creme');
  assert.equal(slugify('it’s a test'), 'its-a-test');
});

test('slugify never returns an empty slug', () => {
  assert.equal(slugify(''), 'untitled');
  assert.equal(slugify('!!!'), 'untitled');
});

test('uniqueSlug adds a numeric suffix only when needed', async () => {
  const taken = new Set(['slow-mornings', 'slow-mornings-2']);
  assert.equal(await uniqueSlug('slow-mornings', (slug) => taken.has(slug)), 'slow-mornings-3');
  assert.equal(await uniqueSlug('fresh-title', async (slug) => taken.has(slug)), 'fresh-title');
});

test('uniqueSlug ignores the post being edited', async () => {
  const ownerId = 7;
  const existing = { slug: 'slow-mornings', id: ownerId };
  const takenByAnother = (slug, ignoreId) => slug === existing.slug && existing.id !== ignoreId;
  assert.equal(await uniqueSlug('slow-mornings', takenByAnother, ownerId), 'slow-mornings');
});

test('readingTime is words / 220, rounded up, minimum 1', () => {
  assert.equal(readingTime(''), 1);
  assert.equal(readingTime('one two three'), 1);
  const words = Array.from({ length: 221 }, () => 'word').join(' ');
  assert.equal(readingTime(words), 2);
  const long = Array.from({ length: 900 }, () => 'word').join(' ');
  assert.equal(readingTime(long), 5);
});

test('wordCount ignores markdown punctuation', () => {
  assert.equal(wordCount('## A heading\n\nSome **bold** words.'), 5);
});

test('initials takes the first letters of the first two names', () => {
  assert.equal(initials('Mira Sol'), 'MS');
  assert.equal(initials('Lena'), 'L');
});

test('relativeTime speaks softly', () => {
  assert.equal(relativeTime(new Date().toISOString()), 'just now');
  assert.match(relativeTime(new Date(Date.now() - 3 * 60 * 1000).toISOString()), /minutes ago/);
});
