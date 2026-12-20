/**
 * G10 dry-run facade for payment and logistics.
 * Public functions return the shared contract envelope. live stays false.
 */

const paypalAdapter = require("./paypalAdapter");
const deutscheBankAdapter = require("./deutscheBankAdapter");
const sepaAdapter = require("./sepaAdapter");
const paymentStatus = require("./paymentStatus");
const carrierOperations = require("../../logistics/carrierOperations");
const returnShipping = require("../../logistics/returnShipping");
const { envelope } = require("./contractEnvelope");

function resetAll() {
  paymentStatus.resetStore();
  carrierOperations.resetStore();
  returnShipping.resetStore();
}

function diagnostics() {
  return envelope({
    ok: true,
    paypal: paypalAdapter.operationalStatus(),
    deutscheBank: deutscheBankAdapter.operationalStatus(),
    sepa: sepaAdapter.operationalStatus(),
    carriers: carrierOperations.listCarriers().carriers,
    realMoneyMovement: false,
    labelPurchased: false,
    liveVerified: false,
  });
}

module.exports = {
  resetAll,
  diagnostics,
  paypalAdapter,
  deutscheBankAdapter,
  sepaAdapter,
  paymentStatus,
  carrierOperations,
  returnShipping,
};
