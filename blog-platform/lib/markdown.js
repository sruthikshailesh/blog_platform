/**
 * lib/markdown.js
 * A small Markdown renderer for post bodies.
 *
 * Safety rule: the raw text is escaped first. Then we add our own tags.
 * So user text can never inject HTML. Links and image sources must start
 * with http://, https:// or /uploads/ — anything else is dropped.
 *
 * Supported: # / ## / ### headings, > quotes, ![alt](src) images,
 * **bold**, *italic*, blank-line paragraphs.
 */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  const value = String(url || '').trim();
  if (/^https?:\/\//i.test(value) || value.startsWith('/uploads/')) return value;
  return null;
}

/** Inline marks, applied after escaping. */
function inline(text) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
}

const IMAGE_RE = /^!\[(.*?)\]\((\S+?)\)\s*$/;

function imageTag(alt, src) {
  const url = safeUrl(src);
  if (!url) return '';
  return `<figure class="inline-image"><img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" />` +
    (alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : '') + '</figure>';
}

function renderMarkdown(source) {
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let paragraph = [];
  let quote = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    out.push(`<p>${inline(paragraph.map(escapeHtml).join(' '))}</p>`);
    paragraph = [];
  }

  function flushQuote() {
    if (!quote.length) return;
    out.push(`<blockquote><p>${inline(quote.map(escapeHtml).join(' '))}</p></blockquote>`);
    quote = [];
  }

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (!line.trim()) {
      flushParagraph();
      flushQuote();
      continue;
    }

    const image = line.match(IMAGE_RE);
    if (image) {
      flushParagraph();
      flushQuote();
      out.push(imageTag(image[1], image[2]));
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushQuote();
      const level = heading[1].length === 3 ? 'h3' : 'h2';
      out.push(`<${level}>${inline(escapeHtml(heading[2]))}</${level}>`);
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph();
      quote.push(line.replace(/^>\s?/, ''));
      continue;
    }

    flushQuote();
    paragraph.push(line);
  }

  flushParagraph();
  flushQuote();
  return out.join('\n');
}

module.exports = { renderMarkdown, escapeHtml };
