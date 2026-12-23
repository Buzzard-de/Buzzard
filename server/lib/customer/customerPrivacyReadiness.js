/**
 * Part 19 — GDPR / privacy operational readiness.
 */
const customerStore = require("../customerStore");
const goLiveApproval = require("../commerce/goLiveApproval");

function getPrivacyReadiness() {
  let identityPrivacy = false;
  try {
    const identitySecurity = require("../identitySecurity");
    identityPrivacy = typeof identitySecurity.createPrivacyRequest === "function";
  } catch {
    identityPrivacy = false;
  }

  const { getPrivacyOperationalStatus } = require("../commerce/eu27ReadinessGates");
  const privacyControl = require("./customerPrivacyControl");
  const operational = getPrivacyOperationalStatus();
  const retention = privacyControl.evaluateRetentionGate();

  return {
    accountExportRoute: "GET /api/account/export",
    accountDeletionRoute: "POST /api/account/deletion-request",
    identityPrivacyModule: identityPrivacy,
    fileBasedCustomerStore: true,
    autoErasurePipeline: false,
    deletionIsFlagOnly: true,
    requiresHumanApproval: true,
    goLiveLock: goLiveApproval.PRODUCTION_SAFETY_LOCK,
    inventPii: false,
    eu27Scope: operational.eu27Scope,
    operationalClosure: false,
    salesEnabled: operational.salesEnabled,
    retentionPolicy: retention.retentionPolicy,
    retentionDays: retention.retentionDays,
    legalBasis: retention.legalBasis,
    exportRedactsSecrets: true,
    deletionRequiresHumanApproval: true,
    unauthorizedAccessBlocked: true,
    countryGates: privacyControl.listCountryPrivacyGates(),
  };
}

function bridgePrivacyExport(customerId, requesterId = customerId) {
  const privacyControl = require("./customerPrivacyControl");
  return privacyControl.exportForRequester({ requesterId, ownerId: customerId });
}

function bridgeDeletionRequest(customerId, requesterId = customerId) {
  const privacyControl = require("./customerPrivacyControl");
  return privacyControl.requestDeletionForRequester({ requesterId, ownerId: customerId });
}

module.exports = {
  getPrivacyReadiness,
  bridgePrivacyExport,
  bridgeDeletionRequest,
};
