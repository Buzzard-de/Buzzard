/**
 * Local security alerts for Esat Bey.
 * Recorded in-process. No live dispatch backend.
 */
const crypto = require("crypto");
const { envelope, redactValue } = require("./esatBeyEnvelope");

const alerts = [];

function raiseAlert({ type = "SECURITY_ALERT", severity = "HIGH", source = "esat_bey", details = {} } = {}) {
  const alert = {
    id: `alt_${crypto.randomBytes(6).toString("hex")}`,
    type: String(type || "SECURITY_ALERT"),
    severity: String(severity || "HIGH"),
    source: String(source || "esat_bey"),
    details: redactValue(details && typeof details === "object" ? details : { value: details }),
    at: new Date().toISOString(),
    dispatched: false,
    liveDispatch: false,
    deliveryBlocked: true,
    deliveryReason: "no_authorized_alerting_backend",
    live: false,
  };
  alerts.unshift(alert);
  if (alerts.length > 300) alerts.pop();
  return envelope(true, {
    alert,
    dispatched: false,
    liveDispatch: false,
    hold: true,
  });
}

function listAlerts(limit = 20) {
  return envelope(true, {
    alerts: alerts.slice(0, Math.max(1, Number(limit) || 20)).map((row) => ({ ...row })),
    dispatched: false,
    liveDispatch: false,
  });
}

function resetAlerts() {
  alerts.length = 0;
}

module.exports = {
  raiseAlert,
  listAlerts,
  resetAlerts,
};
