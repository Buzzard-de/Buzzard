/**
 * Phase 11.1 projection boundary.
 * A live catalog path is refused. Suggestion text is not copied in this batch.
 * This file loads the Phase 10 boundary only. It does not load a database.
 */
const boundary = require("./isolatedProductIntelligence");

function normalizedPath(value) {
  return String(value ?? "").replace(/\\/g, "/");
}

function isLiveCatalogRequest(request) {
  if (request && request.liveCatalog === true) return true;
  const raw = typeof request === "string"
    ? request
    : request?.catalogPath ?? request?.dbPath ?? "";
  const path = normalizedPath(raw);
  if (!path) return false;
  if (path.includes("server/data/buzzard.db")) return true;
  const base = path.split("/").filter(Boolean).pop();
  return base === "buzzard.db";
}

function assertProjectionBoundary(request) {
  if (isLiveCatalogRequest(request)) {
    const error = new Error("Live catalog path is refused");
    error.code = "live_catalog_refused";
    throw error;
  }
  return Object.freeze({
    subphase: "11.1",
    isolated: boundary.describeBoundary().isolated,
    textCopied: false,
    catalogWrite: false,
    liveCatalogWrites: false,
  });
}

module.exports = {
  assertProjectionBoundary,
};
