/**
 * src/routes/api-users.js
 * Public profile data: no follower counts, no email.
 */
const express = require('express');
const users = require('../services/users');
const posts = require('../services/posts');
const { apiError } = require('../middleware/errors');

const router = express.Router();

router.get('/:username', async (req, res) => {
  const person = await users.byUsername(req.params.username);
  if (!person) return apiError(res, 404, 'NOT_FOUND', 'No writer by that name.');

  return res.json({
    user: { username: person.username, name: person.name, bio: person.bio, created_at: person.created_at },
    posts: (await posts.listByUser(person.id)).map((post) => ({
      slug: post.slug, title: post.title, category: post.category,
      published_at: post.published_at, read_minutes: post.read_minutes,
    })),
  });
});

module.exports = router;
