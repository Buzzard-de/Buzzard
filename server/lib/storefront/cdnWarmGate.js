/**
 * T-15.3 CDN warm readiness.
 * A warm plan stays local. No CDN host is contacted and nothing is deployed.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const nodePath = require("path");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");

const ARM_FLAG = "BUZZARD_CDN_WARM_ARMED";
const HOST_FLAG = "BUZZARD_CDN_HOST";
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer/i;

const terminal = new Map();
const pending = new Map();
const auditLog = [];
const localMedia = new Map();
const MAX_MEDIA_BYTES = 2 * 1024 * 1024;

function scrub(value, secret) {
  if (!secret || value == null) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function publicCopy(entry) {
  const copy = {};
  for (const [key, field] of Object.entries(entry || {})) {
    if (SECRET_KEYS.test(key)) continue;
    copy[key] = field;
  }
  return copy;
}

function recordAudit(entry, secret) {
  auditLog.push(scrub(publicCopy(entry), secret));
  if (auditLog.length > 200) auditLog.shift();
}

function armed(request) {
  if (request.cdnWarmArmed !== undefined) return request.cdnWarmArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_CDN_WARM_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.CDN_API_TOKEN || "";
}

function evaluateCdnSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  const sales = evaluateSalesGate();
  if (sales.status !== "LOCKED") return { ok: false, code: "sales_locked" };
  return { ok: true };
}

function cachePaths(request) {
  const supplied = Array.isArray(request.paths) && request.paths.length ? request.paths : ["/", "/de", "/tr"];
  const paths = [];
  for (const value of supplied) {
    const path = String(value || "");
    if (!path.startsWith("/") || path.includes("://") || path.includes("..")) return { ok: false, code: "invalid_cache_path" };
    paths.push(path);
  }
  return { ok: true, paths };
}

function operationKey(paths) {
  return `cdn_${crypto.createHash("sha256").update(paths.join("|")).digest("hex").slice(0, 24)}`;
}

function baseResult(code, extra = {}) {
  return {
    ok: false,
    code,
    warmed: false,
    deployed: false,
    purged: false,
    providerCalled: false,
    networkAttempted: false,
    orderCreated: false,
    paymentCaptured: false,
    salesEnabled: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    ...extra,
    warmed: false,
    deployed: false,
    purged: false,
    providerCalled: false,
    networkAttempted: false,
    orderCreated: false,
    paymentCaptured: false,
    salesEnabled: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(baseResult(code, extra), secret);
  recordAudit({ code, warmed: false, deployed: false }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({ code: safe.code, pathCount: safe.pathCount || 0, warmed: false, uncertain: safe.uncertain === true }, secret);
  return safe;
}

async function requestCdnWarm(request = {}, options = {}) {
  const safety = evaluateCdnSafety();
  if (!safety.ok) return block(request, safety.code);
  const paths = cachePaths(request);
  if (!paths.ok) return block(request, paths.code);
  const key = request.idempotencyKey ? operationKey([request.idempotencyKey]) : operationKey(paths.paths);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, warmed: false };
  }
  if (!dryRunRequested(request)) {
    if (!armed(request)) return block(request, "cdn_warm_not_armed", { idempotencyKey: key, pathCount: paths.paths.length });
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(request, "cdn_host_not_approved", { idempotencyKey: key });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/purge`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(request, key, baseResult("egress_denied", {
        idempotencyKey: key,
        egressCode: decision.code,
        pathCount: paths.paths.length,
      }));
    }
    return remember(request, key, baseResult("live_cdn_not_verified", {
      idempotencyKey: key,
      pathCount: paths.paths.length,
    }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, baseResult("pending_reconciliation", { idempotencyKey: key, uncertain: true, pathCount: paths.paths.length }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, baseResult("cdn_unavailable", { idempotencyKey: key, pathCount: paths.paths.length }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, baseResult(uncertain ? "pending_reconciliation" : "cdn_unavailable", {
        idempotencyKey: key,
        uncertain,
        pathCount: paths.paths.length,
      }));
    }
  }
  return remember(request, key, baseResult("local_plan", {
    ok: true,
    idempotencyKey: key,
    pathCount: paths.paths.length,
    paths: paths.paths,
  }));
}

function encodeAdapter(format) {
  if (format === "webp" || format === "avif") {
    return { ok: false, code: "ENCODER_NOT_CONFIGURED", format, output: null, thumbnail: null, liveCdn: false };
  }
  return { ok: false, code: "UNSUPPORTED_FORMAT", format: format || null, output: null, liveCdn: false };
}

function readPng(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(buffer) || buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) return null;
  if (buffer.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), mime: "image/png" };
}

function storeLocalMedia(input = {}) {
  const safety = evaluateCdnSafety();
  if (!safety.ok) return { ok: false, code: safety.code, liveCdn: false, stored: false };
  if (input.remoteUrl) return { ok: false, code: "remote_fetch_denied", liveCdn: false, stored: false };
  const ownerId = String(input.ownerId || "").trim();
  const productId = String(input.productId || "").trim();
  if (!ownerId || !productId.startsWith("pim_")) return { ok: false, code: "MEDIA_OWNER_REQUIRED", liveCdn: false, stored: false };
  if (input.format) {
    const encoded = encodeAdapter(input.format);
    if (!encoded.ok) return { ...encoded, stored: false };
  }
  if (input.mime !== "image/png" || !Buffer.isBuffer(input.buffer)) return { ok: false, code: "invalid_media_format", liveCdn: false, stored: false };
  if (input.buffer.length <= 0 || input.buffer.length > MAX_MEDIA_BYTES) return { ok: false, code: "media_too_large", liveCdn: false, stored: false };
  const parsed = readPng(input.buffer);
  if (!parsed || parsed.width < 16 || parsed.height < 16 || parsed.width > 4096 || parsed.height > 4096) {
    return { ok: false, code: "invalid_dimensions", liveCdn: false, stored: false };
  }
  const sha256 = crypto.createHash("sha256").update(input.buffer).digest("hex");
  if (input.expectedSha256 && input.expectedSha256 !== sha256) return { ok: false, code: "INTEGRITY_FAILED", liveCdn: false, stored: false };
  const directory = input.directory || nodePath.join(os.tmpdir(), "buzzard-local-media");
  if (nodePath.basename(directory).startsWith("buzzard_guardian")) return { ok: false, code: "GUARDIAN_PATH_FORBIDDEN", stored: false };
  fs.mkdirSync(directory, { recursive: true });
  const id = `med_${sha256.slice(0, 16)}`;
  const fileName = `${id}.png`;
  if (fileName.includes("..") || fileName.includes("/")) return { ok: false, code: "UNSAFE_NAME", stored: false };
  const file = nodePath.join(directory, fileName);
  fs.writeFileSync(file, input.buffer, { mode: 0o600 });
  const row = {
    id,
    productId,
    ownerId,
    mime: "image/png",
    width: parsed.width,
    height: parsed.height,
    bytes: input.buffer.length,
    sha256,
    cacheGeneration: 1,
    public: input.public === true,
    thumbnail: { width: 128, height: 128, bytes: null, code: "ENCODER_NOT_CONFIGURED" },
    file,
    liveCdn: false,
  };
  localMedia.set(id, row);
  return {
    ok: true,
    code: "STORED_LOCAL",
    id,
    productId,
    mime: row.mime,
    width: row.width,
    height: row.height,
    bytes: row.bytes,
    sha256,
    cacheGeneration: 1,
    thumbnail: row.thumbnail,
    liveCdn: false,
    stored: true,
  };
}

function readLocalMedia({ id, readerId } = {}) {
  const row = localMedia.get(id);
  if (!row) return { ok: false, code: "MEDIA_NOT_FOUND", liveCdn: false };
  if (!row.public && readerId !== row.ownerId) return { ok: false, code: "ACCESS_DENIED", liveCdn: false };
  const buffer = fs.readFileSync(row.file);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  if (sha256 !== row.sha256) return { ok: false, code: "INTEGRITY_FAILED", liveCdn: false };
  return { ok: true, id, productId: row.productId, sha256, bytes: buffer.length, cacheGeneration: row.cacheGeneration, liveCdn: false };
}

function invalidateLocalMedia(id) {
  const row = localMedia.get(id);
  if (!row) return { ok: false, code: "MEDIA_NOT_FOUND", cdnPurged: false };
  row.cacheGeneration += 1;
  return { ok: true, id, cacheGeneration: row.cacheGeneration, cdnPurged: false, liveCdn: false };
}

function deleteLocalMedia({ id, ownerId } = {}) {
  const row = localMedia.get(id);
  if (!row) return { ok: false, code: "MEDIA_NOT_FOUND", liveCdn: false };
  if (ownerId !== row.ownerId) return { ok: false, code: "ACCESS_DENIED", deleted: false };
  fs.unlinkSync(row.file);
  localMedia.delete(id);
  return { ok: true, code: "DELETED", id, deleted: true, liveCdn: false };
}

function getCdnWarmAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearCdnWarmState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
  for (const row of localMedia.values()) {
    try { fs.unlinkSync(row.file); } catch { /* already absent */ }
  }
  localMedia.clear();
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestCdnWarm,
  encodeAdapter,
  storeLocalMedia,
  readLocalMedia,
  invalidateLocalMedia,
  deleteLocalMedia,
  evaluateCdnSafety,
  getCdnWarmAudit,
  clearCdnWarmState,
};
