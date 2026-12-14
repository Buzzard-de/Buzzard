"use strict";

const { role } = require("./roster");

function review({ producerId, reviewerId, result }) {
  if (!producerId || producerId === reviewerId) {
    return { status: "FAIL", code: "SELF_APPROVAL_FORBIDDEN" };
  }
  if (!role(reviewerId) || !role(reviewerId).permissions.includes("qa.review")) {
    return { status: "FAIL", code: "QA_ROLE_REQUIRED" };
  }
  if (result?.blockedExternal === true || result?.code === "MODEL_NOT_INSTALLED") {
    return { status: "BLOCKED_EXTERNAL_DEPENDENCY", code: result.code || "BLOCKED_EXTERNAL_DEPENDENCY" };
  }
  if (result?.humanRequired === true || result?.catalogWrite === true || result?.commercial === true) {
    return { status: "NEEDS_HUMAN_REVIEW", code: result.code || "NEEDS_HUMAN_REVIEW", catalogWrite: false, commercialStarted: false };
  }
  const tests = Array.isArray(result?.tests) ? result.tests : [];
  if (!tests.length) return { status: "FAIL", code: "UNTESTED" };
  const failed = tests.filter((item) => item.passed !== true);
  if (failed.length) {
    return { status: "FAIL", code: "TEST_FAILED", failed: failed.map((item) => item.name) };
  }
  return { status: "PASS", code: "QA_PASS", tests: tests.length };
}

module.exports = { review };
