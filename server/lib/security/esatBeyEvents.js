/**
 * Local security event reporting for the Esat Bey controller.
 * Records in-process and to isolated audit files. No live dispatch.
 */
const crypto = require("crypto");
const { envelope, redactValue } = require("./esatBeyEnvelope");
const { appendAudit } = require("./esatBeyAudit");
const { raiseAlert } = require("./esatBeyAlerts");

const events = [];

function reportSecurityEvent({
  type = "SECURITY_EVENT",
  severity = "INFO",
  actor = "esat_bey",
  source = "esat_controller",
  details = {},
  alert = false,
} = {}) {
  const event = {
    id: `sec_${crypto.randomBytes(6).toString("hex")}`,
    type: String(type || "SECURITY_EVENT"),
    severity: String(severity || "INFO"),
    actor: String(actor || "esat_bey"),
    source: String(source || "esat_controller"),
    details: redactValue(details && typeof details === "object" ? details : { value: details }),
    at: new Date().toISOString(),
    live: false,
    dispatched: false,
  };

  const audit = appendAudit({
    type: event.type,
    actor: event.actor,
    severity: event.severity,
    details: { source: event.source, ...event.details },
  });
  if (!audit.ok) {
    return envelope(false, {
      persisted: false,
      dispatched: false,
      hold: true,
      code: audit.code || "AUDIT_WRITE_FAILED",
      reason: audit.reason || null,
      eventId: event.id,
    });
  }

  events.unshift(event);
  if (events.length > 400) events.pop();

  let raised = null;
  if (alert === true || event.severity === "HIGH") {
    raised = raiseAlert({
      type: event.type,
      severity: event.severity,
      source: event.source,
      details: event.details,
    });
  }

  return envelope(true, {
    event,
    persisted: true,
    dispatched: false,
    liveDispatch: false,
    alert: raised && raised.alert ? { id: raised.alert.id, dispatched: false } : null,
  });
}

function listSecurityEvents(limit = 20) {
  return envelope(true, {
    events: events.slice(0, Math.max(1, Number(limit) || 20)).map((row) => ({ ...row })),
    dispatched: false,
    liveDispatch: false,
  });
}

function resetSecurityEvents() {
  events.length = 0;
}

module.exports = {
  reportSecurityEvent,
  listSecurityEvents,
  resetSecurityEvents,
};
