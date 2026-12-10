/**
 * TecDoc facade. Credentials do not open a live catalogue call.
 */
const tecdocAdapter = require("./tecdocAdapter");

function status() {
  const configured = Boolean(process.env.TECDOC_API_KEY && process.env.TECDOC_PROVIDER_ID);
  return {
    configured,
    live: false,
    mode: configured ? "CONFIGURED_MOCK" : "UNAVAILABLE",
    networkEgress: false,
    missing: ["TECDOC_API_KEY", "TECDOC_PROVIDER_ID", "TECDOC_CATALOG_COUNTRY"].filter(
      (name) => !process.env[name]
    ),
  };
}

function lookupVehicle(query = {}) {
  const current = status();
  const text = String(query.q || query.vin || query.plate || "").trim();
  if (text.length < 2) {
    return { ok: false, code: "QUERY_TOO_SHORT", vehicles: [], fitment: [], ...current };
  }
  if (query.vin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(String(query.vin).trim())) {
    return { ok: false, code: "VIN_INVALID", vehicles: [], fitment: [], ...current };
  }
  if (query.plate && !/^[A-ZÄÖÜ]{1,3}-[A-Z]{1,2} ?\d{1,4}[EH]?$/i.test(String(query.plate).trim())) {
    return { ok: false, code: "PLATE_INVALID", vehicles: [], fitment: [], ...current };
  }
  if (!current.configured && !query.allowMock) {
    return { ok: false, code: "TECDOC_UNAVAILABLE", vehicles: [], fitment: [], ...current };
  }
  return { ok: true, vehicles: tecdocAdapter.lookupVehicle(query), fitment: [], ...current, mock: true };
}

function compatibility(articleOrSku) {
  const current = status();
  const article = String(articleOrSku || "").trim();
  if (article.length < 2) {
    return { ok: false, code: "ARTICLE_REQUIRED", matches: [], fitment: [], ...current };
  }
  const rows = tecdocAdapter.getCompatibility(article);
  if (!rows.length && !current.configured) {
    return { ok: false, code: "FITMENT_UNAVAILABLE", matches: [], ...current };
  }
  return { ok: true, matches: rows, ...current, mock: true };
}

module.exports = { status, lookupVehicle, compatibility };
