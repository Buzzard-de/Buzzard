"use strict";

const fs = require("fs");
const { HUMAN_DECISIONS, isRetiredCategory } = require("./contract");
const { assertTestPath } = require("./catalogWriter");

function createApprovalCenter({ storePath } = {}) {
  const items = [];
  let persistence = { enabled: false, path: null, code: null };
  if (storePath) {
    const gate = assertTestPath(storePath);
    if (!gate.ok) persistence = { enabled: false, path: null, code: gate.code };
    else {
      persistence = { enabled: true, path: gate.path, code: null };
      if (fs.existsSync(gate.path)) {
        const stored = JSON.parse(fs.readFileSync(gate.path, "utf8"));
        if (Array.isArray(stored)) items.push(...stored);
      }
    }
  }

  function persist() {
    if (!persistence.enabled) return { ok: false, code: persistence.code || "PERSISTENCE_OFF" };
    fs.mkdirSync(require("path").dirname(persistence.path), { recursive: true });
    fs.writeFileSync(persistence.path, `${JSON.stringify(items, null, 2)}\n`);
    return { ok: true, path: persistence.path };
  }

  function submit(proposal) {
    const item = {
      id: `apr_${items.length + 1}`,
      categoryId: proposal.categoryId || null,
      locale: proposal.locale || null,
      previousText: proposal.previousText || "",
      nextText: proposal.nextText || "",
      quality: proposal.quality || null,
      agentReviews: proposal.agentReviews || [],
      humanDecision: null,
      history: [],
      protectedExisting: Boolean(proposal.protectedExisting),
      catalogWrite: false,
      sourceText: proposal.sourceText || "",
      alternatives: Array.isArray(proposal.alternatives) ? proposal.alternatives : [],
      categoryName: proposal.categoryName || "",
      origin: proposal.origin || "PROPOSAL",
      at: new Date().toISOString(),
    };
    items.push(item);
    persist();
    return { ok: true, item, autoApproved: false };
  }

  function protect(record) {
    return submit({
      ...record,
      protectedExisting: true,
      previousText: record.previousText || record.mevcutMetin || "",
      nextText: record.nextText || record.mevcutMetin || "",
    });
  }

  function decide(actor, { itemId, decision, note } = {}) {
    if (!actor || actor.kind !== "human") return { ok: false, code: "HUMAN_ACTOR_REQUIRED" };
    if (!HUMAN_DECISIONS.includes(decision)) return { ok: false, code: "UNKNOWN_DECISION" };
    const item = items.find((row) => row.id === itemId);
    if (!item) return { ok: false, code: "UNKNOWN_ITEM" };
    if (item.protectedExisting && decision !== item.humanDecision) {
      return { ok: false, code: "EXISTING_HUMAN_RECORD", catalogWrite: false };
    }
    if (isRetiredCategory(item.categoryId)) return { ok: false, code: "RETIRED_EXCLUDED" };
    if (!actor.id || !String(note || "").trim()) return { ok: false, code: "REASON_REQUIRED" };
    item.history.push({
      decision,
      note: String(note).trim(),
      actor: actor.id,
      recordId: item.id,
      at: new Date().toISOString(),
    });
    item.humanDecision = decision;
    item.catalogWrite = false;
    persist();
    return { ok: true, item, catalogWrite: false };
  }

  function bulkDecide(actor, { itemIds, decision, note } = {}) {
    if (!actor || actor.kind !== "human") return { ok: false, code: "HUMAN_ACTOR_REQUIRED" };
    if (!Array.isArray(itemIds) || !itemIds.length) return { ok: false, code: "ITEMS_REQUIRED" };
    return {
      ok: true,
      results: itemIds.map((itemId) => decide(actor, { itemId, decision, note })),
    };
  }

  function list({ locale, categoryId, status } = {}) {
    return items.filter((item) => {
      if (locale && item.locale !== locale) return false;
      if (categoryId && item.categoryId !== categoryId) return false;
      if (!status) return true;
      if (status === "BEKLIYOR") return item.humanDecision == null && !item.protectedExisting;
      return item.humanDecision === status || item.quality?.status === status;
    });
  }

  function diff(itemId) {
    const item = items.find((row) => row.id === itemId);
    if (!item) return { ok: false, code: "UNKNOWN_ITEM" };
    return {
      ok: true,
      previousText: item.previousText,
      nextText: item.nextText,
      changed: item.previousText !== item.nextText,
      qualityStatus: item.quality?.status || null,
      agentReviews: item.agentReviews,
      humanDecision: item.humanDecision,
      history: item.history,
    };
  }

  function requestCatalogWrite(itemId) {
    const item = items.find((row) => row.id === itemId);
    if (!item) return { ok: false, performed: false, code: "UNKNOWN_ITEM" };
    if (isRetiredCategory(item.categoryId)) return { ok: false, performed: false, code: "RETIRED_EXCLUDED" };
    if (item.protectedExisting) return { ok: false, performed: false, code: "OVERWRITE_FORBIDDEN" };
    if (item.humanDecision !== "ONAYLANDI") return { ok: false, performed: false, code: "HUMAN_APPROVAL_REQUIRED" };
    return {
      ok: false,
      performed: false,
      code: "CATALOG_WRITE_NOT_ARMED",
      catalogWrite: false,
      reason: "Human approval is recorded. The catalog file is not written.",
    };
  }

  return { submit, protect, decide, bulkDecide, diff, list, requestCatalogWrite, items, persistence, persist };
}

module.exports = { createApprovalCenter };
