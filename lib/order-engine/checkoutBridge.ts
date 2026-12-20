/**
 * Checkout bridge for the final completion wave.
 * Commercial checkout stays refused while sales are closed.
 */
import { createOrder } from "./createOrder";
import { commercialOrderBlockReason } from "./salesGate";
import { engineFail, engineOk } from "./result";
import { structuredOrderError } from "./errors";
import type { CreateOrderInput, CreateOrderResult, OrderEngineResult } from "./types";

export interface CheckoutBridgeInput extends CreateOrderInput {
  mode?: "dry-run" | "commercial";
}

export function commercialCheckoutBlock(): ReturnType<typeof structuredOrderError> {
  return structuredOrderError("SALES_DISABLED", "COMMERCIAL_CHECKOUT_BLOCKED", {
    checkout: "REFUSED",
    salesEnabled: false,
  });
}

export function refuseCommercialCheckout(
  input?: Partial<CheckoutBridgeInput>
): OrderEngineResult<{ checkout: "REFUSED"; reason: string }> {
  const wantsCommercial =
    input?.commercial === true ||
    input?.orderType === "COMMERCIAL" ||
    input?.mode === "commercial";
  if (!wantsCommercial) {
    return engineFail("VALIDATION_FAILED", "COMMERCIAL_FLAG_REQUIRED");
  }
  return engineFail("SALES_DISABLED", "COMMERCIAL_CHECKOUT_BLOCKED", {
    checkout: "REFUSED",
    reason: "SALES_DISABLED",
  });
}

export async function bridgeCheckout(input: CheckoutBridgeInput): Promise<CreateOrderResult> {
  const wantsCommercial =
    input.commercial === true || input.orderType === "COMMERCIAL" || input.mode === "commercial";

  if (wantsCommercial) {
    return {
      ok: false,
      errorCode: "SALES_DISABLED",
      errorMessage: commercialOrderBlockReason(input) || "COMMERCIAL_CHECKOUT_BLOCKED",
      live: false,
      dryRun: true,
      commercialCreated: false,
      realMoneyMovement: false,
    };
  }

  return createOrder({
    ...input,
    commercial: false,
    orderType: input.orderType && input.orderType !== "COMMERCIAL" ? input.orderType : "DRY_RUN",
  });
}

export function checkoutBridgeStatus(): OrderEngineResult<{
  salesEnabled: false;
  commercialCheckout: "REFUSED";
  dryRunCheckout: "ALLOWED";
}> {
  return engineOk(
    {
      salesEnabled: false,
      commercialCheckout: "REFUSED",
      dryRunCheckout: "ALLOWED",
    },
    "CHECKOUT_BRIDGE"
  );
}
