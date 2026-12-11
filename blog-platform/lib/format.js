/**
 * lib/format.js
 * Small helpers shared by the routes and the EJS views.
 */

/** "2026-03-02 10:00:00" -> "March 2, 2026" */
function formatDate(value) {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T') + (String(value).length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** "Mira Sol" -> "MS" */
function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

/** Strip Markdown marks so an excerpt is plain text. */
function plainText(markdown) {
  return String(markdown || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 200 words per minute, at least one minute. */
function readMinutes(markdown) {
  const words = plainText(markdown).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** A short excerpt from the body when the writer leaves the field empty. */
function makeExcerpt(markdown, max = 160) {
  const text = plainText(markdown);
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

/** Turn a title into a URL slug. */
function slugify(title) {
  return String(title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 70) || 'post';
}

module.exports = { formatDate, initials, plainText, readMinutes, makeExcerpt, slugify };
