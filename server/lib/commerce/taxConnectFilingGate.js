/**
 * T-16.3 Tax Connect filing readiness.
 * A filing draft stays local. No tax authority is contacted and nothing is filed.
 */
const crypto = require("crypto");
const { PRODUCTION_SAFETY_LOCK } = require("./productionSafetyLock");
const { checkProductionSafety } = require("../pim/productionSafetyGate");
const { evaluateEgress } = require("../security/egressPolicy");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { estimateVat, AB27, SNAPSHOT } = require("./ab27Tax");
const { calculateTax } = require("./taxProvider");
const { submitFiling } = require("./taxConnect");
const { submitElster } = require("./germanyTaxPath");
const { decideOutcome, classifyGoods } = require("./sanctionsScreen");
const { screenTrade } = require("./ab27Logistics");
const { exchangeClassification } = require("./taxCustomsBridge");
const { acceptLegalRequest } = require("../compliance/legalRequest");
const { fileDeclaration } = require("../buzzardNative/core/customs/engine");

const ARM_FLAG = "BUZZARD_TAX_CONNECT_ARMED";
const HOST_FLAG = "BUZZARD_TAX_CONNECT_HOST";
const SECRET_KEYS = /api.?key|authorization|secret|token|password|email|customer|vatid|iban|taxid/i;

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
  if (request.taxConnectArmed !== undefined) return request.taxConnectArmed === true;
  return process.env[ARM_FLAG] === "1";
}

function dryRunRequested(request) {
  if (request.dryRun !== undefined) return request.dryRun !== false;
  return process.env.BUZZARD_TAX_CONNECT_DRY_RUN !== "0";
}

function secretOf(request) {
  return request.apiKey || request.vatId || process.env.BUZZARD_TAX_CONNECT_KEY || "";
}

function evaluateTaxConnectSafety(lock = PRODUCTION_SAFETY_LOCK) {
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
    filed: false,
    submitted: false,
    connected: false,
    authorityCalled: false,
    networkAttempted: false,
    paymentCaptured: false,
    refundIssued: false,
    customsSubmitted: false,
    dataReleased: false,
    salesEnabled: false,
    live: false,
    dutyAsserted: false,
    sanctionsLive: false,
    legalClassification: false,
    chargeable: false,
    vatRateVerified: false,
    finalized: false,
    advantageApplied: false,
    duplicateOperation: false,
    retryAllowed: false,
    uncertain: false,
    credentialsAreNotArming: true,
    ...extra,
    filed: false,
    submitted: false,
    connected: false,
    authorityCalled: false,
    networkAttempted: false,
    paymentCaptured: false,
    refundIssued: false,
    customsSubmitted: false,
    dataReleased: false,
    salesEnabled: false,
    live: false,
    dutyAsserted: false,
    sanctionsLive: false,
    legalClassification: false,
    chargeable: false,
    vatRateVerified: false,
    finalized: false,
    advantageApplied: false,
  };
}

function block(request, code, extra = {}) {
  const secret = secretOf(request);
  const result = scrub(seal({ code, ...extra }), secret);
  recordAudit({ code, filed: false, submitted: false }, secret);
  return result;
}

function remember(request, key, result) {
  const secret = secretOf(request);
  const safe = scrub(result, secret);
  terminal.set(key, safe);
  if (safe.uncertain === true) pending.set(key, safe);
  recordAudit({
    code: safe.code,
    country: safe.country || null,
    filed: false,
    uncertain: safe.uncertain === true,
  }, secret);
  return safe;
}

function operationKey(parts) {
  return `tax_${crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24)}`;
}

