/**
 * src/lib/collage.js
 * Helpers for the scrapbook page layout. Item positions are stored in
 * "% of page width" so a page keeps its shape at any size.
 * public/assets/scrapbook.js mirrors itemRatio() and pageHeight().
 */

/** Height of an item as a fraction of its width. */
function itemRatio(item) {
  switch (item.kind) {
    case 'photo': {
      const a = Number(item.a) || 1;
      return item.style === 'polaroid' ? a * 0.88 + 0.3 : a;
    }
    case 'tape': return 0.3;
    case 'pin': return 1.25;
    case 'label': return 0.34;
    case 'note': return 0.9;
    default: return 1; // stickers
  }
}

/** How tall the page must be (in % of its width) to hold every item. */
function pageHeight(items) {
  let bottom = 0;
  for (const item of items || []) {
    bottom = Math.max(bottom, Number(item.y) + Number(item.w) * itemRatio(item));
  }
  return bottom ? Math.ceil(bottom + 4) : 0;
}

/** Inline style for one item. Every value is a number from the validator. */
function itemStyle(item) {
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  return `left:${n(item.x, 0)}cqw;top:${n(item.y, 0)}cqw;width:${n(item.w, 20)}cqw;`
    + `--r:${n(item.r, 0)}deg;z-index:${Math.round(n(item.z, 1))};`
    + (item.kind === 'photo' ? `--a:${n(item.a, 1)};` : '');
}

/** Order items back to front. */
function sorted(items) {
  return [...(items || [])].sort((a, b) => (a.z || 0) - (b.z || 0));
}

module.exports = { itemRatio, pageHeight, itemStyle, sorted };
