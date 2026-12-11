/**
 * src/services/markdown.js
 * Markdown in, safe HTML out.
 * marked turns the text into HTML; sanitize-html removes anything risky.
 * Raw user HTML is never trusted.
 */
const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

marked.setOptions({ gfm: true, breaks: false, headerIds: false, mangle: false });

const SANITIZE_OPTIONS = {
  allowedTags: [
    'p', 'br', 'hr', 'em', 'strong', 'del', 'blockquote', 'ul', 'ol', 'li',
    'h1', 'h2', 'h3', 'h4', 'a', 'img', 'figure', 'figcaption', 'pre', 'code',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'title', 'loading'],
    code: ['class'],
    th: ['align'],
    td: ['align'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
    img: (tagName, attribs) => {
      // Keep only local uploads and https images. No data: URLs.
      const src = String(attribs.src || '');
      const ok = /^\/uploads\/[a-z0-9._-]+$/i.test(src) || /^https:\/\//i.test(src);
      if (!ok) return { tagName: 'span', text: attribs.alt || '' };
      return {
        tagName: 'img',
        attribs: { src, alt: attribs.alt || '', loading: 'lazy' },
      };
    },
  },
  disallowedTagsMode: 'discard',
};

/** Render Markdown to sanitized HTML. */
function renderMarkdown(source) {
  const html = marked.parse(String(source || ''));
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

/** Plain text, used for comment previews and meta tags. */
function stripHtml(html) {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();
}

module.exports = { renderMarkdown, stripHtml, SANITIZE_OPTIONS };