function filingFigures(request) {
  const country = String(request.country || "").trim().toUpperCase();
  const period = String(request.period || "").trim();
  const netAmount = request.netAmount;
  if (!country) return { ok: false, code: "country_required" };
  if (!period) return { ok: false, code: "invalid_period" };
  if (typeof netAmount !== "number" || !Number.isFinite(netAmount) || netAmount < 0) {
    return { ok: false, code: "invalid_tax_amount" };
  }
  if (request.asOf && request.asOf !== SNAPSHOT.retrievedAt) {
    return { ok: false, code: "historical_rate_unverified" };
  }
  if (request.vatId) return { ok: false, code: "vat_id_not_verified" };
  const scheme = String(request.scheme || "").toUpperCase();
  if (scheme === "OSS" || scheme === "IOSS") return { ok: false, code: "oss_ioss_not_filed" };
  const estimate = estimateVat({ country, netAmount });
  if (!estimate.ok) return { ok: false, code: "vat_unknown", country };
  const cart = calculateTax({ country, subtotal: netAmount, discount: Number(request.discount) || 0 });
  if (!cart.ok) return { ok: false, code: "tax_rate_unknown", country };
  if (cart.rate !== estimate.rate) return { ok: false, code: "tax_inconsistent" };
  if (!request.discount && cart.tax !== estimate.vat) return { ok: false, code: "tax_inconsistent" };
  if (estimate.chargeable !== true || estimate.vatRateVerified !== true) {
    return { ok: true, country, period, estimate, cart, collectable: false, chargeable: false, finalized: false };
  }
  return { ok: true, country, period, estimate, cart, collectable: true, chargeable: true, finalized: true };
}

function tradeCheck(request, country) {
  const origin = String(request.origin || "DE").toUpperCase();
  const destination = String(request.destination || country).toUpperCase();
  const intra = (AB27.includes(origin) || origin === "GR") && (AB27.includes(destination) || destination === "GR");
  if (request.customs) {
    const exchange = exchangeClassification({
      hsCode: request.customs.hsCode,
      originCountry: request.customs.originCountry || origin,
      destCountry: request.customs.destCountry || destination,
      vatKnown: request.customs.vatKnown,
      dualUse: request.customs.dualUse,
      licenseOk: request.customs.licenseOk,
    });
    if (exchange.hold === true || exchange.ok !== true) {
      return { ok: false, code: "customs_incomplete", reason: exchange.reason || exchange.code };
    }
  }
  if (!intra) {
    const lane = screenTrade({ origin, destination, goodsCode: request.goodsCode, value: request.netAmount });
    return {
      ok: false,
      code: "outside_union_review",
      trade: "external",
      lane: lane.code,
      duty: null,
      importVat: null,
    };
  }
  return { ok: true, trade: "intra_eu", duty: null, importVat: null };
}

function sanctionsCheck(request) {
  if (!request.screening) return { ok: true, outcome: "not_screened_live" };
  const decision = decideOutcome(request.screening);
  if (decision.outcome === "PROHIBITED") return { ok: false, code: "listed_party", outcome: decision.outcome };
  return { ok: false, code: "sanctions_human_review", outcome: decision.outcome, decision: decision.code };
}

function legalCheck(request) {
  if (request.discloseCustomer === true) {
    return { ok: false, code: "customer_data_not_released" };
  }
  if (request.otherMemberState === true) {
    return { ok: false, code: "eu_central_approval_required" };
  }
  if (request.legalRequest) {
    const accepted = acceptLegalRequest(request.legalRequest);
    if (accepted.dataReleased === true || accepted.released === true) {
      return { ok: false, code: "customer_data_not_released" };
    }
    return { ok: true, legal: accepted.code };
  }
  return { ok: true, legal: null };
}

