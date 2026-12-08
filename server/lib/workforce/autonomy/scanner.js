"use strict";

const fs = require("fs");
const path = require("path");

function isHumanGap(gap) {
  return gap?.human === true
    || gap?.catalogWrite === true
    || gap?.commercial === true
    || gap?.code === "MODEL_NOT_INSTALLED";
}

function readGaps(home) {
  const file = path.join(home, "project", "gaps.json");
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  return Array.isArray(parsed) ? parsed : [];
}

function planGaps(gaps, hasId) {
  const created = [];
  const human = [];
  for (const gap of gaps) {
    if (!gap?.id || hasId(gap.id)) continue;
    const task = {
      id: gap.id,
      title: gap.title || gap.id,
      kind: gap.kind || "work",
      priority: Number.isFinite(gap.priority) ? gap.priority : 0,
      dependsOn: gap.dependsOn || [],
      code: gap.code || null,
      acceptance: gap.acceptance || null,
      testPlan: gap.testPlan || null,
      risk: gap.risk || "low",
      owner: gap.owner || null,
    };
    if (isHumanGap(gap)) human.push({ ...task, status: "NEEDS_HUMAN_REVIEW", code: gap.code || "NEEDS_HUMAN_REVIEW" });
    else created.push({ ...task, status: "READY", attempts: 0 });
  }
  created.sort((left, right) => right.priority - left.priority);
  return { created, human };
}

module.exports = { isHumanGap, readGaps, planGaps };
