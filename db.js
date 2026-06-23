'use strict';

const Database = require('better-sqlite3');
const path = require('path');

// Store the database file in the project root so Replit persists it across
// restarts. In production you would swap this for a real database connection.
const DB_PATH = path.join(__dirname, 'app.db');

const db = new Database(DB_PATH);

// WAL mode gives dramatically better concurrent read performance.
// For a single-process app this rarely matters, but it is a good habit.
db.pragma('journal_mode = WAL');

// Create tables only if they do not already exist, so re-runs are safe.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    email     TEXT    NOT NULL UNIQUE,
    password  TEXT    NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS projects (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT    NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

module.exports = db;
