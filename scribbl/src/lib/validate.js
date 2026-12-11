/**
 * src/lib/validate.js
 * zod schemas for every write route.
 */
const { z } = require('zod');
const { isImageUrl } = require('./uploads');

const username = z.string().trim().min(3, 'Use 3 to 20 characters.').max(20, 'Use 3 to 20 characters.')
  .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers and underscores only.');

const password = z.string().min(8, 'Use at least 8 characters.').max(200, 'That password is too long.');

const name = z.string().trim().min(2, 'Tell us your name.').max(60, 'Keep the name under 60 characters.');

const signupSchema = z.object({
  name,
  username,
  email: z.string().trim().toLowerCase().email('Use a valid email address.').max(160),
  password,
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username.'),
  password: z.string().min(1, 'Enter your password.'),
  remember: z.boolean().optional().default(false),
});

const CATEGORIES = ['Essays', 'Travel', 'Tech', 'Food', 'Poetry', 'Notes'];

const LAYOUTS = ['plain', 'scrapbook'];
const PAPERS = ['lined', 'grid', 'dots', 'kraft', 'blank'];
const COLLAGE_KINDS = ['photo', 'tape', 'pin', 'label', 'note', 'sticker'];
// Every look an item can take. The renderer only ever prints these words.
const COLLAGE_STYLES = [
  'polaroid', 'plain', 'torn',                       // photo
  'pink', 'mint', 'lilac', 'kraft', 'check', 'dots', // tape
  'red', 'blue', 'yellow',                           // pin
  'ransom', 'tag', 'type',                           // label
  'lemon', 'blush', 'sky', 'lined',                  // note
  'star', 'heart', 'flower', 'button', 'sparkle', 'dice', 'vinyl', 'bow', // sticker
];
const MAX_COLLAGE_ITEMS = 40;

const collageItem = z.object({
  id: z.string().regex(/^[a-z0-9]{1,24}$/i),
  kind: z.enum(COLLAGE_KINDS),
  style: z.enum(COLLAGE_STYLES),
  x: z.number().min(-20).max(100),      // left edge, % of page width
  y: z.number().min(-20).max(600),      // top edge, % of page width
  w: z.number().min(3).max(100),        // width, % of page width
  a: z.number().min(0.1).max(4).optional(), // photo height / width
  r: z.number().min(-60).max(60),       // rotation, degrees
  z: z.number().int().min(0).max(999),
  src: z.string().max(300).refine(isImageUrl, 'Photos must be uploaded here.').optional(),
  caption: z.string().max(60).optional(),
  text: z.string().max(80).optional(),
}).strict();

const postPatchSchema = z.object({
  title: z.string().max(160, 'Keep the title under 160 characters.').optional(),
  dek: z.string().max(300, 'Keep the dek under 300 characters.').optional(),
  category: z.enum(CATEGORIES).optional(),
  body_md: z.string().max(120000, 'That note is too long.').optional(),
  layout: z.enum(LAYOUTS).optional(),
  paper: z.enum(PAPERS).optional(),
  collage: z.array(collageItem).max(MAX_COLLAGE_ITEMS, 'A page holds up to 40 pieces.').optional(),
}).strict();

const publishSchema = z.object({
  category: z.enum(CATEGORIES).optional(),
  title: z.string().max(160).optional(),
});

const commentSchema = z.object({
  body: z.string().trim().min(1, 'Write a short note first.').max(1000, 'Keep the note under 1000 characters.'),
  parent_id: z.number().int().positive().nullable().optional(),
});

const profileSchema = z.object({
  name: name.optional(),
  bio: z.string().trim().max(400, 'Keep the bio under 400 characters.').optional(),
  username: username.optional(),
});

const passwordSchema = z.object({
  current_password: z.string().min(1, 'Enter your current password.'),
  new_password: password,
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password to confirm.'),
});

module.exports = {
  LAYOUTS, PAPERS, COLLAGE_KINDS, COLLAGE_STYLES, MAX_COLLAGE_ITEMS, collageItem,
  CATEGORIES, signupSchema, loginSchema, postPatchSchema, publishSchema,
  commentSchema, profileSchema, passwordSchema, deleteAccountSchema,
};
