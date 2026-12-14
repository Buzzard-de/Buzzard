"use strict";

function parseJsonl(text) {
  return String(text || "").trim() ? String(text).trim().split("\n").map((line) => JSON.parse(line)) : [];
}

function auditPlan({ journalText, plan }) {
  const rows = parseJsonl(journalText);
  const completed = [];
  for (const row of rows) {
    if (row.event === "TASK_COMPLETED" && !completed.includes(row.planId)) completed.push(row.planId);
  }
  const failed = rows.filter((row) => row.event === "TASK_SETTLED" && row.state === "FAILED");
  const repeats = {};
  for (const row of rows) {
    if (row.event !== "TASK_COMPLETED") continue;
    repeats[row.planId] = (repeats[row.planId] || 0) + 1;
  }
  const rescans = rows.filter((row) => row.event === "SCAN" || row.event === "PLAN_EXTENDED").length;
  const planIds = (plan?.tasks || []).map((task) => task.planId);
  const failedIds = new Set(failed.map((row) => row.planId));
  const exhausted = planIds.length > 0 && planIds.every((id) => completed.includes(id) || failedIds.has(id));
  return {
    queueExhausted: exhausted && rescans === 0,
    reason: rescans === 0 && exhausted ? "FINITE_PLAN_NO_RESCAN" : exhausted ? "EXHAUSTED_AFTER_RESCAN" : "WORK_REMAINING",
    completed: completed.length,
    failed: failed.map((row) => ({ id: row.planId, code: row.code })),
    repeats: Object.entries(repeats).filter(([, count]) => count > 1).map(([id, count]) => ({ id, count })),
    rescans,
    modelInstall: failed.some((row) => row.code === "MODEL_NOT_INSTALLED") ? "BLOCKED_EXTERNAL_DEPENDENCY" : null,
    calendarLimit: plan?.program?.deadlineAt || null,
    catalogWrite: false,
  };
}

module.exports = { auditPlan };
