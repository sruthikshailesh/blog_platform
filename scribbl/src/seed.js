/**
 * src/seed.js
 * Fills the database with dev data: 5 authors, 12 published notes,
 * one draft, and a few comments.
 *
 * DEV ONLY. Every account uses the password: password123
 */
const bcrypt = require('bcryptjs');
const db = require('./db');
const { slugify } = require('./lib/slug');
const config = require('./config');

const PASSWORD = 'password123';

const AUTHORS = [
  { name: 'Mira Sol', username: 'mira', email: 'mira@example.com', bio: 'Writes about mornings, margins and the small rituals that hold a day together. Lives near the sea.' },
  { name: 'Jonas Reed', username: 'jonas', email: 'jonas@example.com', bio: 'Travels by train when he can. Believes the slow route is usually the better story.' },
  { name: 'Priya Nair', username: 'priya', email: 'priya@example.com', bio: 'Software engineer, reluctant minimalist. Writes about tools that stay out of the way.' },
  { name: 'Arjun Mehta', username: 'arjun', email: 'arjun@example.com', bio: 'Cook, walker, occasional cartographer of kitchen tables.' },
  { name: 'Lena Das', username: 'lena', email: 'lena@example.com', bio: 'Bakes bread, keeps letters, writes poems on the backs of receipts.' },
];

