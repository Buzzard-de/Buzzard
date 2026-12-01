/**
 * Read-only operational status for phases 33–50.
 * Every field is derived from the engine that owns it. Nothing here opens sales.
 */
const { isSalesEnabled, isEmergencyStop } = require("../salesMode");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { snapshot: marketplaceSnapshot } = require("../marketplace/marketplaceConnectorRegistry");
const { resolveConfig } = require("../supplier/realSupplierConnector");
const { dispatchEmail } = require("../notificationEngine");
const { internetCallStatus } = require("../voice/rtcMedia");

function publicReadiness() {
  const gate = evaluateSalesGate();
  const market = marketplaceSnapshot();
  const supplier = resolveConfig();
  const email = dispatchEmail();
  const voice = internetCallStatus();
  return {
    salesEnabled: isSalesEnabled() === true,
    emergencyStop: isEmergencyStop() === true,
    salesGate: gate.status,
    paymentLive: false,
    supplierLiveImport: supplier.liveImportEnabled === true,
    supplierDryRun: supplier.dryRun !== false,
    marketplaceChannels: market.channelCount,
    marketplaceAnyLive: market.anyLive === true,
    emailStatus: email.status,
    emailSent: email.providerCalled === true,
    voiceLiveNetwork: voice.internet === true,
  };
}

module.exports = { publicReadiness };
