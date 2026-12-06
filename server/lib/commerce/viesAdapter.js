/**
 * VAT number check. The live adapter does not open a network connection.
 */
const crypto = require("crypto");

const history = [];

function liveViesAdapter() {
  return {
    name: "live",
    live: false,
    check() {
      return {
        state: "unavailable",
        reachable: false,
        certain: false,
        networkAttempted: false,
        code: "LIVE_VIES_UNAVAILABLE",
      };
    },
  };
}

function localViesAdapter(mode) {
  return {
    name: "local_test",
    live: false,
    check() {
      if (mode === "valid") return { state: "valid", reachable: true, certain: true, networkAttempted: false };
      if (mode === "invalid") return { state: "invalid", reachable: true, certain: true, networkAttempted: false };
      if (mode === "unreachable") return { state: "unknown", reachable: false, certain: false, networkAttempted: false };
      return { state: "unknown", reachable: true, certain: false, networkAttempted: false };
    },
  };
}

function checkVatId({ country, vatId, adapter = liveViesAdapter(), at = new Date().toISOString() } = {}) {
  const normalized = String(vatId || "").trim().toUpperCase();
  const prefix = String(country || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(prefix) || !/^[A-Z0-9]{4,14}$/.test(normalized)) {
    return { ok: false, code: "VAT_ID_INVALID", verifiedLive: false, vatIdVerified: false, advantageApplied: false, networkAttempted: false };
  }
  const result = adapter.check(normalized, prefix);
  const local = adapter.live !== true;
  const row = {
    at,
    country: prefix,
    vatIdHash: crypto.createHash("sha256").update(`${prefix}:${normalized}`).digest("hex"),
    state: result.state,
    certain: result.certain === true,
    reachable: result.reachable === true,
    verifiedLive: false,
    vatIdVerified: false,
    advantageApplied: false,
    networkAttempted: false,
    code: local ? `VIES_LOCAL_${String(result.state || "unknown").toUpperCase()}` : (result.code || "LIVE_VIES_UNAVAILABLE"),
  };
  history.push(row);
  return { ok: row.certain === true && row.state === "valid", ...row };
}

function viesHistory() {
  return history.map((row) => ({ ...row }));
}

function clearViesHistory() {
  history.length = 0;
}

module.exports = { liveViesAdapter, localViesAdapter, checkVatId, viesHistory, clearViesHistory };
