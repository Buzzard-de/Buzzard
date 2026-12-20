/**
 * Per-AI personal memory + controlled shared memory.
 * A dbPath opens an isolated SQLite store. The main Buzzard database is never used.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { canShare, CLASSIFICATION } = require("./council");

const SENSITIVE_KEY = /secret|password|token|authorization|cookie|card|iban|cvv/i;

function maskValue(value) {
  if (Array.isArray(value)) return value.map(maskValue);
  if (!value || typeof value !== "object") return value;
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    clean[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : maskValue(item);
  }
  return clean;
}

function canonicalPath(input) {
  const raw = String(input || "").trim();
  if (!raw) return { ok: false, reason: "EMPTY_PATH" };
  const resolved = path.resolve(raw);
  const missing = [];
  let current = resolved;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    missing.unshift(path.basename(current));
    current = parent;
  }
  try {
    const realBase = fs.realpathSync(current);
    return { ok: true, path: missing.length ? path.join(realBase, ...missing) : realBase, resolved };
  } catch {
    return { ok: false, reason: "REALPATH_UNVERIFIED" };
  }
}

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underVarData(filePath) {
  const value = String(filePath || "");
  return value === "/var/data" || value.startsWith("/var/data/");
}

function sameExistingFile(left, right) {
  try {
    if (!left || !right || !fs.existsSync(left) || !fs.existsSync(right)) return false;
    const a = fs.statSync(left);
    const b = fs.statSync(right);
    return a.dev === b.dev && a.ino === b.ino;
  } catch {
    return null;
  }
}

function assertIsolatedMemoryPath(dbPath) {
  const candidate = canonicalPath(dbPath);
  if (!candidate.ok) {
    const err = new Error("MEMORY_DB_BLOCKED");
    err.code = "MEMORY_DB_BLOCKED";
    err.reason = candidate.reason;
    throw err;
  }
  if (
    [dbPath, candidate.resolved, candidate.path].some((item) => forbiddenName(item)) ||
    underVarData(candidate.path) ||
    underVarData(candidate.resolved)
  ) {
    const err = new Error("MEMORY_DB_BLOCKED");
    err.code = "MEMORY_DB_BLOCKED";
    err.reason = "FORBIDDEN_PATH";
    throw err;
  }
  const protectedPaths = [path.resolve(__dirname, "..", "..", "data", "buzzard.db")];
  const configured = String(process.env.BUZZARD_DB_PATH || "").trim();
  if (configured) protectedPaths.push(configured);
  for (const protectedPath of protectedPaths) {
    const protectedCanonical = canonicalPath(protectedPath);
    if (!protectedCanonical.ok) {
      const err = new Error("MEMORY_DB_BLOCKED");
      err.code = "MEMORY_DB_BLOCKED";
      err.reason = "MAIN_DB_UNVERIFIED";
      throw err;
    }
    if (
      candidate.path === protectedCanonical.path ||
      candidate.resolved === protectedCanonical.resolved ||
      sameExistingFile(candidate.path, protectedCanonical.path) !== false
    ) {
      const err = new Error("MEMORY_DB_BLOCKED");
      err.code = "MEMORY_DB_BLOCKED";
      err.reason = "MAIN_DB_PATH";
      throw err;
    }
  }
  return candidate.path;
}

function checksumOf(valueJson) {
  return crypto.createHash("sha256").update(String(valueJson)).digest("hex");
}

function createMemoryStore(options = {}) {
  const testMode = options && options.testMode === true;
  if (!options || (!options.dbPath && !testMode)) {
    const err = new Error("MEMORY_DB_BLOCKED");
    err.code = "MEMORY_DB_BLOCKED";
    err.reason = "MEMORY_PATH_REQUIRED";
    throw err;
  }
  const dbPath = options.dbPath ? assertIsolatedMemoryPath(options.dbPath) : null;
  const sharedDbPath = dbPath
    ? assertIsolatedMemoryPath(options.sharedDbPath || `${dbPath}.shared.sqlite`)
    : null;
  if (dbPath && sharedDbPath === dbPath) {
    const err = new Error("MEMORY_DB_BLOCKED");
    err.code = "MEMORY_DB_BLOCKED";
    err.reason = "SHARED_PATH_NOT_SEPARATE";
    throw err;
  }
  const personal = new Map();
  const shared = [];
  const audit = [];
  let db = null;
  let sharedDb = null;
  let closed = false;

  if (dbPath) {
    try {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
      fs.mkdirSync(path.dirname(sharedDbPath), { recursive: true });
      const Database = require("better-sqlite3");
      db = new Database(dbPath);
      sharedDb = new Database(sharedDbPath);
    } catch (error) {
      try { if (db) db.close(); } catch { /* open failed before a usable handle */ }
      try { if (sharedDb) sharedDb.close(); } catch { /* open failed before a usable handle */ }
      const err = new Error("MEMORY_DB_BLOCKED");
      err.code = "MEMORY_DB_BLOCKED";
      err.reason = error && error.message ? error.message : "SQLITE_OPEN_FAILED";
      throw err;
    }
    db.exec(`
      CREATE TABLE IF NOT EXISTS pusat_memory (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        task_id TEXT,
        memory_key TEXT NOT NULL,
        classification TEXT NOT NULL,
        value_json TEXT NOT NULL,
        checksum TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, memory_key)
      )
    `);
    sharedDb.exec(`
      CREATE TABLE IF NOT EXISTS pusat_shared_memory (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        memory_key TEXT NOT NULL,
        record_type TEXT NOT NULL,
        access_level TEXT NOT NULL,
        to_ids_json TEXT NOT NULL,
        value_json TEXT NOT NULL,
        checksum TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, task_id, memory_key)
      )
    `);
  }

  function personalKey(ownerId) {
    if (!personal.has(ownerId)) personal.set(ownerId, []);
    return personal.get(ownerId);
  }

  function rowToRecord(row) {
    if (!row || row.status !== "VALID" || !row.user_id || !row.memory_key || !row.value_json || !row.checksum) {
      return null;
    }
    if (checksumOf(row.value_json) !== row.checksum) return null;
    try {
      return {
        ownerId: row.user_id,
        userId: row.user_id,
        taskId: row.task_id || null,
        classification: row.classification,
        key: row.memory_key,
        value: JSON.parse(row.value_json),
        at: row.created_at,
        status: row.status,
      };
    } catch {
      return null;
    }
  }

  function requireOpenDurable() {
    if (dbPath && (closed || !db)) {
      const err = new Error("MEMORY_WRITE_FAILED");
      err.code = "MEMORY_WRITE_FAILED";
      throw err;
    }
  }

  function putPersonal(ownerId, record) {
    requireOpenDurable();
    if (!ownerId || !record || !record.key) {
      const err = new Error("MEMORY_WRITE_FAILED");
      err.code = "MEMORY_WRITE_FAILED";
      throw err;
    }
    const value = maskValue(record.value);
    const entry = {
      ownerId,
      userId: ownerId,
      taskId: record.taskId || (record.value && record.value.taskId) || record.key,
      classification: CLASSIFICATION.PERSONAL,
      key: record.key,
      value,
      at: new Date().toISOString(),
      status: "VALID",
    };
    if (!db) {
      const rows = personalKey(ownerId);
      const index = rows.findIndex((row) => row.key === entry.key);
      if (index >= 0) rows[index] = entry;
      else rows.push(entry);
      audit.push({ type: "personal.put", ownerId, key: record.key, at: entry.at });
      return entry;
    }
    const valueJson = JSON.stringify(value ?? null);
    const checksum = checksumOf(valueJson);
    db.prepare(
      `INSERT INTO pusat_memory (id, user_id, task_id, memory_key, classification, value_json, checksum, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'VALID', ?)
       ON CONFLICT(user_id, memory_key) DO UPDATE SET
         task_id = excluded.task_id,
         classification = excluded.classification,
         value_json = excluded.value_json,
         checksum = excluded.checksum,
         status = 'VALID',
         created_at = excluded.created_at`
    ).run(
      `mem_${crypto.randomBytes(6).toString("hex")}`,
      ownerId,
      entry.taskId,
      entry.key,
      entry.classification,
      valueJson,
      checksum,
      entry.at
    );
    const stored = db.prepare(`SELECT * FROM pusat_memory WHERE user_id = ? AND memory_key = ?`).get(ownerId, entry.key);
    const verified = rowToRecord(stored);
    if (!verified) {
      const err = new Error("MEMORY_WRITE_FAILED");
      err.code = "MEMORY_WRITE_FAILED";
      throw err;
    }
    audit.push({ type: "personal.put", ownerId, key: record.key, at: entry.at });
    return verified;
  }

  function getPersonal(ownerId, requesterId) {
    if (ownerId !== requesterId) {
      audit.push({ type: "personal.denied", ownerId, requesterId, at: new Date().toISOString() });
      return { ok: false, code: "PERSONAL_MEMORY_DENIED" };
    }
    if (dbPath && (closed || !db)) return { ok: false, code: "MEMORY_WRITE_FAILED", records: [] };
    if (!db) return { ok: true, records: [...personalKey(ownerId)] };
    const rows = db.prepare(`SELECT * FROM pusat_memory WHERE user_id = ? ORDER BY created_at ASC`).all(ownerId);
    const records = [];
    let invalid = 0;
    for (const row of rows) {
      const record = rowToRecord(row);
      if (!record) {
        invalid += 1;
        continue;
      }
      records.push(record);
    }
    return { ok: true, records, invalid };
  }

  function sharedRowToRecord(row) {
    if (!row || row.status !== "VALID" || !row.user_id || !row.task_id || !row.memory_key || !row.value_json || !row.checksum) {
      return null;
    }
    if (checksumOf(row.value_json) !== row.checksum) return null;
    try {
      return {
        fromId: row.user_id,
        userId: row.user_id,
        taskId: row.task_id,
        key: row.memory_key,
        recordType: row.record_type,
        accessLevel: row.access_level,
        toIds: JSON.parse(row.to_ids_json || "[]"),
        value: JSON.parse(row.value_json),
        classification: row.access_level,
        at: row.created_at,
        status: row.status,
      };
    } catch {
      return null;
    }
  }

  function canReadShared(requesterId, record) {
    if (!requesterId || !record) return false;
    if (record.fromId === requesterId) return true;
    if (!record.toIds.includes(requesterId)) return false;
    const level = record.accessLevel || record.classification;
    if (level === CLASSIFICATION.PERSONAL) return false;
    return canShare({ fromId: record.fromId, toId: requesterId, classification: level });
  }

  function putShared({ fromId, toIds = [], key, value, taskId, recordType = "TASK_RESULT", classification = CLASSIFICATION.SHARED, accessLevel } = {}) {
    requireOpenDurable();
    if (dbPath && (closed || !sharedDb)) {
      const err = new Error("MEMORY_WRITE_FAILED");
      err.code = "MEMORY_WRITE_FAILED";
      throw err;
    }
    const level = accessLevel || classification || CLASSIFICATION.SHARED;
    if (!fromId || !key || !taskId) return { ok: false, code: "TASK_ID_REQUIRED" };
    if (level === CLASSIFICATION.PERSONAL) return { ok: false, code: "SHARE_DENIED" };
    const allowed = toIds.filter((toId) => canShare({ fromId, toId, classification: level }));
    if (!allowed.length) return { ok: false, code: "SHARE_DENIED" };
    const safeValue = maskValue(value);
    const entry = {
      fromId,
      userId: fromId,
      taskId,
      toIds: allowed,
      key,
      recordType,
      accessLevel: level,
      value: safeValue,
      classification: level,
      at: new Date().toISOString(),
      status: "VALID",
    };
    if (!sharedDb) {
      const index = shared.findIndex((row) => row.fromId === fromId && row.taskId === taskId && row.key === key);
      if (index >= 0) shared[index] = entry;
      else shared.push(entry);
      audit.push({ type: "shared.put", fromId, toIds: allowed, key, at: entry.at });
      return { ok: true, entry };
    }
    try {
      const valueJson = JSON.stringify(safeValue ?? null);
      sharedDb.prepare(
        `INSERT INTO pusat_shared_memory (id, user_id, task_id, memory_key, record_type, access_level, to_ids_json, value_json, checksum, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VALID', ?)
         ON CONFLICT(user_id, task_id, memory_key) DO UPDATE SET
           record_type = excluded.record_type,
           access_level = excluded.access_level,
           to_ids_json = excluded.to_ids_json,
           value_json = excluded.value_json,
           checksum = excluded.checksum,
           status = 'VALID',
           created_at = excluded.created_at`
      ).run(
        `shr_${crypto.randomBytes(6).toString("hex")}`,
        fromId,
        taskId,
        key,
        recordType,
        level,
        JSON.stringify(allowed),
        valueJson,
        checksumOf(valueJson),
        entry.at
      );
      const stored = sharedRowToRecord(
        sharedDb.prepare(`SELECT * FROM pusat_shared_memory WHERE user_id = ? AND task_id = ? AND memory_key = ?`).get(fromId, taskId, key)
      );
      if (!stored) return { ok: false, code: "MEMORY_WRITE_FAILED" };
      audit.push({ type: "shared.put", fromId, toIds: allowed, key, at: entry.at });
      return { ok: true, entry: stored };
    } catch (error) {
      return { ok: false, code: "MEMORY_WRITE_FAILED", reason: error && error.message ? error.message : "WRITE_FAILED" };
    }
  }

  function readShared(requesterId) {
    if (dbPath && (closed || !sharedDb)) return [];
    const rows = sharedDb
      ? sharedDb.prepare(`SELECT * FROM pusat_shared_memory ORDER BY created_at ASC`).all().map(sharedRowToRecord).filter(Boolean)
      : shared;
    return rows.filter((entry) => canReadShared(requesterId, entry));
  }

  function close() {
    if (db) db.close();
    if (sharedDb) sharedDb.close();
    db = null;
    sharedDb = null;
    closed = true;
  }

  return {
    putPersonal,
    getPersonal,
    putShared,
    readShared,
    auditLog: () => [...audit],
    close,
    dbPath,
    sharedDbPath,
    durable: Boolean(dbPath),
    sharedDurable: Boolean(sharedDbPath),
    testMode: testMode && !dbPath,
  };
}

function memoryHealth() {
  return {
    ok: true,
    persistent: false,
    backend: "isolated",
    ephemeral: true,
    volatileFallback: false,
    mainCatalogOpened: false,
    note: "Personal and shared memory stay on an isolated store. The main catalog database is not opened.",
  };
}

module.exports = { createMemoryStore, assertIsolatedMemoryPath, memoryHealth };
