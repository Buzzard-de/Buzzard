/**
 * Local sales lock for the order engine.
 * Reads process env only — does not import server sales gates or open buzzard.db.
 * Live commercial placement stays closed in this wave even if a flag is observed.
 */

export function isEmergencyStopActive(): boolean {
  return process.env.BUZZARD_EMERGENCY_STOP === "1";
}

export function isSalesFlagObserved(): boolean {
  return process.env.BUZZARD_SALES_ENABLED === "1";
}

/** Sales remain disabled unless the env flag is exactly "1" and emergency stop is off. */
export function isOrderEngineSalesEnabled(): boolean {
  if (isEmergencyStopActive()) return false;
  return isSalesFlagObserved();
}

export function commercialOrderBlockReason(input?: {
  orderType?: string;
  commercial?: boolean;
}): string | null {
  const wantsCommercial = input?.commercial === true || input?.orderType === "COMMERCIAL";
  if (!wantsCommercial) return null;
  if (!isOrderEngineSalesEnabled()) return "SALES_DISABLED";
  return "COMMERCIAL_LIVE_BLOCKED";
}
