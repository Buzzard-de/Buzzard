/**
 * Esat Bey defensive completion facade.
 * Ties monitoring, access, API checks, audit, anomaly, sanctions, alerts, and protection.
 */
const { envelope } = require("./esatBeyEnvelope");
const access = require("./esatBeyAccess");
const api = require("./esatBeyApiChecks");
const audit = require("./esatBeyAudit");
const anomaly = require("./esatBeyAnomaly");
const sanctions = require("./esatBeySanctions");
const alerts = require("./esatBeyAlerts");
const protection = require("./esatBeyProtection");
const monitor = require("./esatBeyMonitor");

function resetCompletion() {
  audit.resetAuditMemory();
  anomaly.resetAnomalies();
  alerts.resetAlerts();
}

function runDefensiveCheck(input = {}) {
  const kind = String(input.kind || "MONITOR").toUpperCase();
  if (kind === "ACCESS") return access.checkAccess(input);
  if (kind === "API") return api.checkApiRequest(input);
  if (kind === "AUDIT") return audit.appendAudit(input);
  if (kind === "ANOMALY") return anomaly.observeAnomaly(input.metric, input.increment);
  if (kind === "SANCTIONS") return sanctions.screenSanctions(input);
  if (kind === "ALERT") return alerts.raiseAlert(input);
  if (kind === "PROTECT") return protection.protectSystem(input);
  return monitor.monitoringSnapshot({ esatStatus: input.esatStatus || null });
}

function completionStatus() {
  return envelope(true, {
    id: "esat_bey",
    capabilities: [
      "security_monitoring",
      "access_control",
      "api_security_checks",
      "audit_logging",
      "anomaly_detection",
      "sanctions_hooks",
      "security_alerts",
      "system_protection",
    ],
    salesEnabled: false,
    stockBuy: "BLOCKED",
    sanctionsClearWithoutRealList: false,
    liveSoc: false,
    completeClaim: false,
  });
}

module.exports = {
  resetCompletion,
  runDefensiveCheck,
  completionStatus,
  checkAccess: access.checkAccess,
  requireHumanApproval: access.requireHumanApproval,
  checkApiRequest: api.checkApiRequest,
  appendAudit: audit.appendAudit,
  readAudit: audit.readAudit,
  observeAnomaly: anomaly.observeAnomaly,
  screenSanctions: sanctions.screenSanctions,
  raiseAlert: alerts.raiseAlert,
  listAlerts: alerts.listAlerts,
  protectSystem: protection.protectSystem,
  refuseStockBuy: protection.refuseStockBuy,
  refuseSalesUnlock: protection.refuseSalesUnlock,
  monitoringSnapshot: monitor.monitoringSnapshot,
};
