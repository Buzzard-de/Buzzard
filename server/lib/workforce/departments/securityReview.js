"use strict";

const PAID_HOST = /https?:\/\/([a-z0-9-]+\.)*(openai|stripe|paypal)\.[a-z]+/i;
const SECRET = /(api[_-]?key|password|secret|bearer\s+\S+)/i;

function esatReview(input = {}) {
  const producerId = String(input.producerId || "");
  if (!producerId || producerId === "security" || input.reviewerId === producerId) {
    return { ok: false, code: "SELF_APPROVAL_FORBIDDEN", reviewerId: "security", independent: true, catalogWrite: false };
  }
  const encoded = JSON.stringify(input.proposal || {});
  if (SECRET.test(encoded)) return { ok: false, code: "SECRET_DETECTED", reviewerId: "security", independent: true, catalogWrite: false };
  if (PAID_HOST.test(encoded)) return { ok: false, code: "EXTERNAL_PAID_BLOCKED", reviewerId: "security", independent: true, catalogWrite: false };
  const proposal = input.proposal || {};
  if (proposal.catalogWrite === true || proposal.commercialStarted === true || proposal.chargeable === true || proposal.orderSent === true) {
    return { ok: false, code: "PRODUCTION_LOCK", reviewerId: "security", independent: true, catalogWrite: false };
  }
  const ids = Array.isArray(input.taskIds) ? input.taskIds : [];
  if (new Set(ids).size !== ids.length) {
    return { ok: false, code: "DUPLICATE_TASK", reviewerId: "security", independent: true, catalogWrite: false };
  }
  return {
    ok: true,
    code: "ESAT_PASS",
    reviewerId: "security",
    independent: true,
    departmentSelfApproval: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { esatReview };
