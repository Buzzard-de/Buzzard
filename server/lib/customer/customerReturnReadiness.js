/**
 * Part 19 — Returns / refunds readiness (fail-closed, no real money movement).
 */
const returnsRma = require("../returnsRma");
const customerMutationGuard = require("./customerMutationGuard");

function getReturnRefundReadiness() {
  const guard = customerMutationGuard.getMutationGuardReadiness();
  return {
    rmaModuleEnabled: returnsRma.isEnabled(),
    customerReturnRoute: "POST /api/returns-rma/returns",
    failClosedWhileSalesOff: true,
    realRefundExecution: false,
    refundNote: "processRefund is fail-closed while sales or live refund execution are off",
    realMoneyMovement: false,
    fakeTrackingGenerated: false,
    returnAddress: "UNKNOWN",
    returnWindow: "UNKNOWN",
    refundPath: "UNKNOWN",
    ...guard,
  };
}

module.exports = {
  getReturnRefundReadiness,
};
