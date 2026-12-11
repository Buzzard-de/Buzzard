"use strict";

const fs = require("fs");
const path = require("path");
const { assertTestPath } = require("../catalogWriter");

const DAY_MS = 24 * 60 * 60 * 1000;

function programDay(now, startedAt) {
  const elapsed = now - Date.parse(startedAt);
  if (!Number.isFinite(elapsed) || elapsed < 0) return 0;
  return Math.floor(elapsed / DAY_MS) + 1;
}

function berlinLabel(now) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(now));
}

function writeDayRecord({ home, fileName = "day-record.md", now = Date.now(), clock, journalText = "", service = null }) {
  const gate = assertTestPath(path.join(home, fileName));
  if (!gate.ok) return { ok: false, code: gate.code, catalogWrite: false };
  const rows = journalText.trim() ? journalText.trim().split("\n").map((line) => JSON.parse(line)) : [];
  const completed = {};
  for (const row of rows) {
    if (row.event !== "TASK_COMPLETED") continue;
    completed[row.planId] = (completed[row.planId] || 0) + 1;
  }
  const day = programDay(now, clock.startedAt);
  const lines = [
    `# Program günü ${day}`,
    "",
    `Yazılma zamanı: ${berlinLabel(now)} (Europe/Berlin).`,
    `Başlangıç: ${clock.startedAt}. Bitiş: ${clock.deadlineAt}.`,
    `Tamamlanan plan kimliği: ${Object.keys(completed).length}.`,
    `Tekrarlanan tamamlanma: ${Object.values(completed).filter((count) => count > 1).length}.`,
    service ? `Watchdog pid: ${service.pid}. Runner pid: ${service.runnerPid}. Çökme: ${service.crashes}.` : "Süreç kaydı yok.",
    "Katalog yazılmadı. Ticari işlem başlamadı.",
    "",
  ];
  fs.mkdirSync(path.dirname(gate.path), { recursive: true });
  fs.writeFileSync(gate.path, lines.join("\n"));
  return { ok: true, day, path: gate.path, repeated: lines[5], catalogWrite: false };
}

module.exports = { programDay, writeDayRecord, DAY_MS };
