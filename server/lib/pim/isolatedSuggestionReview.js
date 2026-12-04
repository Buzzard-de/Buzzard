/**
 * Phase 10.4 review states.
 * A suggestion moves from pending to approved or rejected.
 * Approved means a person accepted the suggestion text. It does not change a product.
 * This file does not load the live catalog, the review queue, or a model.
 */
const boundary = require("./isolatedProductIntelligence");

const REVIEW_STATES = Object.freeze(["pending", "approved", "rejected"]);
const DECISIONS = Object.freeze(["approved", "rejected"]);

function text(value) {
  if (value == null) return "";
  return String(value).trim();
}

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function freezeDeep(value) {
  if (!value || typeof value !== "object") return value;
  for (const key of Object.keys(value)) freezeDeep(value[key]);
  return Object.freeze(value);
}

function assertStore(store) {
  if (!store || typeof store !== "object" || Array.isArray(store)) {
    throw fail("review_store_required", "Review store is required");
  }
  if (!store.reviews || typeof store.reviews !== "object" || Array.isArray(store.reviews)) {
    store.reviews = {};
  }
}

function openReview(store, suggestion, suggestionId) {
  assertStore(store);
  const id = text(suggestionId ?? suggestion?.suggestionId);
  if (!id) throw fail("suggestion_id_required", "Suggestion ID is required");
  if (store.reviews[id]) return store.reviews[id];
  const snapshot = suggestion && suggestion.suggestion != null
    ? freezeDeep(structuredClone(suggestion.suggestion))
    : null;
  const record = Object.freeze({
    suggestionId: id,
    state: "pending",
    task: suggestion?.task ?? null,
    productId: suggestion?.productId ?? null,
    suggestion: snapshot,
    decisions: Object.freeze([]),
    requiresApproval: true,
    autoApply: false,
    demo: true,
    accepted: false,
    applied: false,
    label: "demonstration output",
    isolated: boundary.describeBoundary().isolated,
  });
  store.reviews[id] = record;
  return record;
}

function recordDecision(store, input) {
  assertStore(store);
  const id = text(input?.suggestionId);
  if (!id) throw fail("suggestion_id_required", "Suggestion ID is required");
  const current = store.reviews[id];
  if (!current) throw fail("unknown_suggestion", `Unknown suggestion ID: ${id}`);

  const state = input?.state;
  if (typeof state !== "string" || !REVIEW_STATES.includes(state)) {
    throw fail("unknown_state", `Unknown review state: ${state}`);
  }
  if (!DECISIONS.includes(state)) {
    throw fail("invalid_transition", `Invalid review transition: ${state}`);
  }
  const decidedBy = text(input?.decidedBy);
  if (!decidedBy) throw fail("human_decision_required", "Human decision identity is required");
  const decidedAt = text(input?.decidedAt);
  if (!decidedAt) throw fail("decision_timestamp_required", "Decision timestamp is required");

  if (current.state !== "pending") {
    const first = current.decisions[0];
    if (
      current.state === state
      && first
      && first.decidedBy === decidedBy
      && first.decidedAt === decidedAt
    ) {
      return current;
    }
    throw fail("decision_conflict", "Review decision already recorded");
  }

  const next = Object.freeze({
    suggestionId: current.suggestionId,
    state,
    task: current.task,
    productId: current.productId,
    suggestion: current.suggestion,
    decisions: Object.freeze([
      Object.freeze({ suggestionId: id, state, decidedBy, decidedAt }),
    ]),
    requiresApproval: true,
    autoApply: false,
    demo: true,
    accepted: false,
    applied: false,
    label: "demonstration output",
    isolated: current.isolated,
  });
  store.reviews[id] = next;
  return next;
}

module.exports = {
  REVIEW_STATES,
  openReview,
  recordDecision,
};
