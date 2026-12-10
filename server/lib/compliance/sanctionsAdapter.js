/**
 * Local sanctions screen. A decision is never CLEAR. No list is downloaded
 * and no customer record is released.
 */
const standardVat = require("../../../data/standard-vat.json");

const LOCAL_COUNTRIES = new Set([
  ...Object.keys(standardVat),
  "GR",
  "GB",
  "US",
  "CH",
  "NO",
  "TR",
]);

const SOURCE = Object.freeze({
  id: "local-country-reference",
  kind: "structure",
  liveLists: false,
  verified: false,
});

const LISTED_PARTIES = new Set(["LISTED-PARTY-FIXTURE"]);

function countryCode(value) {
  return String(value || "").trim().toUpperCase();
}

function screen({ origin, destination, product, endUser } = {}) {
  const party = String(endUser || "").trim();
  if (LISTED_PARTIES.has(party.toUpperCase())) {
    return {
      ok: false,
      decision: "BLOCKED",
      code: "LISTED_PARTY",
      clear: false,
      hold: true,
      liveLists: false,
      dataReleased: false,
      autoDeclaration: false,
      source: SOURCE,
    };
  }
  const missing = [origin, destination, product, endUser].some((value) => value == null || value === "");
  if (missing) {
    return {
      ok: true,
      decision: "UNKNOWN",
      clear: false,
      hold: true,
      liveLists: false,
      dataReleased: false,
      source: SOURCE,
    };
  }
  const originCode = countryCode(origin);
  const destinationCode = countryCode(destination);
  const countriesKnown = LOCAL_COUNTRIES.has(originCode) && LOCAL_COUNTRIES.has(destinationCode);
  const partyShapeOk = party.length >= 2 && party.length <= 120 && !/[\u0000-\u001f]/.test(party);
  return {
    ok: true,
    decision: "UNKNOWN",
    clear: false,
    hold: true,
    confidence: "UNVERIFIED",
    liveLists: false,
    autoDeclaration: false,
    dataReleased: false,
    source: SOURCE,
    checks: {
      countries: countriesKnown ? "STRUCTURE_OK" : "COUNTRY_NOT_IN_LOCAL_REFERENCE",
      party: partyShapeOk ? "NOT_SCREENED" : "PARTY_SHAPE_INVALID",
    },
  };
}

module.exports = { screen, LOCAL_COUNTRIES, LISTED_PARTIES, SOURCE };
