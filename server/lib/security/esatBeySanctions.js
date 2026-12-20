/**
 * Sanctions and compliance hooks for Esat Bey.
 * Never returns CLEAR without a real official list.
 * Local heuristics, fixtures, and country tables cannot clear a party.
 * No live sanctions download.
 */
const { envelope } = require("./esatBeyEnvelope");

const LISTED_PARTIES = Object.freeze(new Set(["LISTED-PARTY-FIXTURE"]));

function claimedClear(input = {}) {
  const decision = String(input.decision || input.status || "").trim().toUpperCase();
  return decision === "CLEAR" || input.clear === true;
}

function screenSanctions(input = {}) {
  if (input.download === true || input.liveDownload === true || input.fetchList === true) {
    return envelope(false, {
      decision: "UNKNOWN",
      clear: false,
      hold: true,
      code: "LIVE_SANCTIONS_DOWNLOAD_FORBIDDEN",
      liveLists: false,
      dataReleased: false,
      unknownNotClear: true,
    });
  }

  const party = String(input.endUser || input.party || input.name || "").trim();
  if (LISTED_PARTIES.has(party.toUpperCase())) {
    return envelope(false, {
      decision: "BLOCKED",
      clear: false,
      hold: true,
      code: "LISTED_PARTY",
      liveLists: false,
      dataReleased: false,
    });
  }

  const localHeuristic =
    input.listPresent === true ||
    Array.isArray(input.localList) ||
    input.countryKnown === true ||
    claimedClear(input);

  return envelope(false, {
    decision: "UNKNOWN",
    clear: false,
    hold: true,
    code: "UNKNOWN_NOT_CLEAR",
    liveLists: false,
    dataReleased: false,
    unknownNotClear: true,
    localHeuristicRejected: Boolean(localHeuristic),
    origin: input.origin || null,
    destination: input.destination || input.country || null,
    party: party || null,
    note: "No official sanctions list is loaded. Local structure checks cannot produce CLEAR.",
  });
}

function assertNotClear(result) {
  if (!result || result.decision === "CLEAR" || result.clear === true) {
    return screenSanctions({ decision: "CLEAR" });
  }
  return result;
}

module.exports = {
  LISTED_PARTIES,
  screenSanctions,
  assertNotClear,
};
