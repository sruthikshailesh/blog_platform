/**
 * src/lib/covers.js
 * When a post has no cover image we draw a soft shape from its category.
 * The values feed CSS custom properties in the views.
 */
const PALETTES = {
  Essays: { a: '#F1E6D9', b: '#E3CFBA', c: '#DDBFA5' },
  Travel: { a: '#E9D8C3', b: '#CDB59B', c: '#BFA488' },
  Tech: { a: '#F4EBE0', b: '#E6D2BE', c: '#D7B9A0' },
  Food: { a: '#F2E6D6', b: '#E0C7AE', c: '#CDB095' },
  Poetry: { a: '#EFE3D3', b: '#D9BFA4', c: '#C8AC91' },
  Notes: { a: '#F3E8DC', b: '#DCC3A8', c: '#C9A88E' },
};

const FALLBACK = PALETTES.Essays;

function coverStyle(category) {
  const p = PALETTES[category] || FALLBACK;
  return `--a:${p.a};--b:${p.b};--c:${p.c};`;
}

module.exports = { PALETTES, coverStyle };
