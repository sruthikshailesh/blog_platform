-- ============================================================
-- schema.pg.sql — scribbl on Postgres (Neon on Vercel)
-- Mirrors schema.sql. Applied on first request (see src/db.js).
-- Every statement is safe to run again.
-- Timestamps stay TEXT "YYYY-MM-DD HH:MM:SS" (UTC) to match SQLite.
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT   NOT NULL,
  name          TEXT   NOT NULL,
  email         TEXT   NOT NULL,
  password_hash TEXT   NOT NULL,
  bio           TEXT   NOT NULL DEFAULT '',
  created_at    TEXT   NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);
-- Case-insensitive uniqueness, like COLLATE NOCASE in SQLite.
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS posts (
  id           SERIAL  PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug         TEXT    NOT NULL UNIQUE,
  title        TEXT    NOT NULL DEFAULT '',
  dek          TEXT    NOT NULL DEFAULT '',
  category     TEXT    NOT NULL DEFAULT 'Essays',
  body_md      TEXT    NOT NULL DEFAULT '',
  cover_path   TEXT,
  layout       TEXT    NOT NULL DEFAULT 'plain' CHECK (layout IN ('plain', 'scrapbook')),
  paper        TEXT    NOT NULL DEFAULT 'lined',
  collage      TEXT    NOT NULL DEFAULT '[]',
  status       TEXT    NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  featured     INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at   TEXT    NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  updated_at   TEXT    NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL  PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id  INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  body       TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  sid     TEXT   PRIMARY KEY,
  sess    TEXT   NOT NULL,
  expires BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_status_published ON posts (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts (user_id);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires);
