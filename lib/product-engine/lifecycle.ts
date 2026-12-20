import type { ProductEngineProduct, ProductEngineStatus } from "./types";
import { canTransitionStatus, listAllowedStatusTransitions } from "./status";
import { validateProduct } from "./validation";

export interface ProductLifecycleDecision {
  allowed: boolean;
  from: ProductEngineStatus;
  to: ProductEngineStatus;
  code?: string;
  error?: string;
}

const KNOWN_STATUSES: ProductEngineStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "ACTIVE",
  "PAUSED",
  "OUT_OF_STOCK",
  "DISCONTINUED",
  "ARCHIVED",
];

export function isKnownProductStatus(status: unknown): status is ProductEngineStatus {
  return KNOWN_STATUSES.includes(status as ProductEngineStatus);
}

export function getAllowedProductTransitions(status: ProductEngineStatus): ProductEngineStatus[] {
  return listAllowedStatusTransitions(status);
}

export function evaluateProductTransition(
  product: ProductEngineProduct,
  to: ProductEngineStatus
): ProductLifecycleDecision {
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

export function applyProductStatus(
  product: ProductEngineProduct,
  to: ProductEngineStatus
): { product: ProductEngineProduct; decision: ProductLifecycleDecision } {
  const decision = evaluateProductTransition(product, to);
  if (!decision.allowed) {
    return { product, decision };
  }
  return {
    decision,
    product: {
      ...product,
      status: to,
      updatedAt: new Date().toISOString(),
    },
  };
}
