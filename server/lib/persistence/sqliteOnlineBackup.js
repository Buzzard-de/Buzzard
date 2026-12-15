/**
 * Consistent SQLite snapshot via Python's sqlite3 backup API.
 * Refuses the known live service paths. Does not delete or rewrite the source.
 */
const { spawnSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const BLOCKED_SOURCES = new Set([
  "/var/data/buzzard.db",
  "/tmp/buzzard_orchestrator.db",
  "/tmp/buzzard_guardian.sqlite3",
]);

const BLOCKED_DIRECTORIES = new Set(["/var/data/backups", "/tmp/guardian_backups"]);

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function runPython(script, args) {
  const result = spawnSync("python3", ["-c", script, ...args], { encoding: "utf8" });
  if (result.status !== 0) {
    const error = new Error((result.stderr || "SQLite helper failed").trim());
    error.code = "SQLITE_HELPER_FAILED";
    throw error;
  }
  return result.stdout.trim();
}

const BACKUP_SCRIPT = [
  "import sqlite3, sys",
  "src = sqlite3.connect(sys.argv[1])",
  "dst = sqlite3.connect(sys.argv[2])",
  "src.backup(dst)",
  "dst.close()",
  "src.close()",
].join("\n");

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
  assertCopyAllowed(destinationPath);
  fs.mkdirSync(path.dirname(path.resolve(destinationPath)), { recursive: true });
  runPython(BACKUP_SCRIPT, [sourcePath, destinationPath]);
  return {
    sourcePath,
    destinationPath,
    method: "sqlite3.Connection.backup",
    walIncluded: true,
    sha256: sha256File(destinationPath),
    integrity: integrityCheck(destinationPath),
  };
}

function restoreDatabase(backupPath, destinationPath) {
  assertCopyAllowed(destinationPath);
  if (!fs.existsSync(backupPath)) {
    const error = new Error("Backup file is missing");
    error.code = "BACKUP_MISSING";
    throw error;
  }
  if (integrityCheck(backupPath) !== "ok") {
    const error = new Error("Backup failed integrity_check");
    error.code = "INTEGRITY_FAILED";
    throw error;
  }
  fs.mkdirSync(path.dirname(path.resolve(destinationPath)), { recursive: true });
  runPython(BACKUP_SCRIPT, [backupPath, destinationPath]);
  const sha256 = sha256File(destinationPath);
  return {
    backupPath,
    destinationPath,
    sha256,
    integrity: integrityCheck(destinationPath),
    sourceRewritten: false,
  };
}

function pruneBackups(directory, { keep = 3 } = {}) {
  const resolved = path.resolve(directory);
  if (BLOCKED_DIRECTORIES.has(resolved) || BLOCKED_SOURCES.has(resolved)) {
    const error = new Error("Refusing to prune a live backup directory");
    error.code = "LIVE_PATH_BLOCKED";
    throw error;
  }
  const files = fs
    .readdirSync(resolved)
    .filter((name) => name.endsWith(".sqlite") || name.endsWith(".sqlite3"))
    .map((name) => {
      const filePath = path.join(resolved, name);
      return { filePath, mtimeMs: fs.statSync(filePath).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  const removed = files.slice(Math.max(0, keep)).map((file) => {
    fs.unlinkSync(file.filePath);
    return file.filePath;
  });
  return { kept: files.slice(0, keep).map((file) => file.filePath), removed };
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

module.exports = {
  backupDatabase,
  restoreDatabase,
  pruneBackups,
  integrityCheck,
  sha256File,
  BLOCKED_SOURCES,
  BLOCKED_DIRECTORIES,
};
