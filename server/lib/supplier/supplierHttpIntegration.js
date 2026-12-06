/**
 * T-4.2 supplier HTTP read path.
 * Stays closed unless the existing safety gates and a separate arming flag are all on.
 * Reads are GET-only. A repeated operation reuses the first result.
 */
const { buildIdempotencyKey } = require("./supplierErrors");
const { redactSecrets } = require("./supplierRedact");
const {
  canAttemptLiveFetch,
  buildAuthHeaders,
  validateSupplierRecord,
  normalizeSupplierProduct,
} = require("./realSupplierConnector");

const completedReads = new Map();
const inflightReads = new Map();
const auditLog = [];

function scrub(value, secret) {
  if (!secret) return value;
  const encoded = JSON.stringify(value);
  if (!encoded.includes(secret)) return value;
  return JSON.parse(encoded.split(secret).join("[REDACTED]"));
}

function recordAudit(entry, secret) {
  const safe = scrub(redactSecrets(entry), secret);
  auditLog.push(safe);
  if (auditLog.length > 200) auditLog.shift();
  return safe;
}

function blockedResult(config, code, { networkAttempted = false, attempts = 0, operationId = null } = {}) {
  const secret = config._apiKeyRaw || "";
  const result = {
    ok: false,
    code,
    message: `Supplier HTTP read blocked (${code})`,
    supplierId: config.supplierCode || null,
    records: [],
    attempts,
    networkAttempted,
    operationId,
    duplicateOperation: false,
    retryable: code === "timeout" || code === "supplierUnavailable",
    live: false,
    liveConnectionVerified: false,
    purchased: false,
    orderSubmitted: false,
    pricesChanged: false,
    published: false,
  };
  recordAudit({
    operationId,
    supplierId: result.supplierId,
    code,
    ok: false,
    attempts,
    networkAttempted,
  }, secret);
  return scrub(result, secret);
}

function validateSupplierHttpPayload(payload, supplierCode) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, code: "feedInvalid" };
  }
  const declared = String(payload.supplierCode || payload.supplier_code || "").trim().toUpperCase();
  const expected = String(supplierCode || "").trim().toUpperCase();
  if (!declared || declared !== expected) {
    return { ok: false, code: "supplier_identity_mismatch" };
  }
  const rows = payload.products || payload.records;
  if (!Array.isArray(rows)) return { ok: false, code: "feedInvalid" };

  const records = [];
  for (const row of rows) {
    const stock = Number(row?.stock ?? row?.quantity);
    if (!Number.isFinite(stock) || stock < 0) {
      return { ok: false, code: "feedInvalid" };
    }
    const validation = validateSupplierRecord(row);
    if (!validation.ok) return { ok: false, code: "feedInvalid" };
    records.push(normalizeSupplierProduct({ ...row, stock }, supplierCode));
  }
  if (!records.length) return { ok: false, code: "feedInvalid" };
  return { ok: true, records };
}

function parsePayload(response) {
  if (response && Object.prototype.hasOwnProperty.call(response, "body")) {
    if (typeof response.body === "string") return JSON.parse(response.body);
    return response.body;
  }
  if (typeof response?.bodyText === "string") return JSON.parse(response.bodyText);
  throw Object.assign(new Error("invalid supplier payload"), { code: "feedInvalid" });
}

async function defaultTransport({ url, method, headers, signal }) {
  const { guardedFetch } = require("../security/egressGuard");
  const gated = await guardedFetch(url, { method, headers, signal, redirect: "manual" }, { ping: true });
  if (gated.blocked) {
    const error = new Error(gated.decision?.code || "EGRESS_DENIED");
    error.code = "supplier_egress_denied";
    error.reachedNetwork = gated.reachedNetwork === true;
    throw error;
  }
  const text = await gated.response.text();
  return { status: gated.response.status, bodyText: text };
}

