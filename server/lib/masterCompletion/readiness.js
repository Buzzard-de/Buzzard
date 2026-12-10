/**
 * Read-only status for the phase 33–50 contracts present in this tree.
 * Nothing here opens sales, writes the live queue, or starts a runner.
 */
const { isSalesEnabled, isEmergencyStop } = require("../salesMode");
const { evaluateSalesGate } = require("../salesSafetyGate");
const { snapshot: marketplaceSnapshot } = require("../marketplace/marketplaceConnectorRegistry");
const { resolveConfig } = require("../supplier/realSupplierConnector");
const { dispatchEmail } = require("../notificationEngine");
const { internetCallStatus } = require("../voice/rtcMedia");
const { snapshot: carrierSnapshot } = require("../logistics/shippingConnectorRegistry");
const { status: tecdocStatus } = require("../adapters/tecdocSandboxService");

const SUPPLIER_ENV = [
  "REAL_SUPPLIER_CODE",
  "REAL_SUPPLIER_API_URL",
  "REAL_SUPPLIER_API_KEY",
  "REAL_SUPPLIER_LIVE_IMPORT",
];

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
    marketplaceConnectorsPresent: market.connectorsPresent === true,
    emailStatus: email.status,
    emailSent: email.providerCalled === true || email.status === "sent",
    voiceLiveNetwork: voice.internet === true,
    carrierAnyLive: carriers.anyLive === true,
    carrierCount: carriers.carrierCount,
    tecdocLive: tecdoc.live === true,
    tecdocMode: tecdoc.mode,
    supplierMissing: SUPPLIER_ENV.filter((name) => !process.env[name]),
    carrierMissingEnv: carriers.missingEnv,
    voiceMissingAccounts: voice.missingAccounts,
    tecdocMissing: tecdoc.missing,
    marketplaceExternal: "EXTERNAL_DEPENDENCY",
    phases33to50InThisTree: "PARTIAL",
    liveQueueWrite: false,
    runnerStarted: false,
  };
}

function launchDecision() {
  const readiness = publicReadiness();
  const blockers = ["HUMAN_APPROVAL_REQUIRED"];
  if (readiness.salesEnabled !== true) blockers.push("SALES_GATE_LOCKED");
  if (readiness.supplierLiveImport === true) blockers.push("SUPPLIER_LIVE");
  if (readiness.marketplaceAnyLive === true) blockers.push("MARKETPLACE_LIVE");
  if (readiness.carrierAnyLive === true) blockers.push("CARRIER_LIVE");
  if (readiness.tecdocLive === true) blockers.push("TECDOC_LIVE");
  if (readiness.paymentLive !== false) blockers.push("PAYMENT_LIVE");
  return { phase: 50, allowed: false, blockers, liveQueueWrite: false, runnerStarted: false };
}

module.exports = { publicReadiness, launchDecision };
