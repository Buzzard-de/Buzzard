/**
 * Consistent SQLite snapshot via Python's sqlite3 backup API.
 * Refuses the known live service paths. Does not delete or rewrite the source.
 */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const BLOCKED_SOURCES = new Set([
  "/var/data/buzzard.db",
  "/tmp/buzzard_orchestrator.db",
  "/tmp/buzzard_guardian.sqlite3",
]);

function assertCopyAllowed(sourcePath) {
  const resolved = path.resolve(sourcePath);
  if (BLOCKED_SOURCES.has(resolved)) {
    const error = new Error("Refusing to read a known live service database from this helper");
    error.code = "LIVE_PATH_BLOCKED";
    throw error;
  }
}

function backupDatabase(sourcePath, destinationPath) {
  assertCopyAllowed(sourcePath);
  if (!fs.existsSync(sourcePath)) {
    const error = new Error("Source database is missing");
    error.code = "SOURCE_MISSING";
    throw error;
  }
  fs.mkdirSync(path.dirname(path.resolve(destinationPath)), { recursive: true });
  const script = [
    "import sqlite3, sys",
    "src = sqlite3.connect(sys.argv[1])",
    "dst = sqlite3.connect(sys.argv[2])",
    "src.backup(dst)",
    "dst.close()",
    "src.close()",
  ].join("\n");
  const result = spawnSync("python3", ["-c", script, sourcePath, destinationPath], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    const error = new Error(result.stderr || "SQLite backup failed");
    error.code = "BACKUP_FAILED";
    throw error;
  }
  return { sourcePath, destinationPath, method: "sqlite3.Connection.backup" };
}

function integrityCheck(databasePath) {
  const script = [
    "import sqlite3, sys",
    "con = sqlite3.connect(sys.argv[1])",
    "row = con.execute('PRAGMA integrity_check').fetchone()",
    "print(row[0] if row else '')",
    "con.close()",
  ].join("\n");
  const result = spawnSync("python3", ["-c", script, databasePath], { encoding: "utf8" });
  if (result.status !== 0) {
    const error = new Error(result.stderr || "integrity_check failed");
    error.code = "INTEGRITY_FAILED";
    throw error;
  }
  return result.stdout.trim();
}

module.exports = { backupDatabase, integrityCheck, BLOCKED_SOURCES };
