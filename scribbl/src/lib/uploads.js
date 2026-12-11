/**
 * src/lib/uploads.js
 * Images (covers and scrapbook photos): jpg, png or webp, max 2MB.
 * The type is checked from the first bytes of the file, not the file name.
 * Saved to Vercel Blob when BLOB_READ_WRITE_TOKEN is set, else to disk.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../config');

const SIGNATURES = [
  { ext: 'jpg', test: (buf) => buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff },
  { ext: 'png', test: (buf) => buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'webp', test: (buf) => buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP' },
];

class UploadError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.code = 'BAD_UPLOAD';
  }
}

/** Detect the image type from the bytes. Returns "jpg" | "png" | "webp" or null. */
function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  for (const signature of SIGNATURES) {
    if (signature.test(buffer)) return signature.ext;
  }
  return null;
}

const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/**
 * Save an image with a random name. Returns its URL:
 * "https://<store>.public.blob.vercel-storage.com/uploads/<name>" on Vercel,
 * "/uploads/<name>" locally.
 */
async function saveImage(buffer) {
  if (!buffer || buffer.length === 0) throw new UploadError('Choose an image first.');
  if (buffer.length > config.maxUploadBytes) throw new UploadError('The image must be 2MB or smaller.');

  const type = detectImageType(buffer);
  if (!type) throw new UploadError('Use a JPG, PNG or WebP image.');

  const name = `${crypto.randomBytes(12).toString('hex')}.${type}`;

  if (config.blobToken) {
    const { put } = require('@vercel/blob');
    const blob = await put(`uploads/${name}`, buffer, {
      access: 'public', contentType: MIME[type], addRandomSuffix: false, token: config.blobToken,
    });
    return blob.url;
  }

  fs.mkdirSync(config.uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(config.uploadsDir, name), buffer);
  return `/uploads/${name}`;
}

/** Is this a URL that saveImage could have returned? */
function isImageUrl(value) {
  return /^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(value)
    || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(value);
}

/** Remove a saved cover. Missing files are fine. */
function removeImage(urlPath) {
  if (!urlPath) return;
  if (config.blobToken && /^https:\/\//.test(urlPath) && isImageUrl(urlPath)) {
    const { del } = require('@vercel/blob');
    del(urlPath, { token: config.blobToken }).catch(() => {});
    return;
  }
  if (!urlPath.startsWith('/uploads/')) return;
  const file = path.join(config.uploadsDir, path.basename(urlPath));
  fs.rm(file, { force: true }, () => {});
}

module.exports = { detectImageType, saveImage, removeImage, isImageUrl, UploadError };
