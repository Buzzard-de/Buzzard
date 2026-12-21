const { isKnownProductStatus, validateProduct } = module.require("./finalWaveValidation");

const VALID_TRANSITIONS = {
  DRAFT: ["PENDING_REVIEW", "DISCONTINUED", "ARCHIVED"],
  PENDING_REVIEW: ["ACTIVE", "DRAFT", "DISCONTINUED", "ARCHIVED"],
  ACTIVE: ["PAUSED", "OUT_OF_STOCK", "DISCONTINUED", "ARCHIVED"],
  PAUSED: ["ACTIVE", "OUT_OF_STOCK", "PENDING_REVIEW", "DISCONTINUED", "ARCHIVED"],
  OUT_OF_STOCK: ["ACTIVE", "PAUSED", "DISCONTINUED", "ARCHIVED"],
  DISCONTINUED: ["PENDING_REVIEW", "ARCHIVED"],
  ARCHIVED: [],
};

function canTransitionStatus(from, to) {
  if (from === to) return true;
  return (VALID_TRANSITIONS[from] || []).includes(to);
}

function evaluateProductTransition(product, to) {
  const from = product.status;
  if (!isKnownProductStatus(to)) {
    return { allowed: false, from, to, code: "STATUS_UNKNOWN", error: `Unknown status ${String(to)}` };
  }
  if (from === to) {
    return { allowed: true, from, to, code: "STATUS_UNCHANGED" };
  }
  if (!canTransitionStatus(from, to)) {
    return {
      allowed: false,
      from,
      to,
      code: "INVALID_TRANSITION",
      error: `Cannot transition from ${from} to ${to}`,
    };
  }
  if (to === "ACTIVE") {
    const validation = validateProduct(product);
    if (!validation.valid) {
      return {
        allowed: false,
        from,
        to,
        code: "ACTIVATION_BLOCKED",
        error: "Product failed validation and cannot become ACTIVE",
      };
    }
  }
  return { allowed: true, from, to, code: "TRANSITION_OK" };
}

function applyProductStatus(product, to) {
  const decision = evaluateProductTransition(product, to);
  if (!decision.allowed) return { product, decision };
  return {
    decision,
    product: {
      ...product,
      status: to,
      updatedAt: new Date().toISOString(),
    },
  };
}

module.exports = {
  VALID_TRANSITIONS,
  canTransitionStatus,
  evaluateProductTransition,
  applyProductStatus,
};
