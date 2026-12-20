/**
 * G10 dry-run facade for payment and logistics.
 * Public functions return the shared contract envelope. live stays false.
 */

const paypalAdapter = require("./paypalAdapter");
const deutscheBankAdapter = require("./deutscheBankAdapter");
const sepaAdapter = require("./sepaAdapter");
const paymentStatus = require("./paymentStatus");
const paymentVerification = require("./paymentVerification");
const refundIntegration = require("./refundIntegration");
const paymentAudit = require("./paymentAudit");
const isolated = require("./paylogIsolatedStore");
const carrierOperations = require("../../logistics/carrierOperations");
const returnShipping = require("../../logistics/returnShipping");
const orderTracking = require("../../logistics/orderTracking");
const amazonLogisticsAdapter = require("../../logistics/amazonLogisticsAdapter");
const { envelope } = require("./contractEnvelope");

function resetAll() {
  isolated.resetStore();
  paymentStatus.resetStore();
  carrierOperations.resetStore();
  returnShipping.resetStore();
  refundIntegration.resetStore();
}

function diagnostics() {
  return envelope({
    ok: true,
    paypal: paypalAdapter.operationalStatus(),
    deutscheBank: deutscheBankAdapter.operationalStatus(),
    sepa: sepaAdapter.operationalStatus(),
    carriers: carrierOperations.listSupportedCarriers().carriers,
    amazonLogistics: amazonLogisticsAdapter.operationalStatus(),
    realMoneyMovement: false,
    labelPurchased: false,
    liveVerified: false,
    salesEnabled: false,
    storePath: isolated.currentPath(),
  });
}

module.exports = {
  resetAll,
  diagnostics,
  paypalAdapter,
  deutscheBankAdapter,
  sepaAdapter,
  paymentStatus,
  paymentVerification,
  refundIntegration,
  paymentAudit,
  carrierOperations,
  returnShipping,
  orderTracking,
  amazonLogisticsAdapter,
};
