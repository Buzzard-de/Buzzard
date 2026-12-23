/**
 * Competitor price notes stay UNKNOWN until a dated source exists.
 * No paid price service is called. No invented observation.
 */

function getCompetitorPriceNote({ sku = "", country = "" } = {}) {
  const normalizedSku = String(sku || "").trim();
  const normalizedCountry = String(country || "").trim().toUpperCase();
  return {
    sku: normalizedSku || "UNKNOWN",
    country: normalizedCountry || "UNKNOWN",
    price: "UNKNOWN",
    currency: "UNKNOWN",
    source: "UNKNOWN",
    observedAt: null,
    sourced: false,
    paidServiceUsed: false,
    invented: false,
  };
}

function listEu27CompetitorPriceNotes(sku = "") {
  const countries = [
    "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
    "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
  ];
  return countries.map((country) => getCompetitorPriceNote({ sku, country }));
}

module.exports = {
  getCompetitorPriceNote,
  listEu27CompetitorPriceNotes,
};
