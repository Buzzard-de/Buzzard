/** Server-side catalog mode. BUZZARD_SALES_ENABLED=1 does not open sales by itself. */

function isEmergencyStop() {
  return process.env.BUZZARD_EMERGENCY_STOP === "1";
}

function isSalesEnabled() {
  if (isEmergencyStop()) return false;
  if (process.env.BUZZARD_SALES_ENABLED === "1") {
    try {
      const { evaluateSalesGate } = require("./salesSafetyGate");
      return evaluateSalesGate().allowed === true;
    } catch {
      return false;
    }
  }
  return false;
}

function emergencyStopBlock() {
  if (!isEmergencyStop()) return null;
  return {
    error: "EMERGENCY_STOP",
    code: "EMERGENCY_STOP",
    status: 403,
    blocked: true,
    salesEnabled: false,
    realMoneyMovement: false,
  };
}

function salesDisabledResponse() {
  return {
    error: "Online ordering is currently disabled (catalog mode)",
    code: "sales_disabled",
    status: 403,
  };
}

function assertSalesEnabled() {
  if (!isSalesEnabled()) return salesDisabledResponse();
  return null;
}

function requireSalesEnabled(req, res) {
  const blocked = assertSalesEnabled();
  if (blocked) {
    res.status(blocked.status).json({ error: blocked.error, code: blocked.code });
    return false;
  }
  return true;
}

module.exports = {
  isSalesEnabled,
  isEmergencyStop,
  emergencyStopBlock,
  salesDisabledResponse,
  assertSalesEnabled,
  requireSalesEnabled,
};
