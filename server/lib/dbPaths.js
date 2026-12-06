/**
 * Part 12 — Central SQLite path configuration
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const serverDataDir = path.join(__dirname, "..", "data");
const defaultDbPath = path.join(serverDataDir, "buzzard.db");
const defaultBackupDir = path.join(serverDataDir, "backups");

function isLiveCatalogPath(filePath) {
  const text = String(filePath || "");
  if (!text) return false;
  const resolved = path.resolve(text);
  if (resolved === path.resolve(defaultDbPath)) return true;
  return resolved === "/var/data" || resolved.startsWith("/var/data/");
}

function assertNotGuardianDb(dbPath) {
  if (path.basename(String(dbPath || "")).startsWith("buzzard_guardian")) {
    throw new Error("GUARDIAN_SQLITE_FORBIDDEN");
  }
  return dbPath;
}

function isAutomatedTestProcess() {
  if (process.env.VITEST === "true") return true;
  if (process.env.NODE_TEST_CONTEXT) return true;
  const args = [...process.execArgv, ...process.argv];
  if (args.includes("--test")) return true;
  return process.argv.some((arg) => /(?:^|[\\/])__tests__[\\/].+\.test\.mjs$/.test(arg));
}

function isolatedTestDbPath() {
  const worker = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || String(process.pid);
  const dir = path.join(os.tmpdir(), "buzzard-test-sqlite");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `buzzard-test-${worker}.db`);
}

function resolveDbPath() {
  const selected = process.env.BUZZARD_DB_PATH
    ? path.resolve(process.env.BUZZARD_DB_PATH)
    : isAutomatedTestProcess()
      ? isolatedTestDbPath()
      : defaultDbPath;
  return assertNotGuardianDb(selected);
}

function resolveBackupDir() {
  if (process.env.BUZZARD_BACKUP_DIR) {
    return path.resolve(process.env.BUZZARD_BACKUP_DIR);
  }
  // A test that makes a backup must not put it next to the real database.
  if (isAutomatedTestProcess()) {
    const worker = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || String(process.pid);
    return path.join(os.tmpdir(), "buzzard-test-sqlite", `backups-${worker}`);
  }
  return defaultBackupDir;
}

function ensureDbDirectory(dbPath = resolveDbPath()) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return dbPath;
}

const PRODUCTION_RENDER_DISK = "/var/data";

function isProductionRenderDisk(mountPath) {
  const resolved = path.resolve(String(mountPath || ""));
  return resolved === PRODUCTION_RENDER_DISK || resolved.startsWith(`${PRODUCTION_RENDER_DISK}/`);
}

function syntheticRenderDiskPath() {
  const worker = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || String(process.pid);
  const dir = path.join(os.tmpdir(), "buzzard-test-sqlite", `render-disk-${worker}`);
  if (isProductionRenderDisk(dir)) throw new Error("SYNTHETIC_RENDER_DISK_IS_PRODUCTION");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function selectRenderDiskMount(requested = PRODUCTION_RENDER_DISK, testProcess = isAutomatedTestProcess()) {
  const text = String(requested || PRODUCTION_RENDER_DISK);
  if (testProcess && isProductionRenderDisk(text)) return syntheticRenderDiskPath();
  return text;
}

function probeRenderDisk(mountPath) {
  let exists = false;
  let writable = false;
  try {
    exists = fs.existsSync(mountPath);
    if (exists) {
      fs.accessSync(mountPath, fs.constants.W_OK);
      writable = true;
    }
  } catch {
    writable = false;
  }
  return { exists, writable };
}

function getRenderDiskDiagnostics(input) {
  const requested = input && typeof input.mountPath === "string" && input.mountPath
    ? input.mountPath
    : PRODUCTION_RENDER_DISK;
  const mountPath = selectRenderDiskMount(requested);
  if (isAutomatedTestProcess() && isProductionRenderDisk(mountPath)) {
    const error = new Error("RENDER_DISK_PROBE_REFUSED");
    error.code = "RENDER_DISK_PROBE_REFUSED";
    throw error;
  }
  const probed = probeRenderDisk(mountPath);
  return {
    mountPath,
    exists: probed.exists,
    writable: probed.writable,
    envBuzzardDbPath: process.env.BUZZARD_DB_PATH || null,
    envBuzzardBackupDir: process.env.BUZZARD_BACKUP_DIR || null,
  };
}

function getPersistenceInfo(dbPath = resolveDbPath()) {
  const isProduction = process.env.NODE_ENV === "production";
  const onRenderDisk = dbPath.startsWith("/var/data");
  const customPath = Boolean(process.env.BUZZARD_DB_PATH);
  const persistent = onRenderDisk || (customPath && !dbPath.includes("/tmp"));
  const ephemeralRisk =
    isProduction && !persistent
      ? "Production without persistent disk — SQLite data lost on redeploy"
      : null;

  let mode = "development_default";
  if (onRenderDisk) mode = "render_persistent_disk";
  else if (customPath) mode = "custom_path";
  else if (isProduction) mode = "production_ephemeral";

  const disk = getRenderDiskDiagnostics();
  let syncHint = null;
  if (isProduction && !persistent) {
    if (disk.exists && !disk.envBuzzardDbPath) {
      syncHint =
        "Disk /var/data is mounted but BUZZARD_DB_PATH is missing — set env and redeploy buzzard-api";
    } else if (!disk.exists && !disk.envBuzzardDbPath) {
      syncHint =
        "No /var/data mount and no BUZZARD_DB_PATH — Blueprint sync may be pending or not applied to buzzard-api";
    } else if (disk.envBuzzardDbPath && !onRenderDisk) {
      syncHint = "BUZZARD_DB_PATH is set but DB still on default path — redeploy buzzard-api";
    }
  }

  return {
    path: dbPath,
    mode,
    persistent,
    ephemeralRisk,
    backupDir: resolveBackupDir(),
    env: process.env.NODE_ENV || "development",
    renderDisk: disk,
    syncHint,
  };
}

module.exports = {
  serverDataDir,
  defaultDbPath,
  defaultBackupDir,
  isLiveCatalogPath,
  resolveDbPath,
  resolveBackupDir,
  ensureDbDirectory,
  getRenderDiskDiagnostics,
  selectRenderDiskMount,
  getPersistenceInfo,
  isAutomatedTestProcess,
};
