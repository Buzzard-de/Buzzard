/**
 * T-9.2 textile readiness.
 * Validates a photo, a product size chart, and outfit eligibility.
 * No image is generated and no product, order, or publication is created.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ALLOWED_MIME, MAX_BYTES } = require("./cameraIntake");
const { ANGLES, runTryOn } = require("./tryOnPipeline");
const { imageModelAdapter } = require("./textileProgram");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");

const MIN_EDGE = 256;
const MAX_EDGE = 4096;
const STYLES = new Set(["daily", "workwear", "formal", "sport"]);
const INCOMPATIBLE = Object.freeze({
  formal: new Set(["sport"]),
  sport: new Set(["formal", "workwear"]),
  workwear: new Set(["sport"]),
  daily: new Set(),
});
const SECRET_KEYS = /path|url|email|name|street|address|phone|token|secret|photo|imagebytes|customer/i;
const auditLog = [];
const sessions = new Map();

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

function evaluateTextileSafety(lock = PRODUCTION_SAFETY_LOCK) {
  if (lock !== true) return { ok: false, code: "production_safety_lock" };
  const safety = checkProductionSafety();
  if (!safety.ok) {
    if (safety.issues.some((issue) => String(issue).includes("SALES_ENABLED"))) return { ok: false, code: "sales_locked" };
    return { ok: false, code: "production_safety_blocked" };
  }
  if (process.env.REAL_SUPPLIER_LIVE_IMPORT === "1") return { ok: false, code: "supplier_live_import_locked" };
  return { ok: true };
}

function closed(code, extra = {}, secret = "") {
  const result = {
    ok: false,
    code,
    live: false,
    liveVerified: false,
    imageGenerated: false,
    resultImage: null,
    fitGuarantee: false,
    guaranteedFit: false,
    estimatedFit: false,
    invented: false,
    orderCreated: false,
    published: false,
    advisory: true,
    trainingUse: false,
    marketingUse: false,
    stored: false,
    ...extra,
    imageGenerated: false,
    resultImage: null,
    orderCreated: false,
    published: false,
    live: false,
    liveVerified: false,
    networkAttempted: false,
  };
  recordAudit({ code, stored: result.stored === true }, secret);
  return scrub(result, secret);
}

function pngSize(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) return null;
  if (buffer.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), mime: "image/png" };
}

function jpegSize(buffer) {
  if (buffer.length < 11 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9) return null;
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buffer.length) return null;
    const startOfFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (startOfFrame) {
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5), mime: "image/jpeg" };
    }
    offset += 2 + length;
  }
  return null;
}

function readImage(buffer) {
  return pngSize(buffer) || jpegSize(buffer);
}

function holdAndRemove(buffer) {
  const file = path.join(os.tmpdir(), `buzzard-t92-${crypto.randomBytes(8).toString("hex")}`);
  try {
    fs.writeFileSync(file, buffer, { mode: 0o600 });
    fs.unlinkSync(file);
    return { removed: !fs.existsSync(file) };
  } catch {
    try { fs.unlinkSync(file); } catch { /* already absent */ }
    return { removed: false };
  }
}

