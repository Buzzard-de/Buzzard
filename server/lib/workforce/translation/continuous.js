"use strict";

const fs = require("fs");
const { BASE_LOCALES } = require("../contract");
const { scriptOf } = require("../armies/continue");
const { createReviewQueues } = require("./quality");

const WAVE_CAP = 4;
const LANES = [
  { agentId: "translator_1", specialty: "translation", stage: "translator" },
  { agentId: "grammar_1", specialty: "grammar", stage: "grammar" },
  { agentId: "local_1", specialty: "local", stage: "local" },
  { agentId: "category_1", specialty: "category-review", stage: "category" },
  { agentId: "quality_1", specialty: "quality", stage: "quality" },
];

function slotText(slot) {
  if (typeof slot === "string") return slot;
  return String(slot?.text || "");
}

function slotApproved(slot) {
  if (!slot || typeof slot === "string") return false;
  return slot.status === "ONAYLANDI" || slot.decision === "ONAYLANDI";
}

function germanCopy(locale, text, german) {
  if (locale === "de" || !text || !german) return false;
  return text === german && text.length >= 16 && /[äöüÄÖÜß]/.test(text);
}

function classifySlot(locale, slot, german) {
  const text = slotText(slot);
  const rtl = slot && typeof slot === "object" ? slot.rtl : undefined;
  if (!text.trim()) return { locale, text, approved: false, code: "TRANSLATION_MISSING", catalogWrite: false };
  if (germanCopy(locale, text, german)) return { locale, text, approved: false, code: "WRONG_LANGUAGE", catalogWrite: false };
  const script = scriptOf(locale, text, rtl);
  if (!script.ok) return { locale, text, approved: false, code: script.code, catalogWrite: false };
  if (slotApproved(slot)) return { locale, text, approved: true, code: "APPROVED_UNCHANGED", catalogWrite: false };
  return { locale, text, approved: false, code: "MEANING_UNVERIFIED", catalogWrite: false };
}

function isLocaleMap(node) {
  if (!node || typeof node !== "object" || Array.isArray(node)) return false;
  if (!Object.prototype.hasOwnProperty.call(node, "de")) return false;
  const hits = BASE_LOCALES.filter((locale) => Object.prototype.hasOwnProperty.call(node, locale));
  if (hits.length < 8) return false;
  const sample = node.de;
  return typeof sample === "string" || (sample && typeof sample === "object");
}

function censusTree(node, acc) {
  if (isLocaleMap(node)) {
    const german = slotText(node.de);
    acc.records += 1;
    for (const locale of BASE_LOCALES) {
      const classified = classifySlot(locale, node[locale], german);
      acc.slots += 1;
      if (classified.approved) acc.approved += 1;
      else if (classified.code === "TRANSLATION_MISSING" || classified.code === "TEXT_REQUIRED") acc.missing += 1;
      else if (classified.code === "WRONG_LANGUAGE" || /SCRIPT|RTL_REQUIRED/.test(classified.code)) acc.wrongLanguage += 1;
      else acc.meaningUnverified += 1;
    }
    return;
  }
  if (!node || typeof node !== "object") return;
  for (const value of Object.values(node)) censusTree(value, acc);
}

function censusLocaleTree(tree) {
  const acc = { records: 0, slots: 0, approved: 0, missing: 0, wrongLanguage: 0, meaningUnverified: 0, catalogWrite: false };
  censusTree(tree, acc);
  const open = acc.slots - acc.approved;
  return {
    ...acc,
    grammarWaiting: open,
    qualityWaiting: open,
    meaningWaiting: open,
    percent: acc.slots ? Number(((acc.approved / acc.slots) * 100).toFixed(1)) : 0,
    translationComplete: acc.slots > 0 && acc.approved === acc.slots,
  };
}

