/**
 * Isolated SQLite store for the final completion wave.
 * Never opens buzzard.db or any protected catalog.
 */
const fs = require("fs");
const path = require("path");
const { assertIsolatedPath } = require("./pathGuard");

function loadDatabase() {
  try {
    return require("better-sqlite3");
  } catch {
    return require(path.join(__dirname, "..", "..", "..", "node_modules", "better-sqlite3"));
  }
}

function openIsolatedStore(filePath) {
  const resolved = assertIsolatedPath(filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadDatabase();
  const db = new Database(resolved);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

module.exports = { openIsolatedStore };
