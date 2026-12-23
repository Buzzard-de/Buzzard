/**
 * Part 19 — Customer support readiness.
 */
const fs = require("fs");
const path = require("path");
const customerAuthBridge = require("./customerAuthBridge");

function getSupportReadiness() {
  const supportEnabled = fs.existsSync(path.join(__dirname, "..", "customerSupport.js"));
  const { getSupportLanguageStatus } = require("../commerce/eu27ReadinessGates");
  const languages = getSupportLanguageStatus();
  return {
    supportModule: supportEnabled,
    customerUi: fs.existsSync(path.join(__dirname, "../../../components/account/AccountSupportPanel.tsx")),
    authBridge: true,
    unifiedCustomerSession: true,
    orderOwnershipCheckRequired: true,
    ticketCreateWhileSalesOff: true,
    liveStaff: false,
    responseSla: "UNKNOWN",
    autoReplyLimited: true,
    humanApprovalSeparated: true,
    failClosedWhenUnavailable: true,
    missingOfficialLocales: languages.missingOfficialLocales,
    marketLanguageCoverage: languages.marketLanguageCoverage,
    countryGates: languages.marketLanguageCoverage.map((row) => {
      const { evaluateCountrySupportGate } = require("../commerce/eu27ReadinessGates");
      return evaluateCountrySupportGate(row.country);
    }),
  };
}

function validateSupportAuth(req) {
  return customerAuthBridge.resolveCustomerSession(req);
}

module.exports = {
  getSupportReadiness,
  validateSupportAuth,
};
