/**
 * src/lib/text.js
 * Small text helpers: reading time, excerpt, initials, dates.
 */

/** Count words in a Markdown string. */
function wordCount(markdown) {
  const text = String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[#>*_`~-]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean);
  return words.length;
}

/** 220 words per minute, rounded up, minimum 1. */
function readingTime(markdown) {
  return Math.max(1, Math.ceil(wordCount(markdown) / 220));
}

/** Plain text from Markdown, for excerpts and meta descriptions. */
function plainText(markdown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A short excerpt: the deck if there is one, else the first words of the body. */
function excerpt(dek, markdown, length = 160) {
  const source = (dek || '').trim() || plainText(markdown);
  if (source.length <= length) return source;
  return source.slice(0, length).replace(/\s+\S*$/, '') + '…';
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** "March 4, 2026" */
function formatDate(value) {
  if (!value) return '';
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) return '';
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** "3 minutes ago", "yesterday", "in March". Comment times stay soft. */
function relativeTime(value) {
  if (!value) return '';
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDate(value);
}

module.exports = { wordCount, readingTime, plainText, excerpt, initials, formatDate, relativeTime };
