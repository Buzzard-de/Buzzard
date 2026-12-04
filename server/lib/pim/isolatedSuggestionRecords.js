/**
 * Phase 10.3 suggestion records, batch 3.
 * Demonstration text only. A suggestion is not a product fact.
 * This file does not load the live catalog, the review queue, or a model.
 */
const boundary = require("./isolatedProductIntelligence");
const { decideIdentity } = require("./isolatedIdentityDecision");
const { evaluateAttributeQuality } = require("./productAttributeQuality");

const SAFETY = Object.freeze({
  requiresApproval: true,
  autoApply: false,
  demo: true,
});

function text(value) {
  if (value == null) return "";
  return String(value).trim();
}

function present(value) {
  return text(value) !== "";
}

function suppliedAttributes(product) {
  const raw = product.attributes;
  if (Array.isArray(raw)) {
    return raw
      .map((attr) => ({
        name: text(attr?.name || attr?.key),
        value: attr?.value == null || text(attr.value) === "" ? null : attr.value,
        unit: present(attr?.unit) ? text(attr.unit) : null,
      }))
      .filter((attr) => attr.name);
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw).map(([name, value]) => ({
      name: text(name),
      value: value == null || text(value) === "" ? null : value,
      unit: null,
    })).filter((attr) => attr.name);
  }
  return [];
}

function titleOf(product) {
  return present(product.title) ? text(product.title) : present(product.name) ? text(product.name) : "";
}

function descriptionOf(product) {
  if (present(product.description)) return text(product.description);
  if (present(product.shortDescription)) return text(product.shortDescription);
  if (present(product.short_description)) return text(product.short_description);
  return "";
}

function categoryOf(product) {
  if (present(product.category)) return text(product.category);
  if (present(product.categoryName)) return text(product.categoryName);
  if (Array.isArray(product.categoryPath)) {
    const parts = product.categoryPath.map((part) => text(part)).filter(Boolean);
    return parts.join(" / ");
  }
  return "";
}

function slugFromTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

function contentFor(task, product, context) {
  if (task === "title_generation") {
    const title = titleOf(product);
    return {
      kind: "demonstration",
      field: "title",
      value: title || null,
      missing: !title,
      note: title
        ? "Demonstration title restates the supplied title and is not a product fact."
        : "Title is missing and stays missing.",
    };
  }
  if (task === "description_generation") {
    const description = descriptionOf(product);
    return {
      kind: "demonstration",
      field: "description",
      value: description || null,
      missing: !description,
      note: description
        ? "Demonstration description restates the supplied description and is not a product fact."
        : "Description is missing and stays missing.",
    };
  }
  if (task === "attribute_extraction") {
    const attributes = suppliedAttributes(product);
    const quality = evaluateAttributeQuality({ attributes });
    return {
      kind: "demonstration",
      field: "attributes",
      attributes,
      missing: attributes.length === 0,
      qualityStatus: quality.status,
      qualityCodes: quality.findings.map((finding) => finding.code),
      note: "Demonstration extraction lists only supplied attributes. Missing attributes stay missing.",
    };
  }
  if (task === "category_suggestion") {
    const category = categoryOf(product);
    return {
      kind: "demonstration",
      field: "category",
      value: category || null,
      missing: !category,
      note: category
        ? "Demonstration category restates the supplied category and is not an assignment."
        : "Category is unknown and stays unknown.",
    };
  }
  if (task === "duplicate_detection") {
    const catalog = context.catalog;
    if (!catalog) {
      return {
        kind: "demonstration",
        field: "duplicate",
        outcome: null,
        unknown: true,
        note: "No comparison rows were supplied. Duplicate status stays unknown. A similar title is not identity.",
      };
    }
    const decision = decideIdentity(product, catalog);
    return {
      kind: "demonstration",
      field: "duplicate",
      outcome: decision.outcome,
      matchedProductId: decision.productId,
      reason: decision.reason,
      unknown: false,
      note: "Demonstration duplicate check reports the Phase 9 identity outcome. It does not merge or create a product.",
    };
  }
  const title = titleOf(product);
  const description = descriptionOf(product);
  return {
    kind: "demonstration",
    field: "seo",
    slug: title ? slugFromTitle(title) : null,
    metaTitle: title ? title.slice(0, 120) : null,
    metaDescription: description ? description.slice(0, 320) : null,
    missing: !title,
    note: "Demonstration SEO text uses only the supplied title and description. It is not published.",
  };
}

function buildSuggestion(product, task, context) {
  if (!boundary.AI_CAPABILITIES.includes(task)) {
    const error = new Error(`Unknown AI task: ${task}`);
    error.code = "unknown_task";
    throw error;
  }
  const row = product && typeof product === "object" ? product : {};
  const suggestion = contentFor(task, row, context || {});
  return Object.freeze({
    task,
    productId: row.id == null ? null : row.id,
    suggestion: Object.freeze(suggestion),
    requiresApproval: SAFETY.requiresApproval,
    autoApply: SAFETY.autoApply,
    demo: SAFETY.demo,
    label: "demonstration output",
    accepted: false,
    isolated: boundary.describeBoundary().isolated,
  });
}

module.exports = {
  SAFETY,
  buildSuggestion,
};
