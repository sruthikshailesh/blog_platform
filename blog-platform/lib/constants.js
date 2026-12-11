/**
 * lib/constants.js
 * Values that must match between the feed, the editor and the schema.
 */
const CATEGORIES = ['All', 'Essays', 'Travel', 'Tech', 'Daily life'];
const POST_CATEGORIES = CATEGORIES.filter((name) => name !== 'All');
const TEMPLATES = ['normal', 'scrapbook']; // scrapbook arrives in phase 2

module.exports = { CATEGORIES, POST_CATEGORIES, TEMPLATES };
