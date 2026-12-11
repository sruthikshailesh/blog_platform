/**
 * src/middleware/auth.js
 * Page guards redirect to /signin. API guards return 401 JSON.
 */

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  const nextUrl = encodeURIComponent(req.originalUrl || '/');
  return res.redirect(`/signin?next=${nextUrl}`);
}

function requireAuthApi(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to do that.' } });
}

/** Only the owner may touch a post. Used by the write page. */
function requireOwner(getPost) {
  return async (req, res, next) => {
    const post = await getPost(req);
    if (!post) {
      return res.status(404).render('error', { status: 404, message: 'That note does not exist.' });
    }
    if (post.user_id !== req.user.id) {
      return res.status(403).render('error', { status: 403, message: 'This note belongs to someone else.' });
    }
    req.post = post;
    return next();
  };
}

module.exports = { requireAuth, requireAuthApi, requireOwner };
