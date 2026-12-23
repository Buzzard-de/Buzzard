/**
 * Local EU-27 dry-run chain recorder.
 * Records blocked steps. Does not create a real order, payment, or shipment.
 */
const { isSalesEnabled } = require("../salesMode");
const gates = require("./eu27ReadinessGates");
const { evaluateOrderCheckpoint } = require("../compliance/complianceControl");
const { evaluateRetentionGate } = require("../customer/customerPrivacyControl");

function step(id, blocked, detail) {
  return {
    id,
    blocked: blocked !== false,
    passed: false,
    detail,
  };
}

function runEu27DryRunChain({ country = "DE" } = {}) {
  const code = String(country || "DE").toUpperCase();
  const sales = gates.getSalesSafetySnapshot();
  const tax = gates.getCountryTaxStatus(code);
  const shipping = gates.getShippingCoverage(code);
  const support = gates.evaluateCountrySupportGate(code);
  const compliance = evaluateOrderCheckpoint({
    country: code,
    customerId: "dry-run",
    product: "dry-run",
    endUser: "dry-run",
  });
  const retention = evaluateRetentionGate();
  const oss = gates.getOssRegistrationStatus();

  const steps = [
    step("sales_lock", true, { salesEnabled: sales.salesEnabled, realOrderCreation: false }),
    step("supplier", true, { realSupplierConnected: false }),
    step("catalog", true, { aClassProduct: false, demoSellable: false }),
    step("price_stock", true, { purchasePrice: "UNKNOWN", stockTimestamp: "UNKNOWN" }),
    step("dropshipping", true, { confirmed: false }),
    step("tax", true, { chargeable: tax.chargeable, legalApproval: tax.legalApproval }),
    step("oss", true, { status: oss.status, registered: oss.registered }),
    step("payment", true, { paymentEnabled: sales.paymentEnabled, realMoneyMovement: false }),
    step("shipping", true, {
      countryTablePresent: shipping.countryTablePresent,
      liveCarrier: false,
      deliveryPromise: false,
    }),
    step("returns", true, { returnAddress: "UNKNOWN", refundLive: false }),
    step("tracking", true, { trackingNumber: null, liveTracking: false }),
    step("privacy", true, { retentionPolicy: retention.retentionPolicy, operationalClosure: false }),
    step("sanctions", true, {
      decision: compliance.decision,
      clear: false,
      liveLists: false,
      checkSucceeded: false,
    }),
    step("support", true, { liveStaff: support.liveStaff, responseSla: support.responseSla }),
    step("currency", tax.mismatch === true, gates.getCountryCurrencyStatus(code)),
  ];

  return {
    country: code,
    dryRun: true,
    realOrderCreated: false,
    realMoneyMovement: false,
    salesEnabled: isSalesEnabled(),
    chainPassed: false,
    steps,
    recordedAt: new Date().toISOString(),
  };
}

module.exports = {
  runEu27DryRunChain,
};
