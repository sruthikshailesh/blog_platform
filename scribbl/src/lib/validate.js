/**
 * src/lib/validate.js
 * zod schemas for every write route.
 */
const { z } = require('zod');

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

const postPatchSchema = z.object({
  title: z.string().max(160, 'Keep the title under 160 characters.').optional(),
  dek: z.string().max(300, 'Keep the dek under 300 characters.').optional(),
  category: z.enum(CATEGORIES).optional(),
  body_md: z.string().max(120000, 'That note is too long.').optional(),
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
  CATEGORIES, signupSchema, loginSchema, postPatchSchema, publishSchema,
  commentSchema, profileSchema, passwordSchema, deleteAccountSchema,
};
