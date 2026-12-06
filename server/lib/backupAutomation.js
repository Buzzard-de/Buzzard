/**
 * Part 16 — Backup automation service (local persistent path, no external storage required).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { isAutomatedTestProcess } = require("./dbPaths");

const PRODUCTION_BACKUP_ROOT = "/var/data";
const RETENTION_DAYS = Number(process.env.BUZZARD_BACKUP_RETENTION_DAYS) || 14;
const RETENTION_MIN_COUNT = Number(process.env.BUZZARD_BACKUP_MIN_KEEP) || 3;

function isProductionBackupPath(dir) {
  const resolved = path.resolve(String(dir || ""));
  return resolved === PRODUCTION_BACKUP_ROOT || resolved.startsWith(`${PRODUCTION_BACKUP_ROOT}/`);
}

function syntheticBackupDir() {
  const worker = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || String(process.pid);
  const dir = path.join(os.tmpdir(), "buzzard-test-sqlite", `backups-${worker}`);
  if (isProductionBackupPath(dir)) {
    const error = new Error("SYNTHETIC_BACKUP_DIR_IS_PRODUCTION");
    error.code = "SYNTHETIC_BACKUP_DIR_IS_PRODUCTION";
    throw error;
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function selectBackupDir(requested = "/var/data/backups", testProcess = isAutomatedTestProcess()) {
  const text = path.resolve(String(requested || "/var/data/backups"));
  if (testProcess && isProductionBackupPath(text)) return syntheticBackupDir();
  return text;
}

function resolveBackupDir() {
  const requested = process.env.BUZZARD_BACKUP_DIR || "/var/data/backups";
  return selectBackupDir(requested);
}

function assertBackupProbeAllowed(dir) {
  if (isAutomatedTestProcess() && isProductionBackupPath(dir)) {
    const error = new Error("BACKUP_PROBE_REFUSED");
    error.code = "BACKUP_PROBE_REFUSED";
    throw error;
  }
}

function listBackups(backupDir = resolveBackupDir()) {
  assertBackupProbeAllowed(backupDir);
  if (!fs.existsSync(backupDir)) {
    return { ok: false, backups: [], error: "backup_dir_missing", path: backupDir };
  }

  const files = fs
    .readdirSync(backupDir)
    .filter((f) => f.startsWith("buzzard-") && f.endsWith(".db"))
    .map((name) => {
      const full = path.join(backupDir, name);
      const stat = fs.statSync(full);
      const metaPath = `${full}.meta.json`;
      let meta = null;
      if (fs.existsSync(metaPath)) {
        try {
          meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
        } catch {
          meta = null;
        }
      }
      return {
        name,
        path: full,
        sizeBytes: stat.size,
        mtime: stat.mtime.toISOString(),
        integrityCheck: meta?.integrityCheck || "unknown",
        success: meta?.success ?? null,
      };
    })
    .sort((a, b) => (a.mtime < b.mtime ? 1 : -1));

  return { ok: true, path: backupDir, backups: files, count: files.length };
}

function validateLatestBackup(backupDir = resolveBackupDir()) {
  const listing = listBackups(backupDir);
  if (!listing.ok || listing.backups.length === 0) {
    return { ok: false, status: "NO_BACKUPS", path: backupDir };
  }
  const latest = listing.backups[0];
  const valid = latest.integrityCheck === "ok" && latest.success !== false;
  return {
    ok: valid,
    status: valid ? "OK" : "INVALID",
    latest,
    path: backupDir,
  };
}

function applyRetention(backupDir = resolveBackupDir()) {
  const listing = listBackups(backupDir);
  if (!listing.ok) return { removed: [], kept: [], skipped: true };

  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const removed = [];
  const kept = [];

  listing.backups.forEach((backup, index) => {
    const isRecent = new Date(backup.mtime).getTime() >= cutoff;
    const isProtected = index < RETENTION_MIN_COUNT;
    if (isRecent || isProtected) {
      kept.push(backup.name);
      return;
    }
    try {
      fs.unlinkSync(backup.path);
      const meta = `${backup.path}.meta.json`;
      if (fs.existsSync(meta)) fs.unlinkSync(meta);
      removed.push(backup.name);
    } catch {
      kept.push(backup.name);
    }
  });

  return { removed, kept, retentionDays: RETENTION_DAYS, minKeep: RETENTION_MIN_COUNT };
}

function classifyBackupSource(rawPath) {
  if (typeof rawPath !== "string" || rawPath.trim() === "") {
    return { mode: "production-default", path: productionCatalogPath() };
  }
  const resolved = path.resolve(rawPath);
  const lexical = assertIsolatedFile(resolved);
  const real = refuseResolvedTarget(resolved);
  if (lexical.ok && real.ok) return { mode: "isolated", path: real.path };
  if (lexical.ok && !real.ok) return { mode: "refused", code: real.code, path: real.path || resolved };
  if (!lexical.ok && (lexical.code === "REFUSE_LIVE_DB" || lexical.code === "REFUSE_PRODUCTION_PATH")) {
    return { mode: "production", path: resolved, code: lexical.code };
  }
  return { mode: "refused", code: lexical.code || real.code || "REFUSE_PATH_OUTSIDE_TMP", path: resolved };
}

function isolatedChildEnv(sourcePath, backupDir) {
  const env = {
    PATH: process.env.PATH || "",
    HOME: process.env.HOME || "",
    LANG: process.env.LANG || "C",
    NODE_ENV: "test",
    BUZZARD_DB_PATH: sourcePath,
    BUZZARD_BACKUP_DIR: backupDir,
  };
  if (process.env.LD_LIBRARY_PATH) env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH;
  return env;
}

function runBackup({ applyRetentionPolicy = true } = {}) {
  const backupDir = resolveBackupDir();
  assertBackupProbeAllowed(backupDir);
  const source = classifyBackupSource(process.env.BUZZARD_DB_PATH);
  if (source.mode === "refused") {
    return { ok: false, code: source.code, path: source.path, backupDir };
  }
  let childEnv;
  if (source.mode === "isolated") {
    const dirGate = refuseResolvedTarget(backupDir);
    if (!dirGate.ok) return { ok: false, code: dirGate.code, path: backupDir };
    childEnv = isolatedChildEnv(source.path, dirGate.path);
  } else {
    childEnv = { ...process.env, BUZZARD_BACKUP_DIR: backupDir };
  }
  fs.mkdirSync(backupDir, { recursive: true });

  const script = path.join(__dirname, "..", "..", "scripts", "db-backup.mjs");
  let result;
  try {
    const output = execFileSync(process.execPath, [script], {
      env: childEnv,
      encoding: "utf8",
      timeout: 120000,
    });
    const text = output.trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end < start) {
      throw new Error("BACKUP_OUTPUT_INVALID");
    }
    result = JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    return { ok: false, error: err.message, path: backupDir, sourcePath: source.path };
  }

  let retention = null;
  if (applyRetentionPolicy) {
    retention = applyRetention(backupDir);
  }

  let areaSnapshot = null;
  if (source.mode === "isolated") {
    areaSnapshot = {
      ok: true,
      skipped: true,
      code: "LIVE_CATALOG_NOT_COPIED",
      note: "An isolated /tmp backup does not read server/data/buzzard.db.",
    };
  } else {
    try {
      const { snapshotLocalAreas } = require("./survival/copies32110");
      const workRoot = path.join(backupDir, "areas-32110");
      areaSnapshot = snapshotLocalAreas({
        repoRoot: path.join(__dirname, "..", ".."),
        workRoot,
      });
    } catch (err) {
      areaSnapshot = { ok: false, error: err.message };
    }
  }

  return {
    ok: result.ok === true,
    backup: result,
    areaSnapshot,
    retention,
    path: backupDir,
  };
}

function productionCatalogPath() {
  return path.resolve(__dirname, "..", "data", "buzzard.db");
}

function loadSqlite() {
  return require("better-sqlite3");
}

function assertIsolatedFile(filePath) {
  if (typeof filePath !== "string" || filePath.trim() === "") {
    return { ok: false, code: "PATH_REQUIRED" };
  }
  const resolved = path.resolve(filePath);
  const live = productionCatalogPath();
  if (resolved === live || resolved.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) {
    return { ok: false, code: "REFUSE_LIVE_DB", path: resolved };
  }
  if (resolved === "/var/data" || resolved.startsWith(`${path.sep}var${path.sep}data${path.sep}`)) {
    return { ok: false, code: "REFUSE_PRODUCTION_PATH", path: resolved };
  }
  const tmp = path.resolve(os.tmpdir());
  if (resolved !== tmp && !resolved.startsWith(`${tmp}${path.sep}`)) {
    return { ok: false, code: "REFUSE_PATH_OUTSIDE_TMP", path: resolved };
  }
  return { ok: true, path: resolved };
}

function refuseResolvedTarget(resolved) {
  const gate = assertIsolatedFile(resolved);
  if (!gate.ok) return gate;
  let real = resolved;
  try {
    if (fs.existsSync(resolved)) real = fs.realpathSync(resolved);
  } catch (err) {
    return { ok: false, code: "PATH_UNAVAILABLE", error: err.message, path: resolved };
  }
  if (real !== resolved) {
    const realGate = assertIsolatedFile(real);
    if (!realGate.ok) return { ...realGate, code: realGate.code, path: real };
  }
  return { ok: true, path: real };
}

function integrityOf(file) {
  let db = null;
  try {
    const Database = loadSqlite();
    db = new Database(file, { readonly: true, fileMustExist: true });
    const row = db.prepare("PRAGMA integrity_check").get();
    const integrityCheck = row && row.integrity_check ? row.integrity_check : "unknown";
    return { ok: integrityCheck === "ok", integrityCheck };
  } catch (err) {
    return { ok: false, integrityCheck: "error", error: err.message };
  } finally {
    if (db) db.close();
  }
}

function createIsolatedBackup({ sourcePath, backupDir } = {}) {
  const sourceGate = assertIsolatedFile(sourcePath);
  if (!sourceGate.ok) return sourceGate;
  const dirGate = assertIsolatedFile(backupDir);
  if (!dirGate.ok) return dirGate;
  const source = refuseResolvedTarget(sourceGate.path);
  if (!source.ok) return source;
  if (!fs.existsSync(source.path) || !fs.statSync(source.path).isFile()) {
    return { ok: false, code: "SOURCE_MISSING", path: source.path };
  }
  fs.mkdirSync(dirGate.path, { recursive: true });
  const stamp = `${new Date().toISOString().replace(/[:.]/g, "-")}-${crypto.randomBytes(4).toString("hex")}`;
  const backupPath = path.join(dirGate.path, `buzzard-${stamp}.db`);
  const backupGate = assertIsolatedFile(backupPath);
  if (!backupGate.ok) return backupGate;
  const tempCopy = `${backupPath}.partial`;
  try {
    fs.copyFileSync(source.path, tempCopy);
    const integrity = integrityOf(tempCopy);
    const sizeBytes = fs.statSync(tempCopy).size;
    fs.renameSync(tempCopy, backupPath);
    const meta = {
      timestamp: new Date().toISOString(),
      sourcePath: source.path,
      backupPath,
      sizeBytes,
      integrityCheck: integrity.integrityCheck,
      success: integrity.ok === true,
    };
    const metaPath = `${backupPath}.meta.json`;
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
    return {
      ok: meta.success,
      code: meta.success ? "BACKUP_OK" : "BACKUP_INTEGRITY_FAILED",
      backupPath,
      metaPath,
      meta,
    };
  } catch (err) {
    try {
      fs.rmSync(tempCopy, { force: true });
    } catch {
      /* The partial copy is best-effort. */
    }
    return { ok: false, code: "BACKUP_FAILED", error: err.message };
  }
}

