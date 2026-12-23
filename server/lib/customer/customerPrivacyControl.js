/**
 * Local GDPR control gates.
 * Does not invent retention periods, legal bases, or operational closure.
 */
const customerStore = require("../customerStore");

const EU27 = Object.freeze([
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR",
  "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
]);

const SECRET_KEY = /password|passwd|token|secret|hash|authorization|cookie|session/i;

function maskEmail(email) {
  const value = String(email || "");
  const at = value.indexOf("@");
  if (at < 1) return value ? "***" : "";
  return `${value[0]}***${value.slice(at)}`;
}

function maskPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  return `***${digits.slice(-2)}`;
}

function redactSecrets(value) {
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item));
  if (!value || typeof value !== "object") return value;
  const next = {};
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) continue;
    next[key] = redactSecrets(nested);
  }
  return next;
}

function maskForLog(record = {}) {
  return {
    customerId: record.id || record.customerId || null,
    country: record.country || "UNKNOWN",
    email: maskEmail(record.email),
    phone: maskPhone(record.phone),
  };
}

function assertCustomerDataAccess({ requesterId, ownerId, requesterCountry, ownerCountry } = {}) {
  if (!requesterId || !ownerId) {
    return {
      allowed: false,
      code: "customer_auth_required",
      status: 401,
    };
  }
  if (String(requesterId) !== String(ownerId)) {
    return {
      allowed: false,
      code: "customer_data_forbidden",
      status: 403,
    };
  }
  if (requesterCountry && ownerCountry && String(requesterCountry).toUpperCase() !== String(ownerCountry).toUpperCase()) {
    return {
      allowed: false,
      code: "customer_country_mismatch",
      status: 403,
    };
  }
  return { allowed: true, code: null, status: 200 };
}

function evaluateRetentionGate() {
  return {
    retentionPolicy: "UNKNOWN",
    retentionDays: null,
    legalBasis: "UNKNOWN",
    autoErasureAllowed: false,
    hold: true,
    reason: "retention_period_unknown",
  };
}

function evaluateDeletionGate({ humanApproved = false } = {}) {
  const retention = evaluateRetentionGate();
  return {
    ...retention,
    humanApproved: humanApproved === true,
    deletionRequested: true,
    deletionExecuted: false,
    autoExecuted: false,
    status: "PENDING_HUMAN_REVIEW",
    executeBlocked: true,
    executeReason: retention.hold
      ? "retention_period_unknown"
      : humanApproved === true
        ? "human_execution_required"
        : "human_approval_required",
  };
}

function executeDeletion() {
  return {
    deleted: false,
    autoExecuted: false,
    ...evaluateDeletionGate({ humanApproved: false }),
    code: "deletion_execution_blocked",
    status: 403,
  };
}

function recordPrivacyAudit({ action, customerId, result, reason, metadata } = {}) {
  try {
    const operationsAudit = require("../operations/operationsAudit");
    return operationsAudit.recordAudit({
      actor: customerId || "anonymous",
      action: action || "privacy_control",
      resource: "customer",
      resourceId: customerId || null,
      result: result || "recorded",
      reason: reason || null,
      metadata: metadata ? maskForLog(metadata) : null,
    });
  } catch {
    return { recorded: false, code: "audit_unavailable" };
  }
}

function exportForRequester({ requesterId, ownerId, requesterCountry } = {}) {
  const owner = ownerId ? customerStore.findById(ownerId) : null;
  const access = assertCustomerDataAccess({
    requesterId,
    ownerId,
    requesterCountry,
    ownerCountry: owner?.country,
  });
  if (!access.allowed) {
    recordPrivacyAudit({
      action: "privacy_export_denied",
      customerId: requesterId || null,
      result: "denied",
      reason: access.code,
    });
    return { error: access.code, status: access.status, exported: false };
  }
  if (!owner) {
    return { error: "account.notFound", status: 404, exported: false };
  }

  const exported = customerStore.exportCustomerData(owner.id);
  if (!exported) {
    return { error: "account.notFound", status: 404, exported: false };
  }

  const safeCustomer = redactSecrets(exported.customer || {});
  recordPrivacyAudit({
    action: "privacy_export",
    customerId: owner.id,
    result: "success",
    metadata: owner,
  });

  return {
    exported: true,
    exportedAt: exported.exportedAt,
    customer: safeCustomer,
    secretsRedacted: true,
    retentionPolicy: "UNKNOWN",
    country: owner.country || "UNKNOWN",
  };
}

function requestDeletionForRequester({ requesterId, ownerId } = {}) {
  const owner = ownerId ? customerStore.findById(ownerId) : null;
  const access = assertCustomerDataAccess({ requesterId, ownerId });
  if (!access.allowed) {
    recordPrivacyAudit({
      action: "privacy_deletion_denied",
      customerId: requesterId || null,
      result: "denied",
      reason: access.code,
    });
    return { error: access.code, status: access.status, requested: false };
  }
  if (!owner) {
    return { error: "account.notFound", status: 404, requested: false };
  }

  const requestedAt = customerStore.requestDeletion(owner.id);
  const gate = evaluateDeletionGate({ humanApproved: false });
  recordPrivacyAudit({
    action: "privacy_deletion_request",
    customerId: owner.id,
    result: "pending_human_review",
    metadata: owner,
  });
  return {
    requested: true,
    requestedAt,
    country: owner.country || "UNKNOWN",
    ...gate,
  };
}

function listCountryPrivacyGates() {
  const retention = evaluateRetentionGate();
  return EU27.map((country) => ({
    country,
    exportAvailable: true,
    deletionRequiresHumanApproval: true,
    autoErasurePipeline: false,
    retentionPolicy: retention.retentionPolicy,
    legalBasis: retention.legalBasis,
    operationalClosure: false,
    unauthorizedAccessBlocked: true,
  }));
}

module.exports = {
  maskEmail,
  maskPhone,
  maskForLog,
  redactSecrets,
  assertCustomerDataAccess,
  evaluateRetentionGate,
  evaluateDeletionGate,
  executeDeletion,
  exportForRequester,
  requestDeletionForRequester,
  listCountryPrivacyGates,
  recordPrivacyAudit,
};