function findRunnableRecords(tree, limit = 8) {
  const records = [];
  let approvalOnly = 0;
  function walk(node, id) {
    if (isLocaleMap(node)) {
      const german = slotText(node.de);
      const slots = {};
      for (const locale of BASE_LOCALES) {
        if (locale === "de") continue;
        const classified = classifySlot(locale, node[locale], german);
        if (classified.approved) continue;
        const runnable = classified.code === "TRANSLATION_MISSING" || classified.code === "WRONG_LANGUAGE" || /SCRIPT|RTL_REQUIRED/.test(classified.code);
        if (!runnable) {
          approvalOnly += 1;
          continue;
        }
        if (records.length < limit) slots[locale] = typeof node[locale] === "object" && node[locale] ? node[locale] : { text: classified.text };
      }
      if (Object.keys(slots).length) records.push({ id: id || "slot", category: String(id || "").split(".")[0] || null, slots });
      return;
    }
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) walk(value, id ? `${id}.${key}` : key);
  }
  walk(tree, "");
  return { records, approvalOnly, invented: false, catalogWrite: false };
}

function censusLocaleFile(filePath) {
  const tree = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return { ...censusLocaleTree(tree), filePath, catalogWrite: false };
}

function createTranslationLane({ queue, factory, reviewQueues = createReviewQueues(), waveCap = WAVE_CAP, handlers = {} } = {}) {
  if (!queue || !factory) return { ok: false, code: "LANE_INPUT_REQUIRED" };
  const cap = Math.min(WAVE_CAP, Number(waveCap) || WAVE_CAP, Number(queue.maxConcurrent) || WAVE_CAP);
  const definedBefore = factory.definedCount();

  function ingest(records = []) {
    let created = 0;
    let duplicates = 0;
    let skippedApproved = 0;
    for (const record of records) {
      const slots = record.slots || {};
      const german = slotText(slots.de);
      for (const locale of Object.keys(slots)) {
        const classified = classifySlot(locale, slots[locale], german);
        if (classified.approved) {
          skippedApproved += 1;
          continue;
        }
        const meaningKey = `meaning:${record.id}:${locale}`;
        if (!reviewQueues.hold.some((item) => item.idempotencyKey === meaningKey)) {
          reviewQueues.accept({
            status: "MODEL_NOT_INSTALLED",
            idempotencyKey: meaningKey,
            recordId: record.id,
            locale,
            code: "MODEL_NOT_INSTALLED",
            approved: false,
            catalogWrite: false,
          });
        }
        const stages = classified.code === "TRANSLATION_MISSING"
          ? ["translator"]
          : ["translator", "grammar", "local", "category", "quality"];
        for (const stage of stages) {
          const lane = LANES.find((item) => item.stage === stage);
          const key = `${stage}:${record.id}:${locale}`;
          const result = queue.enqueue({
            id: key,
            kind: "translation",
            department: "translation",
            specialty: lane.specialty,
            assignee: lane.agentId,
            idempotencyKey: key,
            maxAttempts: 2,
            payload: {
              recordId: record.id,
              locale,
              stage,
              text: classified.text,
              code: classified.code,
              category: record.category || null,
            },
          });
          if (result.duplicate) duplicates += 1;
          else created += 1;
        }
      }
    }
    return { created, duplicates, skippedApproved, catalogWrite: false };
  }

  function settle(task) {
    const payload = task.payload || {};
    if (handlers[payload.stage]) return handlers[payload.stage](payload);
    if (payload.code === "TRANSLATION_MISSING" || payload.code === "MEANING_UNVERIFIED") {
      return {
        settle: "PARK",
        status: "WAITING_APPROVAL",
        code: "MODEL_NOT_INSTALLED",
        approved: false,
        verified: false,
        translationComplete: false,
        catalogWrite: false,
      };
    }
    return {
      settle: "COMPLETE",
      code: payload.code === "WRONG_LANGUAGE" || /SCRIPT|RTL_REQUIRED/.test(payload.code) ? "WRONG_LANGUAGE_RECORDED" : "CHECKED_NOT_APPROVED",
      stage: payload.stage,
      approved: false,
      verified: true,
      translationComplete: false,
      progress: 100,
      catalogWrite: false,
    };
  }

  function drain() {
    const errors = [];
    let rounds = 0;
    while (rounds < 40) {
      rounds += 1;
      const wave = [];
      for (const lane of LANES) {
        if (wave.length >= cap) break;
        const assigned = factory.assign({ specialty: lane.specialty, department: "translation", permissions: ["task.execute"] });
        if (!assigned.ok) continue;
        if (assigned.agent.id !== lane.agentId) {
          factory.release(assigned.agent.id);
          continue;
        }
        const lease = queue.lease({ agentId: lane.agentId });
        if (!lease.ok) {
          factory.release(lane.agentId);
          continue;
        }
        wave.push({ lane, task: lease.task });
      }
      if (!wave.length) break;
      for (const item of wave) {
        try {
          const output = settle(item.task);
          if (output.approved === true || output.translationComplete === true || output.catalogWrite === true) {
            throw new Error("APPROVAL_REFUSED");
          }
          if (output.settle === "PARK") {
            queue.park(item.lane.agentId, item.task.id, output.status || "WAITING_APPROVAL", output.code || "WAITING_APPROVAL");
            factory.recordResult(item.lane.agentId, "completed");
          } else if (output.settle === "FAIL") {
            queue.fail(item.lane.agentId, item.task.id, output.code || "FAILED");
            factory.recordResult(item.lane.agentId, "failed");
          } else {
            queue.complete(item.lane.agentId, item.task.id, output);
            factory.recordResult(item.lane.agentId, "completed");
          }
        } catch (error) {
          errors.push({ agentId: item.lane.agentId, stage: item.lane.stage, code: error.message === "APPROVAL_REFUSED" ? "APPROVAL_REFUSED" : "AGENT_ERROR" });
          queue.fail(item.lane.agentId, item.task.id, error.message === "APPROVAL_REFUSED" ? "APPROVAL_REFUSED" : "AGENT_ERROR");
          factory.recordResult(item.lane.agentId, "failed");
        } finally {
          factory.release(item.lane.agentId);
        }
      }
    }
    return errors;
  }

  function resume() {
    return queue.recover(Date.now() + 120_000, { department: "translation" });
  }

  function snapshot() {
    const tasks = queue.list().filter((task) => task.department === "translation");
    const agents = factory.list().filter((agent) => agent.department === "translation");
    return {
      queued: tasks.filter((task) => task.state === "QUEUED").length,
      leased: tasks.filter((task) => task.state === "LEASED").length,
      failed: tasks.filter((task) => task.state === "FAILED").length,
      waitingApproval: tasks.filter((task) => task.state === "WAITING_APPROVAL").length,
      blocked: tasks.filter((task) => task.state === "BLOCKED").length,
      completedAudits: tasks.filter((task) => task.state === "COMPLETED").length,
      approvedTranslations: tasks.filter((task) => task.output && task.output.approved === true).length,
      hold: reviewQueues.hold.length,
      definedAgents: agents.length,
      meaningBlocked: reviewQueues.hold.length > 0,
      agentsCreated: factory.definedCount() - definedBefore,
      waveCap: cap,
      catalogWrite: false,
    };
  }

  function run(records = []) {
    const ingested = ingest(records);
    const errors = drain();
    const counts = snapshot();
    return {
      ok: counts.catalogWrite === false && counts.approvedTranslations === 0 && counts.agentsCreated === 0,
      code: counts.hold > 0 ? "MEANING_HELD" : (counts.queued || counts.leased ? "TRANSLATION_QUEUED" : "IDLE_QUEUE"),
      translationComplete: false,
      ingested,
      errors,
      counts,
      catalogWrite: false,
    };
  }

  return { ingest, drain, resume, snapshot, run, reviewQueues };
}

module.exports = {
  createTranslationLane,
  censusLocaleTree,
  censusLocaleFile,
  findRunnableRecords,
  classifySlot,
  WAVE_CAP,
};