function restoreIsolatedBackup({ backupPath, targetPath } = {}) {
  const backupGate = assertIsolatedFile(backupPath);
  if (!backupGate.ok) return backupGate;
  const targetGate = assertIsolatedFile(targetPath);
  if (!targetGate.ok) return targetGate;
  const backup = refuseResolvedTarget(backupGate.path);
  if (!backup.ok) return backup;
  if (backup.path === targetGate.path) {
    return { ok: false, code: "SOURCE_TARGET_SAME", path: backup.path };
  }
  if (!fs.existsSync(backup.path) || !fs.statSync(backup.path).isFile()) {
    return { ok: false, code: "BACKUP_MISSING", path: backup.path };
  }
  if (fs.existsSync(targetGate.path)) {
    const existing = refuseResolvedTarget(targetGate.path);
    if (!existing.ok) return existing;
  }
  const integrity = integrityOf(backup.path);
  if (!integrity.ok) {
    return {
      ok: false,
      code: "BACKUP_INTEGRITY_FAILED",
      path: backup.path,
      integrityCheck: integrity.integrityCheck,
    };
  }
  const parentGate = assertIsolatedFile(path.dirname(targetGate.path));
  if (!parentGate.ok) return parentGate;
  let tempCopy = null;
  try {
    fs.mkdirSync(parentGate.path, { recursive: true });
    tempCopy = path.join(parentGate.path, `.restore-${crypto.randomBytes(4).toString("hex")}.partial`);
    fs.copyFileSync(backup.path, tempCopy);
    const copied = integrityOf(tempCopy);
    if (!copied.ok) {
      fs.rmSync(tempCopy, { force: true });
      return { ok: false, code: "BACKUP_INTEGRITY_FAILED", integrityCheck: copied.integrityCheck };
    }
    fs.renameSync(tempCopy, targetGate.path);
    tempCopy = null;
    return {
      ok: true,
      code: "RESTORE_OK",
      targetPath: targetGate.path,
      integrityCheck: "ok",
      bytes: fs.statSync(targetGate.path).size,
    };
  } catch (err) {
    if (tempCopy) {
      try {
        fs.rmSync(tempCopy, { force: true });
      } catch {
        /* Leave the original target untouched. */
      }
    }
    return { ok: false, code: "RESTORE_FAILED", error: err.message };
  }
}

function getBackupReadiness() {
  const dir = resolveBackupDir();
  assertBackupProbeAllowed(dir);
  const exists = fs.existsSync(dir);
  const validation = validateLatestBackup(dir);
  return {
    backupDir: dir,
    dirExists: exists,
    latestValid: validation.ok,
    latestStatus: validation.status,
    retentionDays: RETENTION_DAYS,
    minKeep: RETENTION_MIN_COUNT,
    schedulerEnv: process.env.BUZZARD_BACKUP_CRON || null,
    offsiteConfigured: Boolean(process.env.BUZZARD_OFFSITE_BACKUP_DIR),
    scheme: "3-2-1-1-0-local",
    lock: require("./survival/backupLock").assessBackupLock(),
    recommendation: "Schedule `node scripts/db-backup.mjs` via Render cron. Offsite stays BLOCKED until BUZZARD_OFFSITE_BACKUP_DIR is a separate host.",
  };
}

module.exports = {
  resolveBackupDir,
  selectBackupDir,
  listBackups,
  validateLatestBackup,
  applyRetention,
  runBackup,
  getBackupReadiness,
  productionCatalogPath,
  assertIsolatedFile,
  createIsolatedBackup,
  restoreIsolatedBackup,
};
