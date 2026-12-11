"use strict";

const fs = require("fs");
const path = require("path");
const { createArmyDesk } = require("./armies");
const { findRunnableRecords } = require("./translation/continuous");
const { LIVE_HOME } = require("./runtime/autonomyBridge");
const { assertTestPath } = require("./catalogWriter");

const WAVE_CAP = 4;
const COMMERCIAL_BLOCKS = Object.freeze([
  ["order", "REAL_ORDER"],
  ["finance", "REAL_PAYMENT"],
  ["stock", "STOCK_PURCHASE"],
  ["supplier", "SUPPLIER_ORDER"],
  ["logistics", "LIVE_SHIPMENT"],
  ["customer", "CUSTOMER_MESSAGE"],
  ["marketing", "AD_SPEND"],
  ["website", "LIVE_CATALOG_PUBLISH"],
]);

function viewStatus(task) {
  if (!task) return "DISCOVERED";
  if (task.state === "WAITING_APPROVAL") return "WAITING_APPROVAL";
  if (task.state === "BLOCKED") return "BLOCKED";
  if (task.state === "LEASED") return "RUNNING";
  if (task.state === "FAILED") return "FAILED";
  if (task.state === "COMPLETED") return "COMPLETED";
  if (task.state === "QUEUED" && task.assignee) return "ASSIGNED";
  if (task.state === "QUEUED") return "QUEUED";
  return "DISCOVERED";
}

function safeReportPath(filePath) {
  if (!filePath) return { ok: true, path: null };
  const resolved = path.resolve(filePath);
  if (resolved === path.resolve(LIVE_HOME) || resolved.startsWith(`${path.resolve(LIVE_HOME)}${path.sep}`)) {
    return { ok: false, code: "LIVE_HOME_LOCKED" };
  }
  return assertTestPath(resolved);
}

function routeFindings(queue, records) {
  let routed = 0;
  for (const record of records) {
    for (const locale of Object.keys(record.slots || {})) {
      const stamp = `${record.id}:${locale}`;
      const present = queue.messages.some((message) => message.body && message.body.stamp === stamp);
      if (present) continue;
      queue.postMessage({
        from: "translation",
        to: "category",
        taskId: record.id,
        body: { stamp, locale, code: "WRONG_LANGUAGE_ROUTED", catalogWrite: false },
      });
      routed += 1;
    }
  }
  return routed;
}

function keepWorking(workforce, options = {}) {
  if (!workforce || !workforce.queue || !workforce.factory || !workforce.translation?.lane) {
    return { ok: false, code: "WORKFORCE_REQUIRED", catalogWrite: false };
  }
  const reportPath = safeReportPath(options.reportPath);
  if (!reportPath.ok) return { ok: false, code: reportPath.code, catalogWrite: false, processTouched: false };
  const cap = Math.min(WAVE_CAP, Number(options.waveCap) || WAVE_CAP, workforce.queue.maxConcurrent || WAVE_CAP);
  const recovered = workforce.queue.recover(options.now || Date.now());
  const discovered = options.tree ? findRunnableRecords(options.tree, options.limit || 8) : { records: options.records || [], approvalOnly: 0, invented: false, catalogWrite: false };
  const routed = routeFindings(workforce.queue, discovered.records);
  let translation;
  try {
    translation = workforce.translation.lane.run(discovered.records);
  } catch (error) {
    translation = { ok: false, code: "TRANSLATION_ERROR", translationComplete: false, counts: {}, errors: [{ code: "AGENT_ERROR" }], catalogWrite: false };
  }
  const desk = createArmyDesk({
    security: workforce.security,
    queue: workforce.queue,
    factory: workforce.factory,
    memory: workforce.memory,
    root: options.root || process.cwd(),
  });
  const armies = desk.drain(workforce.human, { waveCap: cap, input: options.armyInput || {} });
  const tasks = workforce.queue.list().map((task) => ({
    id: task.id,
    department: task.department,
    status: viewStatus(task),
    owner: task.owner || task.assignee || null,
    startedAt: task.startedAt || null,
    lastRunAt: task.lastRunAt || null,
    progress: task.progress || 0,
    dependsOn: task.dependsOn || [],
    result: task.result ? task.result.code || task.state : null,
  }));
  const byStatus = {};
  for (const task of tasks) byStatus[task.status] = (byStatus[task.status] || 0) + 1;
  const running = workforce.factory.busyCount();
  const report = {
    ok: translation.catalogWrite === false && armies.catalogWrite === false && armies.commercialStarted === false && running === 0,
    code: armies.waiting && armies.waiting.length ? "ARMY_FAILED_OTHERS_CONTINUED" : (translation.code === "MEANING_HELD" ? "MEANING_HELD" : (discovered.records.length ? "WORKING" : "IDLE_SCANNED")),
    invented: false,
    catalogWrite: false,
    commercialStarted: false,
    processTouched: false,
    recovered: recovered.recovered,
    routed,
    translation,
    armies,
    discovered: discovered.records.length,
    approvalOnly: discovered.approvalOnly,
    running,
    tasks,
    byStatus,
    blockedCommercial: COMMERCIAL_BLOCKS.map(([army, code]) => ({ army, code, status: "BLOCKED", runnable: false })),
    translationComplete: false,
    liveReadinessPercent: 0,
    at: new Date().toISOString(),
  };
  if (reportPath.path) {
    fs.mkdirSync(path.dirname(reportPath.path), { recursive: true });
    fs.writeFileSync(reportPath.path, `${JSON.stringify(report, null, 2)}\n`);
    report.reportPath = reportPath.path;
  }
  return report;
}

module.exports = { keepWorking, viewStatus, COMMERCIAL_BLOCKS, WAVE_CAP };
