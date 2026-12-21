/**
 * Local Esat Bey security check hook for Pusat wave-2.
 * Imports existing Esat helpers. Does not edit server/lib/security.
 * Fail-closed. Not a live SOC.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { inspectUntrustedPayload, isMoneyAction } = require("./esatSecurity");
const { assertIsolatedPath } = require("../finalWave/pathGuard");

function isolatedEsatPath(filePath) {
  const resolved = assertIsolatedPath(filePath || path.join(fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-esat-")), "esat-events.sqlite"));
  process.env.ESAT_EVENT_DB_PATH = resolved;
  return resolved;
}

function loadEsatBey() {
  return require("../security/esatBey");
}

function runEsatSecurityCheck({ payload = {}, text = "", actor = "pusat", action = "", dbPath } = {}) {
  const eventDb = isolatedEsatPath(dbPath);
  const findings = inspectUntrustedPayload(payload);
  if (text) findings.push(...inspectUntrustedPayload({ text: String(text) }));
  const unique = [...new Set(findings)];
  if (unique.length) {
    return {
      ok: false,
      allowed: false,
      hold: true,
      code: "ESAT_SECURITY_HOLD",
      findings: unique,
      reviewer: "esat_bey",
      live: false,
      dryRun: true,
      eventDb,
    };
  }
  if (action && isMoneyAction(action)) {
    return {
      ok: false,
      allowed: false,
      hold: true,
      code: "ESAT_MONEY_ACTION_BLOCKED",
      findings: ["money_action"],
      reviewer: "esat_bey",
      live: false,
      dryRun: true,
      eventDb,
    };
  }
  const esat = loadEsatBey();
  const sample = String(text || (payload && (payload.body || payload.message || payload.note)) || "");
  if (sample) {
    const scanned = esat.scanText(sample, { actor: actor || "pusat" });
    if (!scanned.safe) {
      return {
        ok: false,
        allowed: false,
        hold: true,
        code: scanned.code || "ESAT_SECURITY_HOLD",
        findings: scanned.hits || ["unsafe_text"],
        reviewer: "esat_bey",
        live: false,
        dryRun: true,
        eventDb,
        persisted: scanned.persisted === true,
      };
    }
  }
  const verdict = esat.inspect({
    type: "WATCH",
    details: { actor, action: action || "WATCH", hook: "g08-final" },
    actor: actor || "pusat",
  });
  if (!verdict || verdict.persisted !== true) {
    return {
      ok: false,
      allowed: false,
      hold: true,
      code: verdict && verdict.code ? verdict.code : "ESAT_EVENT_PERSIST_FAILED",
      reviewer: "esat_bey",
      live: false,
      dryRun: true,
      eventDb,
      persisted: false,
    };
  }
  return {
    ok: true,
    allowed: true,
    hold: false,
    code: "ESAT_CHECK_OK",
    reviewer: "esat_bey",
    live: false,
    dryRun: true,
    eventDb,
    persisted: true,
    eventId: verdict.eventId,
    soleDefense: false,
  };
}

module.exports = { runEsatSecurityCheck, isolatedEsatPath };
