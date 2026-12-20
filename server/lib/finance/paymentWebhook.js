/**
 * Local dry payment-webhook verifier.
 * HMAC proves payload integrity only. It is not a digital signature and never captures money.
 * Replay state lives in an isolated temporary SQLite file. Catalog databases are refused.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_SYMLINK_HOPS = 32;
const MAX_SKEW_MS = 300_000;

function safetyFlags() {
  return {
    live: false,
    moneyMoved: false,
    paymentExecuted: false,
    externalNetworkCalled: false,
    productionDatabaseAccessed: false,
    hmacIsSignature: false,
  };
}

function fail(code, extra = {}) {
  return { ok: false, code, ...safetyFlags(), ...extra };
}

function catalogPathStrings() {
  return [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve(process.cwd(), "server", "data", "buzzard.db"),
    "/workspace/server/data/buzzard.db",
    path.resolve("/workspace/server/data/buzzard.db"),
  ];
}

function catalogDirStrings() {
  return catalogPathStrings().map((candidate) => path.dirname(candidate));
}

function forbiddenBase(filePath) {
  const base = path.basename(String(filePath || ""));
  return !filePath || base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function matchesCatalogString(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  if (catalogPathStrings().includes(resolved) || catalogPathStrings().includes(String(filePath))) return true;
  if (resolved.includes(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) return true;
  if (catalogDirStrings().includes(resolved)) return true;
  return false;
}

function refuseDb() {
  const err = new Error("PRODUCTION_DB_LOCKED");
  err.code = "PRODUCTION_DB_LOCKED";
  throw err;
}

function inspectExisting(current) {
  try {
    return fs.lstatSync(current);
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    refuseDb();
  }
}

function resolveIsolatedDbPath(dbPath) {
  if (dbPath === undefined || dbPath === null) {
    return path.join(os.tmpdir(), `buzzard-pay-webhook-${process.pid}.sqlite`);
  }
  if (!dbPath) refuseDb();
  let current = path.resolve(String(dbPath));
  const seen = new Set();

  for (let hop = 0; hop < MAX_SYMLINK_HOPS; hop += 1) {
    if (seen.has(current)) refuseDb();
    seen.add(current);
    if (forbiddenBase(current) || matchesCatalogString(current)) refuseDb();

    const stat = inspectExisting(current);
    if (!stat) {
      const parent = path.dirname(current);
      const parentStat = inspectExisting(parent);
      if (parentStat) {
        let parentReal = parent;
        try {
          parentReal = fs.realpathSync(parent);
        } catch {
          refuseDb();
        }
        if (matchesCatalogString(parentReal) || catalogDirStrings().includes(parentReal)) refuseDb();
        const projected = path.join(parentReal, path.basename(current));
        if (forbiddenBase(projected) || matchesCatalogString(projected)) refuseDb();
        return projected;
      }
      return current;
    }

    if (stat.isSymbolicLink()) {
      current = path.resolve(path.dirname(current), fs.readlinkSync(current));
      continue;
    }

    let real = current;
    try {
      real = fs.realpathSync(current);
    } catch {
      refuseDb();
    }
    if (forbiddenBase(real) || matchesCatalogString(real)) refuseDb();
    return real;
  }

  refuseDb();
}

function loadSqlite() {
  try {
    return require("better-sqlite3");
  } catch {
    return require(path.join(__dirname, "..", "..", "node_modules", "better-sqlite3"));
  }
}

function openReplayDb(dbPath) {
  const resolved = resolveIsolatedDbPath(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.exec(`
    CREATE TABLE IF NOT EXISTS webhook_seen (
      event_id TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      at TEXT NOT NULL
    );
  `);
  return { db, dbPath: resolved };
}

function parsePayload(payload) {
  if (payload && typeof payload === "object") return payload;
  const text = String(payload ?? "");
  if (!text.trim()) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function resolveIds({ payload, eventId, transactionId }) {
  const parsed = parsePayload(payload);
  const payloadEvent = parsed ? parsed.eventId || parsed.event_id || parsed.id || null : null;
  const payloadTxn = parsed ? parsed.transactionId || parsed.transaction_id || parsed.txn || null : null;
  const derivedEvent = parsed ? null : crypto.createHash("sha256").update(String(payload ?? ""), "utf8").digest("hex");
  const derivedTxn = parsed ? null : `SYN-${String(derivedEvent).slice(0, 16)}`;
  const resolvedEvent = eventId || payloadEvent || derivedEvent;
  const resolvedTxn = transactionId || payloadTxn || derivedTxn;

  if (!resolvedEvent) return { ok: false, code: "EVENT_ID_REQUIRED" };
  if (!resolvedTxn) return { ok: false, code: "TRANSACTION_ID_REQUIRED" };
  if (eventId && payloadEvent && String(eventId) !== String(payloadEvent)) {
    return { ok: false, code: "EVENT_ID_MISMATCH" };
  }
  if (transactionId && payloadTxn && String(transactionId) !== String(payloadTxn)) {
    return { ok: false, code: "TRANSACTION_ID_MISMATCH" };
  }
  return { ok: true, eventId: String(resolvedEvent), transactionId: String(resolvedTxn) };
}

function signaturesMatch(header, expected) {
  const given = Buffer.from(String(header));
  const want = Buffer.from(String(expected));
  if (given.length !== want.length) return false;
  return crypto.timingSafeEqual(given, want);
}

function recordReplay({ dbPath, eventId, transactionId, payloadHash, seen }) {
  if (seen && typeof seen.has === "function" && seen.has(eventId)) {
    return { replay: true };
  }
  const opened = openReplayDb(dbPath);
  try {
    const existing = opened.db.prepare(`SELECT event_id FROM webhook_seen WHERE event_id = ?`).get(eventId);
    if (existing) return { replay: true, dbPath: opened.dbPath };
    opened.db
      .prepare(`INSERT INTO webhook_seen (event_id, transaction_id, payload_hash, at) VALUES (?, ?, ?, ?)`)
      .run(eventId, transactionId, payloadHash, new Date().toISOString());
    if (seen && typeof seen.add === "function") seen.add(eventId);
    return { replay: false, dbPath: opened.dbPath };
  } finally {
    opened.db.close();
  }
}

function verify({
  payload,
  header,
  secret,
  timestamp,
  eventId,
  transactionId,
  seen,
  dbPath,
} = {}) {
  if (payload === undefined || payload === null || String(payload).trim() === "") {
    return fail("EMPTY_PAYLOAD");
  }
  if (!secret) return fail("WEBHOOK_SECRET_REQUIRED");
  if (!header) return fail("MISSING_SIGNATURE");
  if (timestamp !== undefined && timestamp !== null && timestamp !== "") {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_SKEW_MS) {
      return fail("TIMESTAMP_SKEW");
    }
  }

  const ids = resolveIds({ payload, eventId, transactionId });
  if (!ids.ok) return fail(ids.code);

  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  const expected = crypto.createHmac("sha256", String(secret)).update(body, "utf8").digest("hex");
  if (!signaturesMatch(header, expected)) return fail("INVALID_HMAC");

  let recorded;
  try {
    recorded = recordReplay({
      dbPath,
      eventId: ids.eventId,
      transactionId: ids.transactionId,
      payloadHash: crypto.createHash("sha256").update(body, "utf8").digest("hex"),
      seen,
    });
  } catch (err) {
    return fail(err.code || "PRODUCTION_DB_LOCKED");
  }

  if (recorded.replay) {
    return fail("REPLAY", { eventId: ids.eventId, transactionId: ids.transactionId, dbPath: recorded.dbPath || null });
  }

  return {
    ok: true,
    code: "VERIFIED_DRY",
    eventId: ids.eventId,
    transactionId: ids.transactionId,
    dbPath: recorded.dbPath,
    ...safetyFlags(),
  };
}

module.exports = {
  verify,
  resolveIsolatedDbPath,
};
