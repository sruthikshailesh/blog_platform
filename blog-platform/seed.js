/**
 * seed.js — fill the database with sample writers and posts.
 * Run with: npm run seed   (this clears the sample tables first)
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { readMinutes, slugify } = require('./lib/format');

const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* Six simple cover images, drawn in the Linen & Clay colours. */
const COVER_COLORS = [
  ['#f3e7d6', '#b5704a'], ['#e6d8c3', '#6b5b4b'], ['#fbf6ee', '#a15f3b'],
  ['#f4e3cf', '#8a7866'], ['#e8d5bd', '#b5704a'], ['#f3e7d6', '#3b2f26'],
];

function makeCover(index) {
  const [bg, ink] = COVER_COLORS[index % COVER_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" role="img">
  <rect width="1200" height="675" fill="${bg}"/>
  <circle cx="${240 + index * 90}" cy="${220 + (index % 3) * 70}" r="${150 + index * 12}" fill="${ink}" opacity="0.16"/>
  <rect x="${560 + index * 20}" y="${120 + (index % 2) * 40}" width="380" height="420" rx="24" fill="${ink}" opacity="0.12"/>
  <path d="M0 560 Q 300 ${470 + index * 8} 600 560 T 1200 545" stroke="${ink}" stroke-width="6" fill="none" opacity="0.35"/>
</svg>`;
  const name = `seed-cover-${index + 1}.svg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), svg);
  return '/uploads/' + name;
}

const users = [
  { name: 'Mira Sol', email: 'mira@example.com', bio: 'Essayist. Writes about mornings, tea and the small hours that hold the day together.' },
  { name: 'Jonas Reed', email: 'jonas@example.com', bio: 'Travels by slow train and writes down what the window shows.' },
  { name: 'Priya Nair', email: 'priya@example.com', bio: 'Designer. Interested in small tools and long walks.' },
  { name: 'Elena Marsh', email: 'elena@example.com', bio: 'Writes about home, tables and the people who gather around them.' },
  { name: 'Samuel Okafor', email: 'samuel@example.com', bio: 'Teaches, writes, and waits for sourdough to rise.' },
  { name: 'Hana Sato', email: 'hana@example.com', bio: 'Photographer and walker. Often lost, on purpose.' },
];

const long = (paragraphs) => paragraphs.join('\n\n');

