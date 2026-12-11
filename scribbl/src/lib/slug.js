/**
 * src/lib/slug.js
 * Slugs come from the title: lowercase, hyphens, no punctuation.
 * A clashing slug gets a numeric suffix: slow-mornings, slow-mornings-2, ...
 */

function slugify(title) {
  const base = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return base || 'untitled';
}

/**
 * Make a slug unique. `taken` is a function the caller supplies
 * (so this stays usable in tests without a database). It may be async.
 */
async function uniqueSlug(base, taken, ignoreId = null) {
  let slug = base;
  let n = 1;
  while (await taken(slug, ignoreId)) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}

module.exports = { slugify, uniqueSlug };
