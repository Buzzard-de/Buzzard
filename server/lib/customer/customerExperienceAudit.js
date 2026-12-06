/**
 * Part 19 — Customer action audit (wraps Part 17 operationsAudit).
 */
const { CUSTOMER_AUDIT_ACTIONS } = require("../../core/customerExperienceConstants");

function recordCustomerAction(req, { action, resource, resourceId, result = "success", reason, metadata } = {}) {
  const operationsAudit = require("../operations/operationsAudit");
  const session = req.customerSession;
  // The customer's id identifies the actor; the address is personal data the audit trail does not need.
  const actor = session?.customerId ? String(session.customerId) : session ? "customer" : "anonymous";
  return operationsAudit.recordAudit({
    actor,
    action,
    resource,
    resourceId,
    result,
    reason,
    correlationId: req.correlationId || req.operationsContext?.correlationId,
    requestId: req.requestId || req.operationsContext?.requestId,
    metadata: { ...metadata, authSource: session?.authSource },
  });
}

module.exports = {
  CUSTOMER_AUDIT_ACTIONS,
  recordCustomerAction,
};
