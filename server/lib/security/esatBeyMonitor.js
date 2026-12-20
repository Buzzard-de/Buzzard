/**
 * Security monitoring snapshot for Esat Bey.
 * In-process only. Not a hosted 24/7 SOC.
 */
const { envelope } = require("./esatBeyEnvelope");
const { listAlerts } = require("./esatBeyAlerts");
const { protectSystem } = require("./esatBeyProtection");
const { readAudit } = require("./esatBeyAudit");

function monitoringSnapshot({ esatStatus = null } = {}) {
  const protection = protectSystem();
  const alerts = listAlerts(10);
  const audit = readAudit(10);
  return envelope(true, {
    monitor: "esat_bey",
    liveSoc: false,
    liveVerified: false,
    completeClaim: false,
    esat: esatStatus,
    protection: {
      salesEnabled: false,
      salesLocked: true,
      stockBuy: "BLOCKED",
    },
    alertCount: (alerts.alerts || []).length,
    auditOk: audit.ok === true,
    protectionOk: protection.ok === true,
    note: "Local defensive monitoring. HMAC, egress, and sales lock stay independent.",
  });
}

module.exports = {
  monitoringSnapshot,
};