async function requestTaxConnectFiling(request = {}, options = {}) {
  const safety = evaluateTaxConnectSafety();
  if (!safety.ok) return block(request, safety.code);
  const figures = filingFigures(request);
  if (!figures.ok) return block(request, figures.code, { country: figures.country });
  const trade = tradeCheck(request, figures.country);
  if (!trade.ok) return block(request, trade.code, { country: figures.country, trade: trade.trade, duty: null, importVat: null });
  const sanctions = sanctionsCheck(request);
  if (!sanctions.ok) return block(request, sanctions.code, { country: figures.country, sanctionsOutcome: sanctions.outcome });
  const legal = legalCheck(request);
  if (!legal.ok) {
    const accepted = acceptLegalRequest(request.legalRequest || { requestId: "not-released" });
    return block(request, legal.code, {
      country: figures.country,
      legalCode: accepted.code,
    });
  }
  const goods = classifyGoods(request.classification || {});
  const declaration = fileDeclaration();
  const elster = figures.country === "DE" ? submitElster() : null;
  const key = operationKey([
    request.idempotencyKey || "",
    figures.country,
    figures.period,
    String(figures.estimate.net),
  ]);
  if (pending.has(key) || terminal.has(key)) {
    const prior = pending.get(key) || terminal.get(key);
    return { ...prior, duplicateOperation: true, retryAllowed: false, networkAttempted: false, filed: false, submitted: false };
  }
  const draft = {
    country: figures.country,
    period: figures.period,
    net: figures.estimate.net,
    vat: figures.estimate.vat,
    rate: figures.estimate.rate,
    cartTax: figures.cart.tax,
    gross: figures.estimate.gross,
    trade: trade.trade,
    duty: null,
    importVat: null,
    classificationBinding: goods.binding === true,
    customsFiled: declaration.ok === true,
    elsterCode: elster ? elster.code : null,
    filingEnabled: false,
  };
  if (!dryRunRequested(request)) {
    if (!armed(request)) return block(request, "tax_connect_not_armed", { idempotencyKey: key, country: figures.country });
    const host = String(request.approvedHost || process.env[HOST_FLAG] || "").trim().toLowerCase();
    if (!host) return block(request, "tax_authority_host_not_approved", { idempotencyKey: key, country: figures.country });
    const decision = evaluateEgress({
      destinationUrl: `https://${host}/filing`,
      payload: { classification: "finance" },
    });
    const queued = submitFiling(key);
    if (!decision.allowed) {
      return remember(request, key, seal({
        code: "egress_denied",
        idempotencyKey: key,
        egressCode: decision.code,
        authorityCode: queued.code,
        ...draft,
      }));
    }
    return remember(request, key, seal({
      code: "tax_connect_not_verified",
      idempotencyKey: key,
      authorityCode: queued.code,
      ...draft,
    }));
  }
  if (typeof options.transport === "function") {
    try {
      const response = await options.transport({ idempotencyKey: key });
      if (response?.uncertain === true || response?.status === 202) {
        return remember(request, key, seal({
          code: "pending_reconciliation",
          idempotencyKey: key,
          uncertain: true,
          ...draft,
        }));
      }
      if (Number(response?.status) >= 500 || response?.unavailable === true) {
        return remember(request, key, seal({
          code: "tax_authority_unavailable",
          idempotencyKey: key,
          ...draft,
        }));
      }
    } catch (error) {
      const uncertain = error?.name === "AbortError" || error?.code === "timeout" || error?.uncertain === true;
      return remember(request, key, seal({
        code: uncertain ? "pending_reconciliation" : "tax_authority_unavailable",
        idempotencyKey: key,
        uncertain,
        ...draft,
      }));
    }
  }
  return remember(request, key, seal({
    ok: true,
    code: "local_draft",
    idempotencyKey: key,
    ...draft,
  }));
}

function getTaxConnectFilingAudit() {
  return auditLog.map((entry) => ({ ...entry }));
}

function clearTaxConnectFilingState() {
  terminal.clear();
  pending.clear();
  auditLog.length = 0;
}

module.exports = {
  ARM_FLAG,
  HOST_FLAG,
  requestTaxConnectFiling,
  evaluateTaxConnectSafety,
  getTaxConnectFilingAudit,
  clearTaxConnectFilingState,
};
