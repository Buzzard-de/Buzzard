/**
 * Official-authority and EU-transfer gates.
 * Neither path releases customer data or treats a legal question as decided.
 */

function submitAuthorityRequest({ authority, country, legalBasis, scope } = {}) {
  const missing = [authority, country, legalBasis, scope].some((value) => !String(value || "").trim());
  if (missing) {
    return {
      ok: false,
      code: "INCOMPLETE_REQUEST",
      status: "REJECTED_INTAKE",
      dataReleased: false,
      autoFulfilled: false,
    };
  }
  return {
    ok: true,
    code: "PENDING_VERIFICATION",
    status: "PENDING_VERIFICATION",
    legalStatus: "LEGAL_REVIEW_REQUIRED",
    dataReleased: false,
    autoFulfilled: false,
    customerPayload: null,
  };
}

function assessEuTransfer({ from, to } = {}) {
  return {
    allowed: false,
    decision: "LEGAL_REVIEW_REQUIRED",
    dataMoved: false,
    from: String(from || "").trim().toUpperCase(),
    to: String(to || "").trim().toUpperCase(),
    liveTransfer: false,
  };
}

module.exports = { submitAuthorityRequest, assessEuTransfer };
