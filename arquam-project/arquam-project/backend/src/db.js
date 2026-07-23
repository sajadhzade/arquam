// src/db.js
// Uses Node's built-in SQLite (node:sqlite) — no external dependency needed.
// Requires Node.js 22.5+ (ships as an experimental module; a startup
// warning about that is normal and can be ignored).
'use strict';

const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'arquam.db');

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    phone         TEXT,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK(role IN ('admin','architect','customer')) DEFAULT 'customer',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    architect_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    project_type  TEXT,
    area          REAL,
    budget        TEXT,
    message       TEXT,
    status        TEXT NOT NULL CHECK(status IN ('new','in_review','assigned','in_progress','done','cancelled')) DEFAULT 'new',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_projects_customer ON projects(customer_id);
  CREATE INDEX IF NOT EXISTS idx_projects_architect ON projects(architect_id);
`);

module.exports = db;
