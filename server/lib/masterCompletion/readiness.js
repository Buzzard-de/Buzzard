/**
 * Read-only operational status for phases 33–50.
 * Every field is derived from the engine that owns it. Nothing here opens sales.
 */
const { isSalesEnabled, isEmergencyStop } = require("../salesMode");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { snapshot: marketplaceSnapshot } = require("../marketplace/marketplaceConnectorRegistry");
const { resolveConfig, liveRequirements } = require("../supplier/realSupplierConnector");
const { dispatchEmail } = require("../notificationEngine");
const { internetCallStatus } = require("../voice/rtcMedia");
const { snapshot: carrierSnapshot } = require("../logistics/shippingConnectorRegistry");
const { status: tecdocStatus } = require("../adapters/tecdocSandboxService");

function publicReadiness() {
  const gate = evaluateSalesGate();
  const market = marketplaceSnapshot();
  const supplier = resolveConfig();
  const email = dispatchEmail();
  const voice = internetCallStatus();
  const carriers = carrierSnapshot();
  const tecdoc = tecdocStatus();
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
    carrierAnyLive: carriers.anyLive === true,
    carrierCount: carriers.carrierCount,
    tecdocLive: tecdoc.live === true,
    tecdocMode: tecdoc.mode,
    supplierMissing: liveRequirements().missing,
    carrierMissingEnv: carriers.missingEnv,
    voiceMissingAccounts: voice.missingAccounts,
    marketplaceExternal: "EXTERNAL_DEPENDENCY",
  };
}

module.exports = { publicReadiness };