const posts = [
  {
    author: 0, category: 'Essays', title: 'In Praise of Slow Mornings',
    excerpt: 'The first hour of the day is not for doing. It is for noticing what the day might need.',
    cover: 0, alt: 'Soft cream shapes resting on a warm clay background',
    caption: 'Morning light on a kitchen wall.',
    body: long([
      'There is a kind of morning that asks nothing of you. The light is still low, the street is quiet, and the phone has not yet learned your name. Most of us spend that hour on things we will not remember by lunch.',
      '## The hour before the noise',
      'I began leaving the first hour empty. Not productive, not planned, just empty. I made tea and sat by the window. For the first few days it felt like a mistake I could undo.',
      '> A slow morning is not a lazy morning. It is a decision about what the day is for.',
      'When I write before I read the news, my sentences are longer and kinder. When I walk before I open my inbox, I bring back one thing worth keeping. The trick is not to fill the hour better. The trick is to leave it alone.',
      '## A practice, not a rule',
      'Some mornings cannot be slow. A train leaves, a child wakes early, a deadline arrives. The practice still works if it bends. Ten quiet minutes are enough to change the tone of the next ten hours.',
      'What matters is that the morning belongs to you before it belongs to anyone else. Guard the hour, and the hour will give something back.',
    ]),
  },
  {
    author: 1, category: 'Travel', title: 'A Slow Train to the Coast',
    excerpt: 'Six hours of windows, tea, and strangers who became friends somewhere past the third station.',
    cover: 1, alt: 'Muted beige circles above a line that curves like a coast',
    caption: 'The slow line, somewhere past the third station.',
    body: long([
      'The fast train takes ninety minutes and shows you nothing but the back of a seat. I took the slow one instead, and it took six hours to cover the same distance.',
      'At the second station an older woman sat across from me with a basket of oranges. She offered me one before she offered her name. That is the rule on slow trains.',
      '## What the window teaches',
      'Fields became hills, hills became water, water became the sea. Nothing arrived suddenly. The coast was visible for twenty minutes before we reached it, and I had time to be ready.',
      'I have arrived by plane many times. I have never once watched a country turn into a coastline.',
      '> Getting lost is not a failure of navigation. It is a way of letting the place choose the route.',
      'The station at the end was one platform and a bench. No announcements, no taxis waiting. I walked to the water with my bag and sat down, and the trip was already worth what it cost.',
    ]),
  },
  {
    author: 2, category: 'Tech', title: 'Notes on Small Tools',
    excerpt: 'The best tool is the one you can explain in one sentence and still use in five years.',
    cover: 2, alt: 'A single clay rectangle on a pale linen field',
    caption: '',
    body: long([
      'I keep a list of software I have used for more than five years. It is short. A text editor, a notes file, a photo viewer. Nothing on the list has a dashboard.',
      'Small tools do one thing and say so. They open quickly, they close cleanly, and they do not ask me to plan my week inside them.',
      '## The cost of a large tool',
      'Large tools are not bad. They are just expensive in a quiet way. Every new feature is another place to look, another setting to learn, another reason the thing loads slowly on a train.',
      'Before I add a tool, I ask a simple question: can I describe what it does in one sentence? If the answer needs a diagram, I close the tab.',
      '> The tools that last are the ones you stop noticing.',
      'They become part of the work the way a good pen becomes part of the hand. That is the only feature I care about now.',
    ]),
  },
  {
    author: 3, category: 'Daily life', title: 'The Kitchen Table',
    excerpt: 'Every house has one surface where the real life of the family happens. Ours is scratched and painted.',
    cover: 3, alt: 'Two soft shapes meeting like a table and a window',
    caption: 'Four coats of paint, each one a different year.',
    body: long([
      'Our kitchen table is older than the house. It has a burn mark from a birthday candle and four coats of paint, each one a different year.',
      '## A table that has heard everything',
      'Homework happened here. So did the argument about the car, the apology after the argument, and the long quiet breakfast the next morning.',
      'We think of furniture as background. But a table is a place where people are asked to sit down and stay for a while. That is rare enough to protect.',
      '> The furniture of attention is usually made of wood.',
      'When guests come, we clear it. When they leave, the papers come back. The table does not mind. It has been both things for years.',
    ]),
  },
  {
    author: 4, category: 'Essays', title: 'Learning to Wait',
    excerpt: 'Patience is not the absence of wanting. It is the decision to want something for longer.',
    cover: 4, alt: 'A warm circle rising slowly over a curved line',
    caption: '',
    body: long([
      'I spent a year of mornings in a queue for a bus that came when it came. At first I hated it. Then I noticed something: everyone in the queue had found a way to be somewhere else in their head.',
      'Some read. Some talked. One man solved crosswords with a pencil too short to hold. Nobody was doing nothing. They had simply stopped fighting the wait.',
      '## Wanting, slowly',
      'Patience is not the absence of wanting. It is the decision to want something for longer than is convenient. A sourdough starter, a second language, a friendship after a mistake.',
      'The things that last are almost always the things that took a while. We know this and still choose the fast version, most of the time.',
      '> If something is worth having in a year, it is worth being bad at for a month.',
      'That is the rule I write on the first page of every notebook. It has not failed me yet.',
    ]),
  },
  {
    author: 5, category: 'Travel', title: 'A Week Without Maps',
    excerpt: 'I put the phone away in a strange city and got lost on purpose. It was the best week of the year.',
    cover: 5, alt: 'Dark geometric lines crossing a cream background',
    caption: 'No blue dot, no route. Just the city.',
    body: long([
      'On the first morning I walked twenty minutes in the wrong direction and found a bakery that sold one kind of bread. I would never have found it with a map, because it was not on the way to anywhere.',
      '## The first wrong turn',
      'Getting lost is not a failure of navigation. It is a way of letting the city choose the route.',
      'Without a map I had to ask people things. Where is the river? Is this the right street for the market? Every answer came with a small story attached.',
      '> A woman walked me two blocks to show me the corner I wanted.',
      'That would not have happened to a person staring at a blue dot. I still use maps at home. But I take the long way more often now, and I leave ten minutes earlier, and I look up.',
      'The city has more in it than the route suggests.',
    ]),
  },
];

