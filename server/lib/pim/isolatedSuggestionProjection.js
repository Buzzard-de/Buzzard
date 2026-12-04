/**
 * Phase 11 projection.
 * Batch 1 refuses a live catalog path.
 * Batch 2 copies approved suggestion text onto a new object.
 * Batch 3 marks that object applied: false and does not write a catalog row.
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

function exactValue(suggestion) {
  if (!suggestion || suggestion.missing === true) return null;
  if (typeof suggestion.value !== "string") return null;
  return suggestion.value;
}

function approvedText(review) {
  if (!review || review.state !== "approved" || !review.suggestion) return {};
  const suggestion = review.suggestion;
  if (review.task === "title_generation") {
    const title = exactValue(suggestion);
    return title == null ? {} : { title };
  }
  if (review.task === "description_generation") {
    const description = exactValue(suggestion);
    return description == null ? {} : { description };
  }
  if (review.task === "category_suggestion") {
    const category = exactValue(suggestion);
    return category == null ? {} : { category };
  }
  if (review.task === "attribute_extraction") {
    const attributes = (Array.isArray(suggestion.attributes) ? suggestion.attributes : [])
      .filter((attr) => attr && typeof attr.name === "string" && attr.name !== "" && attr.value != null)
      .map((attr) => ({ name: attr.name, value: attr.value, unit: attr.unit ?? null }));
    return attributes.length ? { attributes } : {};
  }
  if (review.task === "seo_suggestion" && suggestion.missing !== true) {
    const seo = {};
    for (const key of ["slug", "metaTitle", "metaDescription"]) {
      if (typeof suggestion[key] === "string") seo[key] = suggestion[key];
    }
    return Object.keys(seo).length ? { seo } : {};
  }
  return {};
}

function projectApprovedText(review, product, request) {
  assertProjectionBoundary(request);
  const projected = approvedText(review);
  if (projected.attributes) {
    projected.attributes = Object.freeze(projected.attributes.map((attr) => Object.freeze(attr)));
  }
  if (projected.seo) projected.seo = Object.freeze(projected.seo);
  return Object.freeze({
    detached: true,
    applied: false,
    suggestionId: review && review.suggestionId != null ? review.suggestionId : null,
    projected: Object.freeze(projected),
  });
}

module.exports = {
  assertProjectionBoundary,
  projectApprovedText,
};
