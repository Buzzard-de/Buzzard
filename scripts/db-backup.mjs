#!/usr/bin/env node
/**
 * Part 13 — Production-safe SQLite backup with metadata sidecar
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverRequire = createRequire(path.join(root, "server", "package.json"));

function loadSqlite() {
  try {
    return serverRequire("better-sqlite3");
  } catch {
    return require("better-sqlite3");
  }
}
const dbPath = process.env.BUZZARD_DB_PATH
  ? path.resolve(process.env.BUZZARD_DB_PATH)
  : path.join(root, "server", "data", "buzzard.db");
const backupDir = process.env.BUZZARD_BACKUP_DIR
  ? path.resolve(process.env.BUZZARD_BACKUP_DIR)
  : path.join(root, "server", "data", "backups");

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const stamp = `${new Date().toISOString().replace(/[:.]/g, "-")}-${crypto.randomBytes(4).toString("hex")}`;
const target = path.join(backupDir, `buzzard-${stamp}.db`);
const metaPath = `${target}.meta.json`;
const partial = `${target}.partial`;

if (fs.existsSync(target) || fs.existsSync(metaPath)) {
  console.error(`Refusing to overwrite backup: ${target}`);
  process.exit(1);
}

let integrityCheck = "skipped";
try {
  fs.copyFileSync(dbPath, partial);
  const Database = loadSqlite();
  const backupDb = new Database(partial, { readonly: true });
  const row = backupDb.prepare("PRAGMA integrity_check").get();
  integrityCheck = row?.integrity_check || "unknown";
  backupDb.close();
} catch (err) {
  integrityCheck = `error:${err.message}`;
}

if (integrityCheck !== "ok") {
  fs.rmSync(partial, { force: true });
  console.log(JSON.stringify({
    ok: false,
    code: "BACKUP_INTEGRITY_FAILED",
    sourcePath: dbPath,
    integrityCheck,
  }));
  process.exit(1);
}

try {
  fs.renameSync(partial, target);
} catch (err) {
  fs.rmSync(partial, { force: true });
  console.error(err.message);
  process.exit(1);
}
const stat = fs.statSync(target);
const meta = {
  timestamp: new Date().toISOString(),
  sourcePath: dbPath,
  backupPath: target,
  sizeBytes: stat.size,
  integrityCheck,
  success: true,
  environment: process.env.NODE_ENV || "development",
};

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
console.log(JSON.stringify({ ok: true, backup: target, meta }, null, 2));
process.exit(0);
