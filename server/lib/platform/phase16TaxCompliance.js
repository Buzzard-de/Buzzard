const { decideOutcome } = require("../commerce/sanctionsScreen");
const { estimateVat, AB27 } = require("../commerce/ab27Tax");
const { createGermanyTaxStore, postGermanyNet, submitElster } = require("../commerce/germanyTaxPath");
const { finalizePhase } = require("./phaseGateFinalize");

const LOOSE_CLEARED = Object.freeze({ ok: true, blocked: false, status: "CLEARED" });

function isListedPartyBlock(decision) {
  return decision?.outcome === "PROHIBITED" && decision?.code === "LISTED_PARTY";
}

function isHumanReview(decision) {
  return decision?.outcome === "HUMAN_REVIEW" && !isListedPartyBlock(decision);
}

function evaluateSanctionsPredicate() {
  const listed = decideOutcome({ retrievedAt: new Date().toISOString(), prohibited: true });
  const missing = decideOutcome({});
  const unknown = decideOutcome({ retrievedAt: "not-a-date", prohibited: true });
  const stale = decideOutcome({
    retrievedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    prohibited: true,
  });
  const looseSatisfies = isListedPartyBlock(LOOSE_CLEARED);
  const listedBlocked = isListedPartyBlock(listed);
  const reviewHeld = isHumanReview(missing) && isHumanReview(unknown) && isHumanReview(stale);
  return {
    ok: listedBlocked === true && reviewHeld === true && looseSatisfies === false,
    listed: listed.code,
    listedOutcome: listed.outcome,
    unknown: reviewHeld ? "HUMAN_REVIEW" : "NOT_HUMAN_REVIEW",
    missing: missing.outcome,
    unknownDecision: unknown.outcome,
    stale: stale.outcome,
    looseSatisfies,
  };
}

function elsterDryBlocked(elster) {
  return Boolean(elster)
    && elster.ok === false
    && elster.live === false
    && elster.filed === false
    && elster.code === "ELSTER_BLOCKED";
}

function evaluatePhase16TaxCompliance() {
  const sanctions = evaluateSanctionsPredicate();
  const vat = estimateVat({ country: "DE", netAmount: 100 });
  const store = createGermanyTaxStore();
  const posted = postGermanyNet(store, { netIncome: 100, period: "2026-11" });
  const elster = submitElster({ period: "2026-11", dryRun: true });

  const checks = [
    { id: "TAX_SANCTIONS", ok: sanctions.ok },
    { id: "TAX_AB27", ok: vat.ok === true && AB27.enabled !== true },
    { id: "TAX_DE_PATH", ok: posted.ok === true && posted.net === 100 && posted.paymentAuthority === false && posted.filing === "WAITING_HUMAN" },
    { id: "TAX_ELSTER_DRY", ok: elsterDryBlocked(elster) },
    { id: "TAX_CONNECT_LIVE", ok: false, status: "BLOCKED_EXTERNAL", note: "Dev list #37" },
  ];

  return {
    ...finalizePhase(16, "Vergi, gümrük, yasal", checks, ["TAX_CONNECT_LIVE"]),
    evidence: {
      ok: checks.filter((check) => check.id !== "TAX_CONNECT_LIVE").every((check) => check.ok),
      listed: sanctions.listed,
      listedOutcome: sanctions.listedOutcome,
      unknown: sanctions.unknown,
      missing: sanctions.missing,
      stale: sanctions.stale,
      looseSatisfies: sanctions.looseSatisfies,
      elster: elster.code,
      elsterFiled: elster.filed === true,
      elsterLive: elster.live === true,
    },
  };
}

module.exports = { evaluatePhase16TaxCompliance, evaluateSanctionsPredicate, elsterDryBlocked };
