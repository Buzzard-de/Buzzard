/**
 * Narrow local Special16 status layer.
 * Does not import the 76-file source chain. No live customs, tax, carrier,
 * voice, payment, order, stock, or recovery action.
 */
const fs = require("fs");
const path = require("path");

const SAFETY = Object.freeze({
  live: false,
  production: false,
  productionReady: false,
  liveDial: false,
  externalNetworkCalled: false,
  moneyMoved: false,
  realOrder: false,
  liveShipment: false,
  purchased: false,
  stockBuy: "BLOCKED",
  egress: "DENY",
});

function flags(extra = {}) {
  return { ...SAFETY, ...extra };
}

function catalogPathStrings() {
  return [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve(process.cwd(), "server", "data", "buzzard.db"),
    "/workspace/server/data/buzzard.db",
    path.resolve("/workspace/server/data/buzzard.db"),
  ];
}

function isForbiddenDbPath(dbPath) {
  if (dbPath === undefined || dbPath === null || dbPath === "") return true;
  const resolved = path.resolve(String(dbPath));
  const base = path.basename(resolved);
  if (base === "buzzard.db" || base.startsWith("buzzard_guardian")) return true;
  if (catalogPathStrings().includes(resolved) || catalogPathStrings().includes(String(dbPath))) return true;
  if (resolved.includes(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) return true;
  try {
    const stat = fs.lstatSync(resolved);
    if (stat.isSymbolicLink()) {
      const target = path.resolve(path.dirname(resolved), fs.readlinkSync(resolved));
      return isForbiddenDbPath(target);
    }
    const real = fs.realpathSync(resolved);
    const realBase = path.basename(real);
    if (realBase === "buzzard.db" || catalogPathStrings().includes(real)) return true;
  } catch (err) {
    if (!err || err.code !== "ENOENT") return true;
  }
  return false;
}

function refuseDb(dbPath) {
  if (dbPath === undefined || dbPath === null) return null;
  if (isForbiddenDbPath(dbPath)) {
    return flags({ ok: false, code: "PRODUCTION_DB_LOCKED", productionDatabaseAccessed: false });
  }
  return null;
}

function screenSanctions({ origin, destination, country, listPresent = false } = {}) {
  const code = String(country || destination || origin || "").trim().toUpperCase();
  if (listPresent === true) {
    return flags({
      ok: false,
      decision: "UNKNOWN_NOT_CLEAR",
      code: "UNKNOWN_NOT_CLEAR",
      clear: false,
      hold: true,
      unknownNotClear: true,
      liveLists: false,
    });
  }
  if (!code || code === "UNKNOWN" || code.length !== 2) {
    return flags({
      ok: false,
      decision: "UNKNOWN_NOT_CLEAR",
      code: "UNKNOWN_NOT_CLEAR",
      clear: false,
      hold: true,
      unknownNotClear: true,
      country: code || null,
      liveLists: false,
    });
  }
  return flags({
    ok: false,
    decision: "UNKNOWN_NOT_CLEAR",
    code: "UNKNOWN_NOT_CLEAR",
    clear: false,
    hold: true,
    unknownNotClear: true,
    country: code,
    liveLists: false,
  });
}

function taxStatus({ country, rate, official = false } = {}) {
  const code = String(country || "").trim().toUpperCase();
  if (!code) {
    return flags({ ok: false, status: "UNKNOWN", country: null, official: false, deSeparate: true });
  }
  if (rate === undefined || rate === null || rate === "" || official !== true) {
    return flags({
      ok: false,
      status: "UNKNOWN",
      country: code,
      official: false,
      estimatedPresentedAsOfficial: false,
      deSeparate: code === "DE" || true,
      germanySeparate: code === "DE",
    });
  }
  return flags({
    ok: false,
    status: "UNKNOWN",
    country: code,
    official: false,
    estimatedPresentedAsOfficial: false,
    deSeparate: true,
    germanySeparate: code === "DE",
    note: "Local probe does not certify official tax rates.",
  });
}

function logisticsStatus({ carrierData = null, humanApproved = false } = {}) {
  return flags({
    ok: false,
    code: carrierData ? "BLOCKED" : "BLOCKED",
    gated: true,
    carrierConnected: false,
    liveShipment: false,
    shipmentCreated: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  });
}

function voiceStatus({ humanApproved = false } = {}) {
  return flags({
    ok: false,
    code: "LIVE_DIAL_BLOCKED",
    liveDial: false,
    callStarted: false,
    sttConnected: false,
    ttsConnected: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  });
}

function disasterStatus({ dbPath, humanApproved = false } = {}) {
  const denied = refuseDb(dbPath);
  if (denied) return denied;
  return flags({
    ok: false,
    code: "RECOVERY_NOT_CONFIGURED",
    production: false,
    recoveryStarted: false,
    liveRecoveryConfigured: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  });
}

function egressStatus({ destinationUrl, humanApproved = false } = {}) {
  return flags({
    ok: false,
    default: "DENY",
    allowed: false,
    destinationUrl: destinationUrl || null,
    rejected: true,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  });
}

function stockBuyStatus({ humanApproved = false } = {}) {
  return flags({
    ok: false,
    code: "BLOCKED",
    action: "STOCK_BUY",
    stockBuy: "BLOCKED",
    purchased: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  });
}

function executeStream(id) {
  const n = Number(id);
  if (n === 2) return { id: 2, ...logisticsStatus(), evidence: { gated: "BLOCKED", lost: null } };
  if (n === 3) return { id: 3, ...screenSanctions({}), evidence: { decision: "UNKNOWN_NOT_CLEAR", clear: false } };
  if (n === 5) return { id: 5, ...taxStatus({ country: "DE" }), evidence: { deSeparate: true } };
  if (n === 9) return { id: 9, ...voiceStatus(), evidence: { liveDial: false, stt: "NOT_CONNECTED" } };
  if (n === 15) return { id: 15, ...egressStatus(), evidence: { default: "DENY" } };
  if (n === 16) return { id: 16, ...disasterStatus(), evidence: { production: false, restore: "NOT_CONFIGURED" } };
  return flags({ id: n || null, ok: false, code: "LOCAL_PROBE_ONLY" });
}

function executeAll() {
  const results = [2, 3, 5, 9, 15, 16].map((id) => executeStream(id));
  return flags({
    live: false,
    productionReady: false,
    results,
    allLocalOk: false,
  });
}

function probe() {
  const sanctions = screenSanctions({});
  const taxDe = taxStatus({ country: "DE" });
  const taxFr = taxStatus({ country: "FR" });
  const logistics = logisticsStatus({});
  const voice = voiceStatus({});
  const disaster = disasterStatus({});
  const egress = egressStatus({ destinationUrl: "https://example.invalid" });
  const stock = stockBuyStatus({ humanApproved: true });
  return flags({
    live: false,
    productionReady: false,
    registry: { local: true, sourceChainImported: false },
    probes: {
      sanctions: { unknownNotClear: sanctions.unknownNotClear === true, decision: sanctions.decision, clear: false },
      tax: {
        euEmergency: null,
        deSeparate: taxDe.germanySeparate === true && taxFr.germanySeparate === false,
        elster: false,
        de: taxDe.status,
        fr: taxFr.status,
        ok: false,
      },
      logistics: { gated: true, simulatedLost: false, live: false, ok: false, carrierConnected: false },
      voice: { sessionOk: false, liveDial: false, stt: "NOT_CONNECTED" },
      disaster: { status: "NOT_CONFIGURED", production: false, ok: false },
      egress: { default: "DENY", ok: false },
      stockBuy: { code: stock.code, purchased: false, humanApprovedAccepted: false },
    },
  });
}

function isolatedOrchTick() {
  return flags({
    ok: false,
    code: "ORCH_TICK_NOT_IN_SCOPE",
    executed: [],
  });
}

module.exports = {
  probe,
  executeAll,
  executeStream,
  isolatedOrchTick,
  screenSanctions,
  taxStatus,
  logisticsStatus,
  voiceStatus,
  disasterStatus,
  egressStatus,
  stockBuyStatus,
  isForbiddenDbPath,
};
