/**
 * T-20.2 external load-harness readiness.
 * A local sample is not a production load certificate. No harness host is contacted.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { PRODUCTION_SAFETY_LOCK } = require("../commerce/productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { searchAndSort } = require("../pim/catalogSearchSort");
const { calculateVatAmount } = require("../commerce/ab27Tax");
const { createDurableTaskQueue } = require("../pusat/durableTaskQueue");
const { storeLocalMedia, clearCdnWarmState } = require("../storefront/cdnWarmGate");

function percentile(samples, p) {
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

const ARM_FLAG = "BUZZARD_LOAD_HARNESS_ARMED";
const HOST_FLAG = "BUZZARD_LOAD_HARNESS_HOST";
const MAX_ROWS = 200;
const MAX_ITERATIONS = 5;
const MAX_MEASURE_ITERATIONS = 20;
const MAX_MEASURE_CONCURRENCY = 4;
const MAX_MEASURE_MS = 3000;
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer/i;
const FINANCIAL = new Set(["payment", "supplier", "refund", "capture"]);

const terminal = new Map();
const pending = new Map();
const auditLog = [];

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
  if (request.loadHarnessArmed !== undefined) return request.loadHarnessArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_LOAD_HARNESS_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || process.env.LOAD_HARNESS_TOKEN || "";
}

function evaluateLoadSafety(lock = PRODUCTION_SAFETY_LOCK) {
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

function seal(extra = {}) {
  return {
    ok: false,
    harnessConnected: false,
    productionCertified: false,
    productionVerification: false,
    networkAttempted: false,
    completed: false,
    retryAllowed: false,
    uncertain: false,
    salesEnabled: false,
    duplicateOperation: false,
    credentialsAreNotArming: true,
    ...extra,
    harnessConnected: false,
    productionCertified: false,
    productionVerification: false,
    networkAttempted: false,
    salesEnabled: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, harnessConnected: false, productionCertified: false }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({
    code: safe.code,
    harnessConnected: false,
    productionCertified: false,
    uncertain: safe.uncertain === true,
  }, secret);
  return safe;
}

function operationKey(parts) {
  return `load_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function targetsProduction(request) {
  const target = String(request.target || request.host || "").toLowerCase();
  const ports = Array.isArray(request.ports) ? request.ports : [];
  return request.production === true
    || target.includes("production")
    || ports.includes(3000)
    || ports.includes(3001);
}

function localSample(request) {
  const rows = Number(request.rows);
  const iterations = Number(request.iterations);
  const concurrency = Number(request.concurrency || 1);
  if (!Number.isInteger(rows) || rows < 1 || rows > MAX_ROWS) return { ok: false, code: "local_sample_capped" };
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return { ok: false, code: "local_sample_capped" };
  if (concurrency !== 1) return { ok: false, code: "local_sample_capped" };
  const items = Array.from({ length: rows }, (_, index) => ({
    sku: `SYN-${index}`,
    title: `Synthetic ${index % 10}`,
    price: (index % 25) + 1,
    stock: index % 5,
  }));
  const samples = [];
  for (let pass = 0; pass < iterations; pass += 1) {
    const started = process.hrtime.bigint();
    const sorted = searchAndSort(items, { q: "synthetic", sort: "price", order: "asc" });
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    if (sorted.liveIndex !== false || sorted.items.length === 0) return { ok: false, code: "search_failed" };
    samples.push(ms);
  }
  return {
    ok: true,
    rows,
    iterations,
    concurrency: 1,
    p50Ms: percentile(samples, 50),
    p95Ms: percentile(samples, 95),
    maxMs: Math.max(...samples),
  };
}

async function requestLoadHarness(request = {}, options = {}) {
  const safety = evaluateLoadSafety();
  if (!safety.ok) return block(request, safety.code);
  if (targetsProduction(request)) return block(request, "production_load_forbidden");
  if (FINANCIAL.has(String(request.operation || ""))) {
    return block(request, "uncertain_operation_not_retried", { retryAllowed: false });
  }
  if (request.databaseAvailable === false) return block(request, "database_unavailable", { completed: false });
  if (request.workerState === "timeout") return block(request, "worker_timeout", { completed: false });
  if (request.providerStatus === "invalid") return block(request, "invalid_provider_response", { completed: false });
  if (request.memoryPressure === true) return block(request, "memory_pressure_not_induced", { completed: false });
  const key = operationKey([
    request.idempotencyKey || "",
    String(request.localSynthetic === true),
    String(request.rows || ""),
    String(request.iterations || ""),
    String(request.operation || ""),
  ]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return {
      ...prior,
      duplicateOperation: true,
      retryAllowed: false,
      networkAttempted: false,
      harnessConnected: false,
      productionCertified: false,
    };
  }
  let sample = null;
  if (request.localSynthetic === true) {
    sample = localSample(request);
    if (!sample.ok) return block(request, sample.code);
  }
  const shared = {
    idempotencyKey: key,
    environment: "isolated synthetic, single process",
    concurrency: 1,
    sample,
  };
  if (!dryRunRequested(request)) {
    if (!armed(request)) return remember(request, key, seal({ code: "load_harness_not_armed", ...shared }));
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return remember(request, key, seal({ code: "harness_host_not_approved", ...shared }));
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/load`,
      payload: { classification: "public" },
    });
    if (!decision.allowed) {
      return remember(request, key, seal({ code: "egress_denied", egressCode: decision.code, ...shared }));
    }
    return remember(request, key, seal({ code: "load_harness_not_verified", ...shared }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({ code: "pending_reconciliation", uncertain: true, completed: false, ...shared }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, seal({ code: "harness_unavailable", completed: false, ...shared }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "harness_unavailable",
        uncertain,
        completed: false,
        ...shared,
      }));
    }
  }
  return remember(request, key, seal({
    code: request.localSynthetic === true ? "local_sample_not_certification" : "harness_not_connected",
    ...shared,
  }));
}

function summarize(samples, failed) {
  const meanMs = samples.length ? samples.reduce((sum, value) => sum + value, 0) / samples.length : null;
  return {
    samples: samples.length,
    failed,
    meanMs,
    p50Ms: samples.length ? percentile(samples, 50) : null,
    p95Ms: samples.length ? percentile(samples, 95) : null,
    p99Ms: samples.length ? percentile(samples, 99) : null,
    measured: true,
    estimated: false,
  };
}

function timeCall(fn) {
  const started = process.hrtime.bigint();
  fn();
  return Number(process.hrtime.bigint() - started) / 1e6;
}

function tinyPng() {
  const file = path.join(os.tmpdir(), `buzzard-load-src-${process.pid}.png`);
  execFileSync("python3", ["-c", `
from PIL import Image
Image.new("RGB", (32, 24), (20, 40, 60)).save(${JSON.stringify(file)}, format="PNG")
`]);
  return fs.readFileSync(file);
}

function measureLocalPerformance(request = {}) {
  const safety = evaluateLoadSafety();
  if (!safety.ok) return { ok: false, code: safety.code, measured: false, estimated: false, productionCertified: false };
  if (targetsProduction(request)) {
    return { ok: false, code: "production_load_forbidden", measured: false, estimated: false, productionCertified: false, networkAttempted: false };
  }
  const iterations = Number(request.iterations == null ? 8 : request.iterations);
  const concurrency = Number(request.concurrency == null ? 1 : request.concurrency);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_MEASURE_ITERATIONS) {
    return { ok: false, code: "local_sample_capped", measured: false, estimated: false };
  }
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > MAX_MEASURE_CONCURRENCY) {
    return { ok: false, code: "local_sample_capped", measured: false, estimated: false };
  }
  const wallStart = process.hrtime.bigint();
  const cpuStart = process.cpuUsage();
  const memoryBefore = process.memoryUsage();
  const items = Array.from({ length: 40 }, (_, index) => ({
    sku: `SYN-${index}`,
    title: index % 2 === 0 ? "Synthetic hose" : "Synthetic bremsbelag",
    category: index % 3 === 0 ? "cat-01" : "cat-02",
    price: (index % 20) + 1,
    stock: index % 4,
    locale: ["de", "en", "tr", "ar"][index % 4],
  }));
  const labels = { de: "Schlauch", en: "hose", tr: "hortum", ar: "خرطوم" };
  const cart = [];
  const surfaces = {};
  const work = {
    search: () => searchAndSort(items, { q: "synthetic", sort: "price", order: "asc" }),
    category: () => items.filter((item) => item.category === "cat-01"),
    listing: () => items.slice().sort((left, right) => left.price - right.price).slice(0, 10),
    detail: () => items.find((item) => item.sku === "SYN-3"),
    price: () => calculateVatAmount({ net: 10, rate: 19 }),
    stock: () => items.reduce((sum, item) => sum + item.stock, 0),
    cart: () => { cart.push(items[0]); cart.pop(); },
    order: () => ({ id: "ord_syn_load", lines: [items[0]], currency: "EUR", persisted: false }),
    locale: () => ["de", "en", "tr", "ar"].map((code) => labels[code]),
    media: () => crypto.createHash("sha256").update(Buffer.from(items[0].sku)).digest("hex"),
  };
  let stoppedEarly = false;
  for (const [name, fn] of Object.entries(work)) {
    const samples = [];
    let failed = 0;
    for (let index = 0; index < iterations; index += 1) {
      if (Number(process.hrtime.bigint() - wallStart) / 1e6 > MAX_MEASURE_MS) {
        stoppedEarly = true;
        break;
      }
      try {
        for (let lane = 0; lane < concurrency; lane += 1) samples.push(timeCall(fn));
      } catch {
        failed += 1;
      }
    }
    surfaces[name] = summarize(samples, failed);
    if (stoppedEarly) break;
  }
  const queueSamples = [];
  let queueFailed = 0;
  let queueDelayMs = null;
  const dbPath = path.join(os.tmpdir(), `buzzard-load-queue-${process.pid}.sqlite`);
  try {
    const queuedAt = process.hrtime.bigint();
    const queue = createDurableTaskQueue({ dbPath });
    queue.registerWorker({ workerId: "load-worker", identity: "pusat" });
    const enqueued = queue.enqueue({ title: "load", ownerId: "pusat", assigneeId: "pusat", priority: "P1", idempotencyKey: "load-once" });
    const leased = queue.lease({ workerId: "load-worker" });
    queueDelayMs = Number(process.hrtime.bigint() - queuedAt) / 1e6;
    queueSamples.push(queueDelayMs);
    if (!enqueued.ok || !leased.ok) queueFailed += 1;
    const queryStarted = process.hrtime.bigint();
    const health = queue.health();
    surfaces.database = summarize([Number(process.hrtime.bigint() - queryStarted) / 1e6], health.ok ? 0 : 1);
    queue.close();
  } catch {
    queueFailed += 1;
  } finally {
    for (const suffix of ["", "-wal", "-shm"]) {
      try { fs.unlinkSync(dbPath + suffix); } catch { /* already absent */ }
    }
  }
  surfaces.queue = summarize(queueSamples, queueFailed);
  let mediaEncode = null;
  try {
    const buffer = tinyPng();
    const directory = path.join(os.tmpdir(), "buzzard-load-media");
    const encodeMs = timeCall(() => {
      const stored = storeLocalMedia({
        ownerId: "load-owner",
        productId: "pim_load_1",
        mime: "image/png",
        buffer,
        directory,
      });
      if (!stored.ok) throw new Error(stored.code || "ENCODE_FAILED");
    });
    mediaEncode = { ...summarize([encodeMs], 0), bytesWritten: true };
  } catch {
    mediaEncode = summarize([], 1);
  } finally {
    clearCdnWarmState();
  }
  surfaces.mediaEncode = mediaEncode;
  let recoveryFailed = 0;
  let recovered = false;
  try {
    timeCall(() => { throw new Error("injected"); });
  } catch {
    recoveryFailed += 1;
  }
  const recoveredMs = timeCall(() => items[0]);
  recovered = true;
  const elapsedMs = Number(process.hrtime.bigint() - wallStart) / 1e6;
  const cpu = process.cpuUsage(cpuStart);
  const memoryAfter = process.memoryUsage();
  const completed = Object.values(surfaces).reduce((sum, row) => sum + row.samples, 0);
  return {
    ok: true,
    code: "local_measurement",
    measured: true,
    estimated: false,
    productionCertified: false,
    harnessConnected: false,
    networkAttempted: false,
    scheduling: "single_process_burst",
    iterations,
    concurrency,
    stoppedEarly,
    elapsedMs,
    throughputPerSecond: elapsedMs > 0 ? (completed / elapsedMs) * 1000 : null,
    failed: Object.values(surfaces).reduce((sum, row) => sum + row.failed, 0) + recoveryFailed,
    surfaces,
    recovery: { failed: recoveryFailed, recovered, recoveredMs, measured: true, estimated: false },
    cpu: { userMicros: cpu.user, systemMicros: cpu.system, measured: true, estimated: false },
    memory: {
      heapUsedBefore: memoryBefore.heapUsed,
      heapUsedAfter: memoryAfter.heapUsed,
      rssAfter: memoryAfter.rss,
      measured: true,
      estimated: false,
    },
  };
}

function getLoadHarnessAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearLoadHarnessState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  MAX_ROWS,
  MAX_ITERATIONS,
  requestLoadHarness,
  measureLocalPerformance,
  MAX_MEASURE_ITERATIONS,
  MAX_MEASURE_CONCURRENCY,
  evaluateLoadSafety,
  getLoadHarnessAudit,
  clearLoadHarnessState,
};