/* ---------- Write the data ---------- */
console.log('Clearing sample tables…');
db.prepare('DELETE FROM likes').run();
db.prepare('DELETE FROM comments').run();
db.prepare('DELETE FROM shares').run();
db.prepare('DELETE FROM posts').run();
db.prepare('DELETE FROM users').run();

const hash = bcrypt.hashSync('password123', 10);
const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, bio, created_at) VALUES (?, ?, ?, ?, ?)');
const userIds = users.map((user, index) => {
  const created = `2025-1${(index % 9) + 1}-1${index % 9} 09:00:00`;
  return insertUser.run(user.name, user.email, hash, user.bio, created).lastInsertRowid;
});

const insertPost = db.prepare(`
  INSERT INTO posts (author_id, title, slug, excerpt, body, template, category,
    cover_image_url, cover_alt, cover_caption, read_minutes, published_at, created_at)
  VALUES (?, ?, ?, ?, ?, 'normal', ?, ?, ?, ?, ?, ?, ?)`);

const postIds = posts.map((post, index) => {
  const day = 26 - index * 3;
  const published = `2026-02-${String(Math.max(1, day)).padStart(2, '0')} 10:0${index}:00`;
  return insertPost.run(
    userIds[post.author], post.title, slugify(post.title), post.excerpt, post.body,
    post.category, makeCover(post.cover), post.alt, post.caption || null,
    readMinutes(post.body), published, published
  ).lastInsertRowid;
});

// A few likes and comments, so the counts are not all zero.
const insertLike = db.prepare('INSERT OR IGNORE INTO likes (user_id, post_id) VALUES (?, ?)');
postIds.forEach((postId, index) => {
  for (let n = 0; n < 3; n += 1) {
    insertLike.run(userIds[(index + n + 1) % userIds.length], postId);
  }
});

const insertComment = db.prepare('INSERT INTO comments (post_id, author_id, body, created_at) VALUES (?, ?, ?, ?)');
insertComment.run(postIds[0], userIds[1], 'I tried this for a week. By Friday it felt like the only useful hour I had.', '2026-02-27 08:10:00');
insertComment.run(postIds[0], userIds[5], '“A slow morning is not a lazy morning.” I will keep this line.', '2026-02-27 19:40:00');
insertComment.run(postIds[1], userIds[2], 'Six hours well spent. I took the same line last summer.', '2026-02-20 12:30:00');
insertComment.run(postIds[4], userIds[0], 'The bus queue taught me more than any productivity book.', '2026-02-15 07:45:00');

// One share, so the number is visible on the article page.
db.prepare('INSERT INTO shares (post_id) VALUES (?)').run(postIds[0]);

// A few writers that the first user follows, so the desk has notes.
const insertFollow = db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id) VALUES (?, ?)');
[1, 2, 5].forEach((i) => insertFollow.run(userIds[0], userIds[i]));

// A note the first user started reading, so "Continue reading" has something to show.
db.prepare('INSERT OR IGNORE INTO reading_progress (user_id, post_id, progress, updated_at) VALUES (?, ?, ?, ?)')
  .run(userIds[0], postIds[1], 0.42, '2026-03-01 09:00:00');

// A small draft, so "This week" has words to count.
db.prepare('INSERT INTO posts (author_id, title, slug, excerpt, body, category, read_minutes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  .run(userIds[0], 'Draft note', 'draft-note', 'A draft in progress.', 'Words I have written this week already.', 'Essays', 1, '2026-03-01 10:00:00', '2026-03-01 10:00:00');

console.log('Seeded ' + users.length + ' writers and ' + posts.length + ' posts.');
console.log('Log in as mira@example.com with password123');