const POSTS = [
  {
    author: 'mira', title: 'In Praise of Slow Mornings', category: 'Essays', featured: 1, daysAgo: 1,
    dek: 'What I learned from one unhurried hour, and why I keep coming back to it.',
    body: `There is a kind of morning that asks nothing of you.

The light is still low. The street is quiet. The phone has not yet learned your name, and for a little while that is a mercy. I started taking that hour seriously about a year ago, not as a routine to optimise but as a small act of refusal.

Most of us spend the first hour of the day on things we will not remember by lunch. The inbox. The headlines. The small bright machinery of other people's urgency. None of it is wrong, exactly. It is simply louder than we are.

## What the hour holds

I make tea. I sit where the window is. I read a page or two, slowly enough that I could say the sentences out loud. Sometimes I write a paragraph that nobody will read. The point is not the page. The point is remembering that attention is mine to spend.

> The morning does not need to be productive to be well spent.

There is a particular quality to a slow beginning. The day arrives with its edges intact. When something difficult comes later, I meet it with a little more room around it.

## The part I did not expect

I expected the quiet to feel empty. It filled up instead.

Ideas arrived that had been waiting behind the noise. Small ones, mostly. A sentence I had been circling for weeks. A kindness I owed someone. The shape of a piece of writing I had given up on.

You do not need a cabin or a coastline. You need one hour, and the willingness to let it be unremarkable.`,
  },
  {
    author: 'jonas', title: 'A Slow Train to the Coast', category: 'Travel', daysAgo: 3,
    dek: 'Six hours, three carriages, and the quiet pleasure of arriving without hurrying.',
    body: `The train left at seven and the coast was six hours away, which is the whole reason I took it.

There is a flight that covers the same ground in fifty minutes. I have taken it. You arrive with your ears still popping and your shoulders somewhere behind you, and the place is simply there, without any of the country that leads to it.

The slow train gives you the country.

## The carriage

I had a window seat and a thermos. Across from me, a woman was knitting something the colour of oats. A boy read a comic with great seriousness. Somewhere behind me, two strangers discovered a shared hometown and spent an hour on it.

I did not open my laptop. That was the rule I had made for myself, and it held for about two hours, which is longer than usual.

> Travel is not the distance. It is the attention you bring to the distance.

## What you see

Fields that end in hedges. A river that appears three times, patient and brown. Stations with names like small promises: Marlow, Fern, Ashby. At each one the doors open, someone steps out into their own life, and the train goes on.

By the fourth hour the light had changed and I had stopped checking the time.

When the sea finally appeared, it was between two buildings, briefly, and then gone. I felt the way you do when a sentence lands exactly as intended. Not surprised. Recognised.

The coast, when I reached it, was cold and bright and full of gulls. I walked to the water without hurrying. There was nothing left to catch.`,
  },
  {
    author: 'priya', title: 'Notes on Small Tools', category: 'Tech', daysAgo: 5,
    dek: 'The best tool is the one you can explain in one sentence.',
    body: `I have spent a decade choosing software, and most of that time I was choosing wrong.

The pattern was always the same. A new tool appeared, promising to save me time. I read the launch post. I watched the demo. I migrated my notes, my tasks, my writing, my everything. Two weeks later I was reading a post about a different tool.

## What I learned

The tools that stayed were small. They did one thing. They did not ask me to restructure my life around them. They were boring in the way that a good knife is boring.

> Every new tool promised to save me time. Mostly it asked for more.

I am not against ambition in software. I am against ambiguity. If I cannot explain what a tool does in one sentence, I do not understand it well enough to trust it with my work.

## A short list

The text editor I use has no plugins and no sync. It opens fast and it never loses a file. I have used it for six years.

The task list is a text file. It is boring. It is also the only one I have kept.

The writing app I use now asks for nothing. No streaks. No word-count confetti. No dashboard that makes me feel like a project manager of my own thoughts.

## The test

Ask three questions before you adopt anything:

1. Can I explain it in one sentence?
2. Does it work when I am tired?
3. If it vanished tomorrow, what would I lose?

If the answer to the third is "nothing important", you already have your answer.

Small tools are not a compromise. They are the point.`,
  },
  {
    author: 'arjun', title: 'Three Days Without a Plan', category: 'Travel', daysAgo: 8,
    dek: 'A small town, no itinerary, and the slow return of noticing.',
    body: `I arrived with no plan, which is a thing people say and rarely mean. I meant it. I had a room for three nights and a return ticket and nothing else.

The first day was uncomfortable. I kept reaching for a plan the way you reach for a light switch in a room you no longer live in. What time is the museum? Is there a good café nearby? Should I be somewhere?

By the afternoon I had walked the same street four times. On the fifth, I noticed the bakery had a hand-painted sign, and an old man who sat outside it every hour I passed. He nodded at me. I nodded back.

## The second day

I followed a road that went uphill because it went uphill.

There was a wall with a fig tree growing out of it, entirely without permission. There was a dog asleep in the exact centre of the road, and a car waiting patiently for it to move. Nobody honked. It took a while. It was the best thing I saw all week.

> I kept waiting to feel lost. Instead I started to notice things.

## The third day

I bought bread, tomatoes and a small hard cheese and ate them on a step. I read forty pages of a book I had been carrying for a year. I wrote three sentences in a notebook, which is more than I had written in a month.

Nothing happened. That was the itinerary.

## Coming home

The strange part is that the trip did not change my life. It changed my afternoons. I notice the bakery near my flat now. I know the man who sits outside it. I take the long way to the station sometimes, for no reason.

You do not have to travel far to be somewhere. You only have to stop arranging.`,
  },
  {
    author: 'priya', title: 'Why I Stopped Chasing Frameworks', category: 'Tech', daysAgo: 11,
    dek: 'On the quiet relief of building with less.',
    body: `Every year there is a new thing you are supposed to learn. A framework, a runtime, a way of structuring a folder. If you are not careful, your career becomes a series of migrations.

I was careful. I migrated anyway.

## The cost

For a long time I thought the cost was time. It was not. The cost was confidence. Each new stack reset me to a beginner, and beginners are easy to sell to. I bought courses, boilerplates, dashboards for my dashboards.

The work got done, but slower, and I could no longer explain my own projects without naming four dependencies first.

> The best tool is the one you can explain in one sentence.

## What I do now

I start with the boring option. HTML, a server, a database, a template. If the project actually needs more, it will tell me. It usually does not.

I keep one rule: I must be able to read the whole project on a Sunday. Not every line, but the shape of it. If I cannot, I have added complexity I do not own.

## The quiet part

There is no prize for using the newest thing. There is no penalty for using the old thing well. Users do not know or care what generated the markup. They care whether the page loads and the words are good.

I still read about new tools. I am curious, and curiosity is useful. But I have stopped treating every announcement as an assignment.

The work is the same work it always was: understand the problem, write the smallest honest solution, keep it running. The rest is weather.`,
  },
  {
    author: 'lena', title: 'Letters From a Small Kitchen', category: 'Food', daysAgo: 14,
    dek: 'Bread, patience, and the recipes that are really about time.',
    body: `My kitchen is small enough that two people cannot comfortably cook in it. I have made peace with this. Small kitchens teach economy. You learn which pan you actually use.

I bake bread most weeks. Not because I am good at it. Because it is the one thing in my life that cannot be hurried.

## The dough

Flour, water, salt, time. That is the whole list. The recipe fits on a Post-it, and the Post-it is mostly about waiting.

You mix it. You leave it. You come back and it has changed without you. There is something deeply reassuring about that, especially in a year when so much changed with me.

> Bread needs patience more than it needs a recipe.

## The waits

The first wait is an hour, and you can do the washing up.

The second is longer, and you should leave the house. Go to the shop. Walk the long way back. Do not stand at the oven checking.

The third wait is the oven, and it smells like the best part of the day.

## What it teaches

I have burned loaves. I have made bricks. I once forgot a dough for six hours and it turned into something wonderful I have never been able to repeat.

The failures are cheap. That is the trick of it. A bad loaf costs flour and an afternoon, and you learn something about warmth and water and your own attention.

I write letters while the dough rises. Short ones. To my aunt, to a friend who moved away. They are not important letters. They are the kind you keep.

The kitchen is small. The afternoon is not.`,
  },
  {
    author: 'arjun', title: 'The Kitchen Table', category: 'Notes', daysAgo: 18,
    dek: 'A piece of furniture that remembers more than we do.',
    body: `The kitchen table in my parents' house is older than I am. It has a burn mark near the corner from a pot that was set down in 1994, and a shallow groove where my mother chopped onions for thirty years without a board.

Nobody designed it. It was bought because it was the right size for the room.

## What happens there

Everything happened there. Homework, arguments, birthday cakes, the slow sorting of a drawer of receipts. My father paid bills at one end while I drew at the other. The table did not care what it was used for. It only asked to be useful.

I have lived in four flats since. I have owned three tables. None of them has that quality. They are furniture. That one was a place.

> Some objects are not decorated by memory. They hold it.

## The groove

I noticed the groove properly only last year, when I was home for a week and cooking most evenings. My mother handed me a knife and pointed at the same spot, and I understood that I had been watching her do this my whole life without seeing it.

The table is not valuable. A dealer would not look twice. But when it is gone I will not be able to replace it, and I will probably keep a photograph of the burn mark.

## A small argument for keeping things

We are told, reasonably, to own less. I believe it. But there is a difference between clutter and witnesses. A table that has been in a family for forty years is a witness. It can tell you what you were like before you were careful.

Mine is in a small kitchen now. It already has a mark. I am in no hurry to fix it.`,
  },
  {
    author: 'mira', title: 'Learning to Wait', category: 'Essays', daysAgo: 22,
    dek: 'Patience is not passive. It is a skill you practise, badly, for years.',
    body: `I am not a patient person. I want to say that first, because essays about patience are usually written by people who have it, and they read like instructions from a country you cannot visit.

I am impatient. I refresh pages. I finish books I do not like because stopping feels like an unfinished sentence. I have walked out of restaurants because the waiter took nine minutes to come over.

## The turn

What changed was not my temperament. It was one sentence, said by a friend who had been through a difficult year: "You can want it to be different and still let it take the time it takes."

I wrote it on the back of an envelope. I still have the envelope.

> Waiting is not the absence of action. It is a decision about what kind of action to take.

## Practising, badly

I practise in small ways. I let the kettle boil without checking my phone. I read the page I am on instead of the one after. I answer emails in the morning, not the moment they arrive.

I am bad at all of these. That is fine. Patience is not a mood that arrives. It is a set of small refusals, repeated until they are less uncomfortable.

## What it is for

The reason to practise is not virtue. It is that most good things are slow. Bread. Trust. A sentence that is actually true. A friendship that survives a bad year.

You cannot hurry those. You can only be present for them, badly, until you get better.

I am still learning. I expect to be learning for the rest of my life. The envelope is on the fridge.`,
  },
  {
    author: 'jonas', title: 'A Week Without Maps', category: 'Travel', daysAgo: 26,
    dek: 'Getting lost on purpose, and finding a better way to arrive.',
    body: `I turned off the map on the first morning and immediately felt ridiculous. Who does this? People with time and no responsibilities, that is who.

I had a week. I had a town I half knew. I had a paper list of three addresses and a pencil.

## Day one

I got lost within twenty minutes, which was faster than expected. I asked a man at a bus stop for the street I wanted. He walked me there. Not pointed: walked. We did not speak much, because I do not speak his language well and he did not speak mine.

At the end he shook my hand and said something I did not catch, and I have thought about it since.

## Day three

I found a market by hearing it. That is a sentence I could not have written while following a blue dot.

There is a particular feeling when a place reveals itself without being asked. Not dramatic. A courtyard, a doorway, a flight of steps going down to water. You feel briefly like a guest rather than a customer.

> A map tells you where you are. Not knowing tells you where you have been.

## Day five

I stopped being afraid of the wrong turn. In a small town, the wrong turn is a street you have not seen yet. It costs eight minutes.

This does not work in every city, and I am not recommending it for everyone. There is a privilege in having a week and a safe place to wander.

## Day seven

I found the three addresses. Each one took longer than it should have. I was late to two of them and nobody minded.

On the train home I opened the map again, out of habit, and looked at the little blue line of where I had been. It was a mess. It was the best route I have ever taken.`,
  },
  {
    author: 'priya', title: 'The Quiet Machine', category: 'Tech', daysAgo: 31,
    dek: 'What a good tool sounds like: nothing.',
    body: `The best machine in my house makes no sound at all. It is a small fan heater, and it has one dial and no display.

I think about it more than I should, because it is a good example of something software keeps forgetting: a tool can be excellent and unremarkable at the same time.

## The opposite of delight

We are told to design for delight. Animation, confirmation sounds, small rewards. I understand the appeal. I have shipped some of it.

But delight has a cost, and the cost is attention. A tool that celebrates every action teaches you to expect celebration. Then it feels broken when it is merely quiet.

> Good tools disappear. You notice them only when they are gone.

## What quiet looks like

A save that happens without a spinner. A button that does one thing. A page that loads in the time it takes to blink.

No streak. No badge. No notification that someone you have never met has done something you will never see.

## A test for your own work

Open your product and count the things that ask for a response. Every banner, every nudge, every red dot. Then ask of each one: does this help the person finish what they came to do?

Most of them do not. They help the product. That is a different job, and it is worth being honest about which one you are doing.

## The heater

The heater has no opinion about how often I use it. It does not want my email. It does not suggest a premium plan.

It warms the room. Then it stops.

That is the whole product. I have never once been disappointed by it.`,
  },
  {
    author: 'lena', title: 'A Bowl of Winter Soup', category: 'Food', daysAgo: 36,
    dek: 'The recipe I make when the week has been too much.',
    body: `There is a soup I make when the week has been too much. It takes forty minutes and most of that is the onion.

It is not a special recipe. It came from a friend's mother, who gave it to me verbally, in a kitchen, while doing three things at once. I have never written it down properly until now.

## What you need

Two onions. A head of garlic, more than you think. A squash or a pumpkin, whatever is at the market. Stock. A tin of white beans. Salt, pepper, a lot of olive oil, and something sharp at the end: lemon, vinegar, a spoon of yoghurt.

> The onion is the recipe. Everything after it is assembly.

## What you do

Slice the onions thin. Put them in a heavy pot with more oil than feels reasonable and a good pinch of salt. Cook them on a low heat for twenty minutes. Do not rush this part. They should be soft and sweet and slightly golden at the edges, not browned.

Add the garlic, then the squash in rough chunks. Stir. Add stock to cover. Simmer until the squash gives way, about fifteen minutes. Add the beans at the end so they stay whole.

Blend half of it, if you like. Leave the rest chunky.

Finish with lemon and a lot of black pepper.

## Why this one

Because it is forgiving. Because it uses what is there. Because the smell fills the flat before you are ready to eat, and that is a kind of company.

I make it on Sundays and eat it for three days. By Wednesday it is better. That is not true of many things.`,
  },
  {
    author: 'mira', title: 'Paper Boats', category: 'Poetry', daysAgo: 41,
    dek: 'A short sequence about small things that float.',
    body: `**Paper Boats**

We folded them from the margins
of a newspaper we had finished with,
and set them in the gutter after rain.

---

**The current**

It took the first one quickly,
the way the day takes a good intention.
The second turned twice and held.

---

**What we watched**

Not the boats.
The water, mostly.
The way it carried what we gave it
without asking why.

---

**Later**

By evening they were pulp,
or gone, or somewhere down the street
where the drain takes everything.

We did not mind.
We had made something
out of what was left.

---

**A note**

Everything floats for a while.
The trick is to be watching
when it does.`,
  },
];