function validateTryOnImage(input = {}) {
  const safety = evaluateTextileSafety();
  if (!safety.ok) return closed(safety.code);
  if (input.remoteUrl || input.modelUrl) return closed("remote_fetch_denied");
  if (input.purpose && input.purpose !== "try_on") return closed("purpose_not_allowed");
  if (input.consentPhoto !== true) return closed("CONSENT_REQUIRED");
  if (!Buffer.isBuffer(input.buffer)) return closed("image_required");
  if (!ALLOWED_MIME.has(input.mime)) return closed("invalid_image_format");
  if (input.buffer.length <= 0 || input.buffer.length > MAX_BYTES) return closed("image_too_large");
  const parsed = readImage(input.buffer);
  if (!parsed || parsed.mime !== input.mime) return closed("invalid_image_format");
  if (parsed.width < MIN_EDGE || parsed.height < MIN_EDGE || parsed.width > MAX_EDGE || parsed.height > MAX_EDGE) {
    return closed("invalid_dimensions");
  }
  const checklist = runTryOn({
    consentPhoto: true,
    angles: input.angles || ["front"],
    garmentId: input.garmentId,
  });
  if (checklist.code !== "VISION_MODEL_BLOCKED") {
    return closed(checklist.code, { stored: false, tempFileRemoved: false });
  }
  const held = holdAndRemove(input.buffer);
  if (!held.removed) return closed("temp_cleanup_failed", { stored: true, tempFileRemoved: false });
  if (input.modelHost) {
    const decision = evaluateEgress({
      destinationUrl: `https://${String(input.modelHost).trim().toLowerCase()}/v1/try-on`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return closed("egress_denied", {
        stored: false,
        tempFileRemoved: true,
        modelStatus: "BLOCKED",
        dependency: "EXTERNAL_MODEL_REQUIRED",
      });
    }
  }
  const model = imageModelAdapter();
  return closed("model_not_configured", {
    stored: false,
    tempFileRemoved: true,
    garmentId: checklist.garmentId,
    angles: checklist.angles,
    width: parsed.width,
    height: parsed.height,
    mime: parsed.mime,
    modelStatus: model.status,
    dependency: "EXTERNAL_MODEL_REQUIRED",
    checklistCode: checklist.code,
    visionRan: false,
  }, input.secret || "");
}

function numberInRange(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function recommendProductFit(input = {}) {
  const safety = evaluateTextileSafety();
  if (!safety.ok) return closed(safety.code);
  if (input.publish === true) return closed("publish_blocked");
  if (input.createOrder === true) return closed("order_blocked");
  const product = input.product;
  if (!product || typeof product.id !== "string" || !product.id || !product.categoryId) return closed("invalid_product");
  if (input.heightCm != null && !numberInRange(input.heightCm, 50, 230)) return closed("invalid_height", { productId: product.id, categoryId: product.categoryId });
  if (input.weightKg != null && !numberInRange(input.weightKg, 2, 250)) return closed("invalid_weight", { productId: product.id, categoryId: product.categoryId });
  const chart = Array.isArray(product.sizeChart) ? product.sizeChart : null;
  if (!chart || chart.length === 0) {
    return closed("missing_size_chart", { productId: product.id, categoryId: product.categoryId, size: null });
  }
  const labels = new Set(chart.map((row) => row && row.size).filter(Boolean));
  if (input.clothingSize != null && !labels.has(input.clothingSize)) {
    return closed("size_not_in_chart", { productId: product.id, categoryId: product.categoryId, size: null });
  }
  if (input.heightCm == null && input.weightKg == null && input.clothingSize == null) {
    return closed("insufficient_measurements", { productId: product.id, categoryId: product.categoryId, size: null });
  }
  const height = input.heightCm == null ? null : Number(input.heightCm);
  const weight = input.weightKg == null ? null : Number(input.weightKg);
  const match = chart.find((row) => {
    if (!row || !row.size) return false;
    if (input.clothingSize && row.size !== input.clothingSize) return false;
    if (height != null && (height < Number(row.heightMinCm) || height > Number(row.heightMaxCm))) return false;
    if (weight != null && (weight < Number(row.weightMinKg) || weight > Number(row.weightMaxKg))) return false;
    return height != null || weight != null || input.clothingSize != null;
  });
  if (!match) return closed("no_chart_match", { productId: product.id, categoryId: product.categoryId, size: null });
  return closed("estimated_fit", {
    ok: true,
    productId: product.id,
    categoryId: product.categoryId,
    size: match.size,
    estimatedFit: true,
    guaranteedFit: false,
    invented: false,
  });
}

function recommendProductOutfit(input = {}) {
  const safety = evaluateTextileSafety();
  if (!safety.ok) return closed(safety.code);
  if (input.publish === true) return closed("publish_blocked");
  if (input.createOrder === true) return closed("order_blocked");
  const products = Array.isArray(input.products) ? input.products : null;
  if (!products || products.length === 0) return closed("invalid_product");
  const ids = products.map((product) => product && product.id);
  if (ids.some((id) => typeof id !== "string" || !id) || new Set(ids).size !== ids.length) return closed("invalid_product");
  for (const product of products) {
    if (!product.categoryId || !STYLES.has(product.style) || !product.season || !product.colour) return closed("invalid_product");
  }
  const anchor = products.find((product) => product.id === input.anchorId);
  if (!anchor) return closed("missing_product");
  if (anchor.available !== true || anchor.eligible !== true) return closed("product_not_eligible", { productId: anchor.id, categoryId: anchor.categoryId });
  const matches = products.filter((product) => {
    if (product.id === anchor.id) return false;
    if (product.available !== true || product.eligible !== true) return false;
    if (product.season !== anchor.season && product.season !== "all" && anchor.season !== "all") return false;
    return !INCOMPATIBLE[anchor.style].has(product.style);
  }).map((product) => ({
    id: product.id,
    categoryId: product.categoryId,
    colour: product.colour,
    style: product.style,
    season: product.season,
  }));
  return closed("advisory_outfit", {
    ok: matches.length > 0,
    code: matches.length > 0 ? "advisory_outfit" : "no_compatible_product",
    anchorId: anchor.id,
    categoryId: anchor.categoryId,
    products: matches,
  });
}

function runLocalTryOnSession(input = {}) {
  const safety = evaluateTextileSafety();
  if (!safety.ok) return closed(safety.code);
  if (input.consentPhoto !== true) return closed("CONSENT_REQUIRED", { stored: false });
  if (input.remoteUrl || input.modelUrl || input.product?.imageUrl) return closed("remote_fetch_denied", { stored: false });
  const fit = recommendProductFit(input);
  if (fit.ok !== true) return fit;
  let image = null;
  if (input.buffer) {
    image = validateTryOnImage({ ...input, garmentId: input.garmentId || input.product?.id });
    if (image.code !== "model_not_configured") return image;
  }
  const outfit = Array.isArray(input.products) ? recommendProductOutfit(input) : null;
  const sessionId = `try_${crypto.randomBytes(6).toString("hex")}`;
  const session = {
    ok: true,
    code: image ? "TRYON_RECORDED" : "MEASUREMENT_ONLY",
    sessionId,
    garmentId: input.product.id,
    categoryId: input.product.categoryId,
    size: fit.size,
    estimatedFit: true,
    guaranteedFit: false,
    imageGenerated: false,
    resultImage: null,
    visionRan: false,
    live: false,
    stored: false,
    storedBytes: false,
    image: image ? { mime: image.mime, width: image.width, height: image.height } : null,
    model: imageModelAdapter(),
    outfit: outfit?.ok ? outfit.products : [],
    consent: true,
    deleted: false,
  };
  sessions.set(sessionId, { ...session, productId: input.product.id });
  recordAudit({ code: session.code, stored: false }, input.secret || "");
  return scrub(session, input.secret || "");
}

function deleteTryOnSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return closed("SESSION_NOT_FOUND", { stored: false });
  sessions.delete(sessionId);
  recordAudit({ code: "TRYON_DELETED", stored: false });
  return {
    ok: true,
    code: "DELETED",
    sessionId,
    deleted: ["session"],
    retainedBytes: false,
    storedBytes: false,
    imageGenerated: false,
    resultImage: null,
    live: false,
    trainingUse: false,
  };
}

function getTextileAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearTextileState() {
  auditLog.length = 0;
  sessions.clear();
}

module.exports = {
  MIN_EDGE,
  MAX_EDGE,
  ANGLES,
  validateTryOnImage,
  recommendProductFit,
  recommendProductOutfit,
  runLocalTryOnSession,
  deleteTryOnSession,
  evaluateTextileSafety,
  getTextileAudit,
  clearTextileState,
};
