/**
 * T-15.3 CDN warm readiness.
 * A warm plan stays local. No CDN host is contacted and nothing is deployed.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const nodePath = require("path");
const { spawnSync } = require("child_process");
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
const ENCODE_SCRIPT = nodePath.join(__dirname, "localImageEncode.py");
const MIME_BY_KIND = Object.freeze({
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
});
const EXT_BY_KIND = Object.freeze({ png: "png", jpeg: "jpg", webp: "webp", avif: "avif" });
let encoderProbe = null;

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

function detectKind(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.subarray(0, 8).equals(png)) return "png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
  const head = buffer.subarray(0, Math.min(buffer.length, 32)).toString("ascii");
  if (head.includes("ftyp") && (head.includes("avif") || head.includes("avis"))) return "avif";
  return null;
}

function runEncoder(payload) {
  const result = spawnSync("python3", [ENCODE_SCRIPT], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    timeout: 20000,
    maxBuffer: 1024 * 1024,
  });
  if (result.error && result.error.code === "ENOENT") return { ok: false, code: "ENCODER_NOT_CONFIGURED", liveCdn: false };
  let parsed = null;
  try { parsed = JSON.parse(result.stdout || ""); } catch { parsed = null; }
  if (parsed && (parsed.ok === true || parsed.code)) return parsed;
  return { ok: false, code: "ENCODE_FAILED", liveCdn: false };
}

function probeEncoder() {
  if (encoderProbe) return encoderProbe;
  const result = runEncoder({ probe: true });
  encoderProbe = result.ok === true ? result : { ok: false, webp: false, avif: false };
  return encoderProbe;
}

function encodeAdapter(format, buffer) {
  if (format !== "webp" && format !== "avif") {
    return { ok: false, code: "UNSUPPORTED_FORMAT", format: format || null, output: null, liveCdn: false };
  }
  const probe = probeEncoder();
  if (!probe.ok || probe[format] !== true) {
    return { ok: false, code: "ENCODER_NOT_CONFIGURED", format, output: null, thumbnail: null, liveCdn: false };
  }
  return { ok: true, code: "ENCODER_READY", format, output: null, receivedBytes: Buffer.isBuffer(buffer), liveCdn: false };
}

function unlinkQuiet(file) {
  if (!file) return;
  try { fs.unlinkSync(file); } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function storeLocalMedia(input = {}) {
  const safety = evaluateCdnSafety();
  if (!safety.ok) return { ok: false, code: safety.code, liveCdn: false, stored: false };
  if (input.remoteUrl) return { ok: false, code: "remote_fetch_denied", liveCdn: false, stored: false };
  const ownerId = String(input.ownerId || "").trim();
  const productId = String(input.productId || "").trim();
  if (!ownerId || !productId.startsWith("pim_")) return { ok: false, code: "MEDIA_OWNER_REQUIRED", liveCdn: false, stored: false };
  if (input.format && input.format !== "webp" && input.format !== "avif") {
    return { ok: false, code: "UNSUPPORTED_FORMAT", format: input.format, output: null, liveCdn: false, stored: false };
  }
  if (!Buffer.isBuffer(input.buffer)) return { ok: false, code: "invalid_media_format", liveCdn: false, stored: false };
  if (input.buffer.length <= 0 || input.buffer.length > MAX_MEDIA_BYTES) return { ok: false, code: "media_too_large", liveCdn: false, stored: false };
  const kind = detectKind(input.buffer);
  if (!kind || !MIME_BY_KIND[kind]) return { ok: false, code: "invalid_media_format", liveCdn: false, stored: false };
  if (input.mime !== MIME_BY_KIND[kind]) return { ok: false, code: "MIME_MISMATCH", liveCdn: false, stored: false };
  const sha256 = crypto.createHash("sha256").update(input.buffer).digest("hex");
  if (input.expectedSha256 && input.expectedSha256 !== sha256) return { ok: false, code: "INTEGRITY_FAILED", liveCdn: false, stored: false };
  const probe = probeEncoder();
  if (!probe.ok || probe.webp !== true || probe.avif !== true) {
    return { ok: false, code: "ENCODER_NOT_CONFIGURED", liveCdn: false, stored: false };
  }
  const directory = nodePath.resolve(input.directory || nodePath.join(os.tmpdir(), "buzzard-local-media"));
  if (nodePath.basename(directory).startsWith("buzzard_guardian")) return { ok: false, code: "GUARDIAN_PATH_FORBIDDEN", stored: false };
  const id = `med_${sha256.slice(0, 16)}`;
  if (!/^med_[a-f0-9]{16}$/.test(id)) return { ok: false, code: "UNSAFE_NAME", stored: false };
  const originalName = `${id}.${EXT_BY_KIND[kind]}`;
  const original = nodePath.join(directory, originalName);
  const partial = `${original}.partial`;
  const created = [];
  const cleanup = () => {
    [partial, original, nodePath.join(directory, `${id}.webp`), nodePath.join(directory, `${id}.avif`), nodePath.join(directory, `${id}.thumb.webp`)]
      .forEach(unlinkQuiet);
  };
  try {
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(partial, input.buffer, { mode: 0o600 });
    created.push(partial);
    const encoded = runEncoder({ source: partial, directory, stem: id });
    if (!encoded.ok) {
      cleanup();
      return { ok: false, code: encoded.code || "ENCODE_FAILED", liveCdn: false, stored: false };
    }
    fs.renameSync(partial, original);
    created[0] = original;
    const rooted = fs.realpathSync(directory);
    const derivatives = encoded.derivatives || {};
    for (const role of ["webp", "avif", "thumbnail"]) {
      const item = derivatives[role];
      if (!item || !item.file || !item.sha256 || nodePath.dirname(fs.realpathSync(item.file)) !== rooted) {
        cleanup();
        return { ok: false, code: "ENCODE_FAILED", liveCdn: false, stored: false };
      }
      const body = fs.readFileSync(item.file);
      const hash = crypto.createHash("sha256").update(body).digest("hex");
      if (hash !== item.sha256 || body.length !== item.bytes || body.length <= 0) {
        cleanup();
        return { ok: false, code: "INTEGRITY_FAILED", liveCdn: false, stored: false };
      }
      created.push(item.file);
    }
    const thumb = derivatives.thumbnail;
    if (thumb.width !== 128 || thumb.height !== 128) {
      cleanup();
      return { ok: false, code: "ENCODE_FAILED", liveCdn: false, stored: false };
    }
    const row = {
      id,
      productId,
      ownerId,
      mime: MIME_BY_KIND[kind],
      width: encoded.width,
      height: encoded.height,
      bytes: input.buffer.length,
      sha256,
      cacheGeneration: 1,
      public: input.public === true,
      file: original,
      files: created.slice(),
      derivatives,
      thumbnail: thumb,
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
      thumbnail: thumb,
      derivatives,
      liveCdn: false,
      stored: true,
    };
  } catch {
    cleanup();
    return { ok: false, code: "ENCODE_FAILED", liveCdn: false, stored: false };
  }
}

function readLocalMedia({ id, readerId, variant = "original" } = {}) {
  const row = localMedia.get(id);
  if (!row) return { ok: false, code: "MEDIA_NOT_FOUND", liveCdn: false };
  if (!row.public && readerId !== row.ownerId) return { ok: false, code: "ACCESS_DENIED", liveCdn: false };
  const target = variant === "original"
    ? { file: row.file, sha256: row.sha256, bytes: row.bytes }
    : row.derivatives?.[variant];
  if (!target) return { ok: false, code: "MEDIA_NOT_FOUND", liveCdn: false };
  const buffer = fs.readFileSync(target.file);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  if (sha256 !== target.sha256) return { ok: false, code: "INTEGRITY_FAILED", liveCdn: false };
  return {
    ok: true,
    id,
    variant,
    productId: row.productId,
    sha256,
    bytes: buffer.length,
    file: target.file,
    cacheGeneration: row.cacheGeneration,
    liveCdn: false,
  };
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
  const files = row.files || [row.file];
  try {
    files.forEach(unlinkQuiet);
  } catch {
    return { ok: false, code: "DELETE_FAILED", deleted: false, liveCdn: false };
  }
  const left = files.filter((file) => fs.existsSync(file));
  if (left.length > 0) return { ok: false, code: "DELETE_FAILED", deleted: false, liveCdn: false };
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
    for (const file of row.files || [row.file]) unlinkQuiet(file);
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