const COMMENTS = [
  { post: 0, author: 'jonas', body: 'I read this on a train and then sat still for ten minutes. The line about attention being mine to spend is going in my notebook.' },
  { post: 0, author: 'lena', body: 'The quiet filling up instead of staying empty. Yes. That is exactly the feeling I could never name.' },
  { post: 0, author: 'priya', replyTo: 0, body: 'Same. I have been trying a phone-free first hour and this is the best argument for it I have read.' },
  { post: 1, author: 'arjun', body: 'Six hours is the correct length for that journey. The flight is a rumour of travel.' },
  { post: 1, author: 'mira', body: 'Stations with names like small promises. I have been thinking about that all week.' },
  { post: 2, author: 'mira', body: 'The three questions are good. I would add a fourth: does it still work when the internet is down?' },
  { post: 2, author: 'arjun', body: 'I adopted a task app last month and have already forgotten why. This is timely and slightly embarrassing.' },
  { post: 2, author: 'lena', replyTo: 3, body: 'That fourth question would rule out most of what I use, which is probably the point.' },
  { post: 3, author: 'jonas', body: 'The dog in the middle of the road, and nobody honking. That is a whole essay on its own.' },
  { post: 3, author: 'priya', body: 'I keep meaning to take a trip like this and keep scheduling things instead.' },
  { post: 4, author: 'arjun', body: 'Read the whole project on a Sunday. I am going to steal that rule.' },
  { post: 4, author: 'mira', body: 'The rest is weather. Good line to end on.' },
  { post: 5, author: 'arjun', body: 'I made this with a rye flour and it was denser than a brick. Still ate it.' },
  { post: 5, author: 'priya', body: 'The letters while the dough rises might be the best part of this piece.' },
  { post: 6, author: 'lena', body: 'Witnesses, not clutter. I will be thinking about that when I next try to throw something away.' },
  { post: 7, author: 'jonas', body: 'You can want it to be different and still let it take the time it takes. I needed this today.' },
  { post: 7, author: 'priya', body: 'Practising badly is the only kind of practising there is.' },
  { post: 8, author: 'mira', body: 'The best route I have ever taken. Lovely ending.' },
  { post: 9, author: 'lena', body: 'The quiet machine is a good name for the thing I want all software to be.' },
  { post: 10, author: 'arjun', body: 'More oil than feels reasonable is correct for onions. Trust the process.' },
  { post: 11, author: 'jonas', body: 'Everything floats for a while. I will be carrying that one around.' },
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function main() {
  console.log(`Seeding scribbl (dev data) into ${db.dialect}…`);
  await db.ready();

  if (db.dialect === 'postgres') {
    await db.exec('TRUNCATE comments, posts, users, sessions RESTART IDENTITY CASCADE');
  } else {
    await db.exec('DELETE FROM comments; DELETE FROM posts; DELETE FROM users; DELETE FROM sessions;');
    await db.exec("DELETE FROM sqlite_sequence WHERE name IN ('comments','posts','users');");
  }

  const hash = bcrypt.hashSync(PASSWORD, config.bcryptRounds);
  const ids = {};
  for (const author of AUTHORS) {
    ids[author.username] = await db.insert(
      'INSERT INTO users (username, name, email, password_hash, bio, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [author.username, author.name, author.email, hash, author.bio, db.now()]);
  }

  const postIds = [];
  for (const post of POSTS) {
    const when = db.now(-post.daysAgo * DAY);
    postIds.push(await db.insert(`
      INSERT INTO posts (user_id, slug, title, dek, category, body_md, status, featured, published_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?)`,
    [ids[post.author], slugify(post.title), post.title, post.dek, post.category, post.body,
      post.featured || 0, when, when, when]));
  }

  const commentIds = {};
  for (const [index, comment] of COMMENTS.entries()) {
    const parentId = comment.replyTo !== undefined ? commentIds[comment.replyTo] : null;
    commentIds[index] = await db.insert(
      'INSERT INTO comments (post_id, user_id, parent_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
      [postIds[comment.post], ids[comment.author], parentId, comment.body, db.now(-index * HOUR)]);
  }

  // One private draft, so the drafts page has something to show.
  const draftBody = `The notebook is not for keeping the day. It is for noticing it while it happens.

I have kept one for eleven years. Some are full. Some have three pages and a train ticket. The good ones are not the neat ones.

## A practice, not a system

No index. No tags. No colour code. The only rule is that it stays open on the table, so that the writing of a sentence is easier than the not writing of it.

> A notebook is a place to think badly, before you think well.

I will finish this when I know what it is about. Which may take a while, and that is allowed.`;

  await db.run(`
    INSERT INTO posts (user_id, slug, title, dek, category, body_md, status, featured, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'Essays', ?, 'draft', 0, ?, ?)`,
  [ids.mira, slugify('On Keeping a Notebook'), 'On Keeping a Notebook',
    'A few notes on the small, unindexed habit that holds my days together.', draftBody,
    db.now(-DAY), db.now(-2 * HOUR)]);

  console.log(`Seeded ${AUTHORS.length} authors, ${POSTS.length} published notes, 1 draft, ${COMMENTS.length} comments.`);
  console.log(`Sign in with mira@example.com and the password ${PASSWORD} (dev only).`);
  await db.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
