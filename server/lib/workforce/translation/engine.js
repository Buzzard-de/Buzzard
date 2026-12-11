"use strict";

const PLACEHOLDER_OUTPUT = new Set(["[translated]", "todo", "lorem ipsum", "translation"]);

function notPerformed(provider, code = "TRANSLATION_NOT_PERFORMED") {
  return {
    performed: false,
    ok: false,
    code,
    text: null,
    provider: provider || "none",
    catalogWrite: false,
  };
}

function translate(request, adapter) {
  if (!request || !request.text || !request.targetLocale) {
    return notPerformed(adapter?.id, "TRANSLATION_INPUT_REQUIRED");
  }
  if (!adapter || adapter.kind === "stub" || adapter.performed === false || typeof adapter.translate !== "function") {
    return notPerformed(adapter?.id || "stub");
  }
  let result;
  try {
    result = adapter.translate(request);
  } catch (error) {
    return notPerformed(adapter.id, "TRANSLATION_ADAPTER_FAILED");
  }
  if (!result || result.performed !== true || typeof result.text !== "string" || !result.text.trim()) {
    return notPerformed(adapter.id, result?.code || "TRANSLATION_NOT_PERFORMED");
  }
  if (result.ok === true && result.performed !== true) return notPerformed(adapter.id, result.code);
  if (PLACEHOLDER_OUTPUT.has(result.text.trim().toLowerCase())) {
    return notPerformed(adapter.id, "PLACEHOLDER_OUTPUT");
  }
  return {
    performed: true,
    ok: true,
    code: "TRANSLATION_PROPOSED",
    text: result.text,
    provider: result.provider || adapter.id || "local",
    sourceLocale: request.sourceLocale || "de",
    targetLocale: request.targetLocale,
    catalogWrite: false,
    humanApproved: false,
  };
}

module.exports = { translate };
