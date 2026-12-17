import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TEMP_ROOT = path.resolve(os.tmpdir());
const tracked = new Set();
const PASSTHROUGH = ["PATH", "HOME", "USER", "TMPDIR", "TMP", "TEMP", "LANG", "LC_ALL", "LD_LIBRARY_PATH", "SYSTEMROOT", "WINDIR"];
const BLOCKED_ENV = /(SECRET|PASSWORD|CREDENTIAL|API_KEY|_KEY|_TOKEN|_HOOK)$/i;
let exitHooked = false;

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function hookExitCleanup() {
  if (exitHooked) return;
  exitHooked = true;
  process.on("exit", () => {
    for (const filePath of [...tracked]) {
      try {
        removeIsolatedDatabase(filePath);
      } catch {
        // The test runner has already finished. afterAll reports cleanup failures.
      }
    }
  });
}

export function assertSafeTestDatabasePath(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  const portable = resolved.split(path.sep).join("/");
  if (!resolved || resolved === TEMP_ROOT) throw coded("TEMP_DB_REQUIRED");
  if (resolved === "/var/data" || resolved.startsWith("/var/data/")) throw coded("LIVE_DB_FORBIDDEN");
  if (portable.endsWith("/server/data/buzzard.db")) throw coded("LIVE_DB_FORBIDDEN");
  if (!resolved.startsWith(`${TEMP_ROOT}${path.sep}`)) throw coded("TEMP_DB_REQUIRED");
  const parent = path.dirname(resolved);
  if (fs.existsSync(parent)) {
    const realParent = fs.realpathSync(parent);
    const realTemp = fs.realpathSync(TEMP_ROOT);
    if (realParent === "/var/data" || realParent.startsWith("/var/data/")) throw coded("LIVE_DB_FORBIDDEN");
    if (realParent !== realTemp && !realParent.startsWith(`${realTemp}${path.sep}`)) throw coded("LIVE_DB_FORBIDDEN");
  }
  return resolved;
}

function assertOwnedTempDirectory(directory) {
  const resolved = path.resolve(directory);
  if (path.dirname(resolved) !== TEMP_ROOT) throw coded("TEMP_DB_REQUIRED");
  if (!path.basename(resolved).startsWith("buzzard-")) throw coded("TEMP_DB_REQUIRED");
  return resolved;
}

export function lockSalesForTests() {
  if (process.env.BUZZARD_SALES_ENABLED === "1") throw coded("SALES_LOCK_REQUIRED");
  process.env.BUZZARD_SALES_ENABLED = "0";
}

export function createIsolatedDatabasePath(label) {
  hookExitCleanup();
  const safeLabel = String(label || "test").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 48) || "test";
  const directory = fs.mkdtempSync(path.join(TEMP_ROOT, `buzzard-${safeLabel}-`));
  const filePath = assertSafeTestDatabasePath(path.join(directory, `${safeLabel}.db`));
  assertOwnedTempDirectory(path.dirname(filePath));
  tracked.add(filePath);
  return filePath;
}

export function armIsolatedDatabase(filePath) {
  lockSalesForTests();
  const resolved = assertSafeTestDatabasePath(filePath);
  process.env.BUZZARD_DB_PATH = resolved;
  return resolved;
}

export function loadIsolatedBuzzardDatabase(require, label) {
  const filePath = armIsolatedDatabase(createIsolatedDatabasePath(label));
  for (const key of Object.keys(require.cache)) {
    const normalized = key.split(path.sep).join("/");
    if (normalized.includes("/server/lib/") || normalized.includes("/server/core/")) delete require.cache[key];
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const opened = require(path.join(root, "server", "lib", "db.js"));
  if (path.resolve(opened.dbPath) !== filePath) {
    throw new Error(`ISOLATED_DB_MISMATCH: opened ${opened.dbPath} expected ${filePath}`);
  }
  return { db: opened.db, dbPath: filePath };
}

export function isolatedProcessEnv(extra = {}) {
  lockSalesForTests();
  const env = { BUZZARD_SALES_ENABLED: "0" };
  for (const key of PASSTHROUGH) {
    if (process.env[key]) env[key] = process.env[key];
  }
  for (const [key, value] of Object.entries(extra)) {
    if (BLOCKED_ENV.test(key)) throw coded("SECRET_FORWARDING_FORBIDDEN");
    env[key] = value;
  }
  env.BUZZARD_SALES_ENABLED = "0";
  return env;
}

export function isolatedChildEnv(filePath, extra = {}) {
  const resolved = assertSafeTestDatabasePath(filePath);
  const env = isolatedProcessEnv(extra);
  env.BUZZARD_DB_PATH = resolved;
  env.BUZZARD_SALES_ENABLED = "0";
  return env;
}

export function clearIsolatedDatabase(filePath, fsImpl = fs) {
  const resolved = assertSafeTestDatabasePath(filePath);
  assertOwnedTempDirectory(path.dirname(resolved));
  const failures = [];
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${resolved}${suffix}`;
    try {
      if (fsImpl.existsSync(file)) fsImpl.rmSync(file, { force: true });
    } catch (error) {
      failures.push(`${file}: ${error.message}`);
    }
  }
  if (failures.length) throw new Error(`TEMP_DB_CLEANUP_FAILED: ${failures.join("; ")}`);
}

export function removeIsolatedDatabase(filePath, fsImpl = fs) {
  const resolved = assertSafeTestDatabasePath(filePath);
  const directory = assertOwnedTempDirectory(path.dirname(resolved));
  try {
    fsImpl.rmSync(directory, { recursive: true, force: true });
  } catch (error) {
    throw new Error(`TEMP_DB_CLEANUP_FAILED: ${directory}: ${error.message}`);
  }
  if (fsImpl.existsSync(directory) || fsImpl.existsSync(resolved)) {
    throw new Error(`TEMP_DB_CLEANUP_FAILED: ${resolved} still exists`);
  }
  tracked.delete(resolved);
}

export function releaseIsolatedDatabase(db, filePath) {
  const failures = [];
  try {
    if (db && typeof db.close === "function") db.close();
  } catch (error) {
    failures.push(`close ${filePath}: ${error.message}`);
  }
  try {
    removeIsolatedDatabase(filePath);
  } catch (error) {
    failures.push(error.message);
  }
  if (failures.length) throw new Error(`TEMP_DB_CLEANUP_FAILED: ${failures.join("; ")}`);
}

export function removeTrackedDatabases() {
  const failures = [];
  for (const filePath of [...tracked]) {
    try {
      removeIsolatedDatabase(filePath);
    } catch (error) {
      failures.push(error.message);
    }
  }
  if (failures.length) throw new Error(failures.join("; "));
}
