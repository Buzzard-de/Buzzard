"use strict";

const fs = require("fs");
const path = require("path");
const { isRetiredCategory } = require("./contract");

const REAL_CATALOG = path.resolve(__dirname, "../../../lib/categories/translations/catalog-locale.json");

function productionWrite() {
  return {
    ok: false,
    performed: false,
    code: "CATALOG_WRITE_NOT_ARMED",
    catalogWrite: false,
    path: REAL_CATALOG,
  };
}

function assertTestPath(filePath) {
  const resolved = path.resolve(filePath);
  if (resolved === REAL_CATALOG || resolved.startsWith(`${path.dirname(REAL_CATALOG)}${path.sep}`)) {
    return { ok: false, code: "CATALOG_WRITE_NOT_ARMED" };
  }
  return { ok: true, path: resolved };
}

function readStore(filePath) {
  if (!fs.existsSync(filePath)) return { slots: {} };
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function slotKey(categoryId, locale) {
  return `${categoryId}::${locale}`;
}

function createCatalogWriter({ filePath, hooks = {} } = {}) {
  const gate = assertTestPath(filePath || "");
  let busy = false;

  function write(request) {
    if (!gate.ok) return { ...productionWrite(), code: gate.code };
    if (busy) return { ok: false, performed: false, code: "WRITE_IN_PROGRESS", catalogWrite: false };
    busy = true;
    try {
      const result = writeBody(gate.path, request, hooks);
      journal(gate.path, {
        code: result.code,
        performed: result.performed === true,
        key: result.key || null,
        categoryId: request.categoryId || null,
      });
      return result;
    } finally {
      busy = false;
    }
  }

  return { write, locked: false, filePath: gate.ok ? gate.path : null };
}

function journal(filePath, entry) {
  fs.appendFileSync(`${filePath}.journal.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
}

function writeBody(filePath, request, hooks) {
  const actor = request.actor;
  const item = request.approval || {};
  if (!actor || actor.kind !== "human" || !actor.id) {
    return { ok: false, performed: false, code: "HUMAN_ACTOR_REQUIRED", catalogWrite: false };
  }
  if (item.humanDecision !== "ONAYLANDI") {
    return { ok: false, performed: false, code: "HUMAN_APPROVAL_REQUIRED", catalogWrite: false };
  }
  if (request.sourceLocale !== "de" || request.targetLocale !== item.locale) {
    return { ok: false, performed: false, code: "LOCALE_MISMATCH", catalogWrite: false };
  }
  if (isRetiredCategory(request.categoryId) || isRetiredCategory(item.categoryId)) {
    return { ok: false, performed: false, code: "RETIRED_EXCLUDED", catalogWrite: false };
  }
  if (request.categoryActive !== true) {
    return { ok: false, performed: false, code: "CATEGORY_INACTIVE", catalogWrite: false };
  }
  const text = String(request.text || "").trim();
  if (!text || text !== String(item.nextText || "").trim()) {
    return { ok: false, performed: false, code: "VALIDATION_FAILED", catalogWrite: false };
  }

  const before = fs.existsSync(filePath) ? fs.readFileSync(filePath) : Buffer.from('{"slots":{}}\n');
  const store = JSON.parse(before.toString("utf8"));
  store.slots = store.slots || {};
  const key = slotKey(request.categoryId, request.targetLocale);
  const existing = store.slots[key];
  if (existing && ["RED", "BEKLEMEDE", "ONAYLANDI"].includes(existing.humanDecision) && existing.text !== text) {
    return { ok: false, performed: false, code: "EXISTING_HUMAN_RECORD", catalogWrite: false };
  }
  if (existing && existing.status === "APPROVED" && existing.text !== text) {
    return { ok: false, performed: false, code: "OVERWRITE_FORBIDDEN", catalogWrite: false };
  }
  if (existing && existing.text === text && existing.approvalId === item.id) {
    return { ok: true, performed: false, duplicate: true, code: "DUPLICATE_WRITE", catalogWrite: false };
  }

  const next = {
    ...store,
    slots: {
      ...store.slots,
      [key]: {
        categoryId: request.categoryId,
        locale: request.targetLocale,
        sourceLocale: "de",
        text,
        status: "APPROVED",
        humanDecision: "ONAYLANDI",
        approvalId: item.id,
        actor: actor.id,
      },
    },
  };
  const serialized = `${JSON.stringify(next, null, 2)}\n`;
  const parsed = JSON.parse(serialized);
  if (parsed.slots[key].text !== text) {
    return { ok: false, performed: false, code: "VALIDATION_FAILED", catalogWrite: false };
  }
  const temporary = `${filePath}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(temporary, serialized);
  const readback = JSON.parse(fs.readFileSync(temporary, "utf8"));
  if (readback.slots[key].text !== text) {
    fs.rmSync(temporary, { force: true });
    return { ok: false, performed: false, code: "VALIDATION_FAILED", catalogWrite: false };
  }
  fs.renameSync(temporary, filePath);
  if (hooks.afterPublish) hooks.afterPublish(filePath);
  const after = fs.readFileSync(filePath, "utf8");
  if (after !== serialized) {
    fs.writeFileSync(filePath, before);
    return { ok: false, performed: false, code: "ROLLED_BACK", catalogWrite: false };
  }
  return { ok: true, performed: true, code: "TEST_CATALOG_WRITTEN", catalogWrite: true, key };
}

module.exports = {
  REAL_CATALOG,
  productionWrite,
  createCatalogWriter,
  assertTestPath,
};