async function performRead(config, options, operationId) {
  const secret = config._apiKeyRaw || "";
  const method = "GET";
  if (options.method && String(options.method).toUpperCase() !== "GET") {
    return blockedResult(config, "operation_not_idempotent", { operationId });
  }

  const limit = Math.min(Number(options.limit) || 100, 1000);
  let url;
  try {
    url = new URL(config.apiUrl);
  } catch {
    return blockedResult(config, "feedInvalid", { operationId });
  }
  url.searchParams.set("limit", String(limit));

  const headers = buildAuthHeaders(config);
  const transport = options.transport || defaultTransport;
  const maxAttempts = Math.min(Math.max(Number(config.maxRetries) || 1, 1), 3);
  const timeoutMs = Math.min(Math.max(Number(config.timeoutMs) || 1000, 1), 30000);
  const retryDelayMs = config.retryDelayMs === undefined ? 0 : Number(config.retryDelayMs);
  let last = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    let timer;
    const request = Promise.resolve().then(() => transport({
      url: url.toString(),
      method,
      headers,
      signal: controller.signal,
      timeoutMs,
    }));
    request.catch(() => {});
    try {
      const response = await Promise.race([
        request,
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            const error = new Error("supplier timeout");
            error.name = "AbortError";
            error.code = "timeout";
            reject(error);
          }, timeoutMs);
        }),
      ]);
      clearTimeout(timer);
      const status = Number(response?.status || 0);
      if (status === 401 || status === 403) {
        return blockedResult(config, "authenticationFailed", {
          networkAttempted: true,
          attempts: attempt,
          operationId,
        });
      }
      if (status >= 500 || status === 0) {
        last = blockedResult(config, "supplierUnavailable", {
          networkAttempted: true,
          attempts: attempt,
          operationId,
        });
      } else if (status !== 200) {
        return blockedResult(config, "feedInvalid", {
          networkAttempted: true,
          attempts: attempt,
          operationId,
        });
      } else {
        let payload;
        try {
          payload = parsePayload(response);
        } catch {
          return blockedResult(config, "feedInvalid", {
            networkAttempted: true,
            attempts: attempt,
            operationId,
          });
        }
        const validated = validateSupplierHttpPayload(payload, config.supplierCode);
        if (!validated.ok) {
          return blockedResult(config, validated.code, {
            networkAttempted: true,
            attempts: attempt,
            operationId,
          });
        }
        const result = scrub({
          ok: true,
          code: "supplier_http_read",
          message: "Supplier HTTP read accepted",
          supplierId: config.supplierCode,
          records: validated.records,
          attempts: attempt,
          networkAttempted: true,
          operationId,
          duplicateOperation: false,
          retryable: false,
          live: false,
          liveConnectionVerified: false,
          purchased: false,
          orderSubmitted: false,
          pricesChanged: false,
          published: false,
        }, secret);
        recordAudit({
          operationId,
          supplierId: config.supplierCode,
          code: result.code,
          ok: true,
          attempts: attempt,
          networkAttempted: true,
        }, secret);
        return result;
      }
    } catch (error) {
      clearTimeout(timer);
      if (error?.code === "supplier_egress_denied") {
        return blockedResult(config, "supplier_egress_denied", {
          networkAttempted: error.reachedNetwork === true,
          attempts: attempt,
          operationId,
        });
      }
      const code = error?.name === "AbortError" || error?.code === "timeout" ? "timeout" : "supplierUnavailable";
      last = blockedResult(config, code, {
        networkAttempted: true,
        attempts: attempt,
        operationId,
      });
    }

    if (attempt < maxAttempts && retryDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  return last || blockedResult(config, "supplierUnavailable", { operationId });
}

async function executeSupplierCatalogRead(config, options = {}) {
  const gate = canAttemptLiveFetch(config);
  if (!gate.ok) {
    return blockedResult(config, gate.reason);
  }

  const operationId = buildIdempotencyKey({
    supplierId: config.supplierCode,
    action: "catalog-read",
    payload: { url: config.apiUrl, limit: Math.min(Number(options.limit) || 100, 1000) },
  });

  if (completedReads.has(operationId)) {
    const cached = completedReads.get(operationId);
    return { ...cached, duplicateOperation: true, networkAttempted: false, attempts: 0 };
  }
  if (inflightReads.has(operationId)) {
    const shared = await inflightReads.get(operationId);
    return { ...shared, duplicateOperation: true, networkAttempted: false, attempts: 0 };
  }

  let resolveRun;
  const pending = new Promise((resolve) => {
    resolveRun = resolve;
  });
  inflightReads.set(operationId, pending);

  try {
    const result = await performRead(config, options, operationId);
    if (result.ok) completedReads.set(operationId, result);
    resolveRun(result);
    return result;
  } catch {
    const result = blockedResult(config, "supplierUnavailable", { operationId, networkAttempted: true, attempts: 1 });
    resolveRun(result);
    return result;
  } finally {
    inflightReads.delete(operationId);
  }
}

function getSupplierHttpAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearSupplierHttpState() {
  completedReads.clear();
  inflightReads.clear();
  auditLog.length = 0;
}

module.exports = {
  executeSupplierCatalogRead,
  validateSupplierHttpPayload,
  getSupplierHttpAudit,
  clearSupplierHttpState,
};
