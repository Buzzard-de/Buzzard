"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("./catalogWriter");

const BLOCKED_GATES = Object.freeze([
  Object.freeze({ id: "model-download", team: "translation", task: "install-weights", status: "blocked", code: "APPROVAL_REQUIRED", detail: "Model ağırlığı ve ctranslate2/sentencepiece kurulumu onay bekleiyor." }),
  Object.freeze({ id: "production-catalog", team: "catalog", task: "write-production-catalog", status: "blocked", code: "CATALOG_WRITE_NOT_ARMED", detail: "Üretim kataloğuna yazım kapalı." }),
  Object.freeze({ id: "commerce", team: "security", task: "commercial-execution", status: "blocked", code: "COMMERCIAL_BLOCKED", detail: "Ödeme, satın alma ve gönderim kapalı." }),
  Object.freeze({ id: "git-deploy", team: "command", task: "commit-push-merge-deploy", status: "blocked", code: "DEPLOY_NOT_APPROVED", detail: "Commit, push, merge ve production deployment kapalı." }),
]);

function berlinNow(date = new Date()) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

function renderDayReport(state) {
  const teamLines = Object.entries(state.summary.teams).map(([team, counts]) => (
    `- ${team}: tamam ${counts.done}, hata ${counts.failed}, açık ${counts.open}`
  ));
  const blockedLines = BLOCKED_GATES.map((gate) => `- ${gate.task}: ${gate.code}. ${gate.detail}`);
  return [
    "# Buzzard Global AI Workforce",
    "",
    `Gün 1 kaydı. Yazılma zamanı: ${berlinNow()} (Europe/Berlin).`,
    "",
    `Kayıtlı yazılım görevi: ${state.summary.done} tamam, ${state.summary.failed} hata, ${state.summary.open} açık.`,
    "Canlı çeviri kapalı. Üretim kataloğu kapalı. Ticari işlem kapalı.",
    "",
    "## Takımlar",
    ...teamLines,
    "",
    "## Blokeli onay kapıları",
    ...blockedLines,
    "",
    ...(state.eightDay ? [
      "## Sekiz günlük süre",
      `- Başlangıç: ${state.eightDay.startedAt} (${state.eightDay.startedLabel})`,
      `- Bitiş: ${state.eightDay.deadlineAt} (${state.eightDay.deadlineLabel})`,
      `- Süre: ${state.eightDay.durationHours} saat`,
      state.eightDay.watchdogPid ? `- Watchdog pid: ${state.eightDay.watchdogPid}` : "- Watchdog henüz süreç kimliği yazmadı.",
      state.eightDay.runnerPid ? `- Runner pid: ${state.eightDay.runnerPid}` : "- Runner pid kalp atışında.",
      "",
    ] : []),
  ].join("\n");
}

function createRegistry() {
  const entries = [];

  function record(entry) {
    const row = {
      id: `rec_${entries.length + 1}`,
      at: new Date().toISOString(),
      team: entry.team,
      task: entry.task,
      status: entry.status,
      code: entry.code || null,
      detail: entry.detail || null,
    };
    entries.push(row);
    return row;
  }

  function summary() {
    const teams = {};
    for (const entry of entries) {
      const team = entry.team || "unassigned";
      if (!teams[team]) teams[team] = { done: 0, failed: 0, open: 0 };
      if (entry.status === "done") teams[team].done += 1;
      else if (entry.status === "failed") teams[team].failed += 1;
      else teams[team].open += 1;
    }
    const done = entries.filter((entry) => entry.status === "done").length;
    const failed = entries.filter((entry) => entry.status === "failed").length;
    const open = entries.length - done - failed;
    return {
      entries: entries.length,
      done,
      failed,
      open,
      teams,
      softwareCompletion: entries.length ? Math.round((done / entries.length) * 100) : 0,
      weightsInstalled: false,
      liveTranslation: false,
      productionCatalogArmed: false,
      commercialExecution: "BLOCKED",
      blockedGates: BLOCKED_GATES.length,
    };
  }

  function flush(filePath) {
    const gate = assertTestPath(filePath || "");
    if (!gate.ok) return { ok: false, code: gate.code };
    fs.mkdirSync(path.dirname(gate.path), { recursive: true });
    const clockPath = path.join(path.dirname(gate.path), "eight-day", "clock.json");
    const servicePath = path.join(path.dirname(gate.path), "eight-day", "service.json");
    const clock = fs.existsSync(clockPath) ? JSON.parse(fs.readFileSync(clockPath, "utf8")) : null;
    const service = fs.existsSync(servicePath) ? JSON.parse(fs.readFileSync(servicePath, "utf8")) : null;
    const eightDay = clock ? {
      ...clock,
      watchdogPid: service?.pid || null,
      runnerPid: service?.runnerPid || null,
      phase: service?.phase || null,
    } : null;
    const state = { summary: summary(), entries, blocked: BLOCKED_GATES.map((gate) => ({ ...gate })), eightDay };
    fs.writeFileSync(gate.path, `${JSON.stringify(state, null, 2)}\n`);
    const reportPath = path.join(path.dirname(gate.path), "day-1.md");
    fs.writeFileSync(reportPath, renderDayReport(state));
    return { ok: true, path: gate.path, reportPath };
  }

  return { record, summary, flush, entries };
}

module.exports = { createRegistry, BLOCKED_GATES, renderDayReport };
