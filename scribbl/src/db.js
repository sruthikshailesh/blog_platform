/**
 * src/db.js
 * One small async database layer with two drivers:
 *   - Postgres when DATABASE_URL is set (Vercel + Neon, or any hosted Postgres)
 *   - SQLite (better-sqlite3) otherwise, for local development and tests
 *
 * Queries are written once, with `?` placeholders and SQLite's
 * datetime('now'). For Postgres they are rewritten on the way out.
 * Timestamps are stored as TEXT "YYYY-MM-DD HH:MM:SS" (UTC) in both.
 *
 *   await db.all(sql, params)    -> rows
 *   await db.get(sql, params)    -> first row or null
 *   await db.run(sql, params)    -> { changes }
 *   await db.insert(sql, params) -> new id   (adds RETURNING id)
 *   await db.ready()             -> schema applied (call once before use)
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');

// Written out in full so Vercel's file tracer bundles both schema files.
const PG_SCHEMA = path.join(__dirname, '..', 'schema.pg.sql');
const SQLITE_SCHEMA = path.join(__dirname, '..', 'schema.sql');
const USE_PG = Boolean(config.databaseUrl);

/** UTC time as SQLite writes it. */
function now(offsetMs = 0) {
  return new Date(Date.now() + offsetMs).toISOString().slice(0, 19).replace('T', ' ');
}

/* ---- Postgres --------------------------------------------------- */
function pgDriver() {
  const { Pool, types } = require('pg');
  // COUNT(*) and other bigints come back as strings by default.
  types.setTypeParser(20, (value) => parseInt(value, 10));

  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 10000,
    ssl: /localhost|127\.0\.0\.1/.test(config.databaseUrl) ? false : { rejectUnauthorized: false },
  });

  const PG_NOW = "to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')";

  function translate(sql) {
    let n = 0;
    return sql
      .replace(/datetime\('now'\)/g, PG_NOW)
      .replace(/\?/g, () => `$${++n}`);
  }

  return {
    dialect: 'postgres',
    async all(sql, params = []) {
      return (await pool.query(translate(sql), params)).rows;
    },
    async run(sql, params = []) {
      return { changes: (await pool.query(translate(sql), params)).rowCount };
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async applySchema() {
      // One statement batch = one transaction. The advisory lock stops two cold
      // starts from creating the same tables at the same moment.
      await pool.query(`SELECT pg_advisory_xact_lock(727274);\n${fs.readFileSync(PG_SCHEMA, 'utf8')}`);
    },
    async close() { await pool.end(); },
  };
}

/* ---- SQLite ----------------------------------------------------- */
function sqliteDriver() {
  const Database = require('better-sqlite3');
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const sqlite = new Database(config.dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  /** Add columns that databases made before the scrapbook layout are missing. */
  function migrate() {
    const have = new Set(sqlite.prepare('PRAGMA table_info(posts)').all().map((c) => c.name));
    const add = {
      layout: "ALTER TABLE posts ADD COLUMN layout TEXT NOT NULL DEFAULT 'plain'",
      paper: "ALTER TABLE posts ADD COLUMN paper TEXT NOT NULL DEFAULT 'lined'",
      collage: "ALTER TABLE posts ADD COLUMN collage TEXT NOT NULL DEFAULT '[]'",
    };
    for (const [column, sql] of Object.entries(add)) {
      if (!have.has(column)) sqlite.exec(sql);
    }
  }

  return {
    dialect: 'sqlite',
    async all(sql, params = []) {
      return sqlite.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      return { changes: sqlite.prepare(sql).run(...params).changes };
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    async applySchema() {
      sqlite.exec(fs.readFileSync(SQLITE_SCHEMA, 'utf8'));
      migrate();
    },
    async close() { sqlite.close(); },
  };
}

/* ---- shared API ------------------------------------------------- */
const driver = USE_PG ? pgDriver() : sqliteDriver();
let readyPromise = null;

const db = {
  dialect: driver.dialect,
  now,

  /** Apply the schema once per process. Every route waits on this. */
  ready() {
    if (!readyPromise) {
      readyPromise = driver.applySchema().catch((error) => {
        readyPromise = null; // let the next request try again
        throw error;
      });
    }
    return readyPromise;
  },

  all: (sql, params) => driver.all(sql, params),
  async get(sql, params) {
    const rows = await driver.all(sql, params);
    return rows[0] || null;
  },
  run: (sql, params) => driver.run(sql, params),
  exec: (sql) => driver.exec(sql),

  /** INSERT and return the new row id. */
  async insert(sql, params) {
    const row = await db.get(`${sql.trim()} RETURNING id`, params);
    return row.id;
  },

  close: () => driver.close(),
};

module.exports = db;
