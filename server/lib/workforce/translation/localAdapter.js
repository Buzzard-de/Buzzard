"use strict";

const { spawnSync } = require("child_process");
const path = require("path");
const { BASE_LOCALES } = require("../contract");
const { NLLB_CODES } = require("./modelCatalog");
const { INSTALL_PLAN, LICENSES, selectProvider, tokenPlan } = require("./providers");

const PYTHON = path.join(__dirname, "local_mt.py");

function defaultRunner(request) {
  const child = spawnSync("python3", [PYTHON], {
    input: JSON.stringify(request),
    encoding: "utf8",
    timeout: request.timeoutMs || 15_000,
  });
  if (child.error || child.status === null) {
    return { performed: false, code: "TRANSLATION_ADAPTER_FAILED", text: null };
  }
  if (!child.stdout || !child.stdout.trim()) {
    return { performed: false, code: "EMPTY_MODEL_RESPONSE", text: null };
  }
  try {
    return JSON.parse(child.stdout);
  } catch (error) {
    return { performed: false, code: "TRANSLATION_ADAPTER_FAILED", text: null };
  }
}

function createLocalModelAdapter(options = {}) {
  const modelDirs = {
    "opus-mt": options.modelDirs?.["opus-mt"] || process.env.BUZZARD_OPUS_MT_DIR || "",
    "m2m100-418M": options.modelDirs?.["m2m100-418M"] || process.env.BUZZARD_M2M100_DIR || "",
  };
  const runner = options.runner || defaultRunner;
  const id = options.id || "local-mt";

  function translate(request) {
    if (!request?.text || !request?.targetLocale) {
      return { performed: false, code: "TRANSLATION_INPUT_REQUIRED", text: null, provider: id };
    }
    const sourceLocale = request.sourceLocale || "de";
    const selection = selectProvider(request.targetLocale);
    if (!selection.provider) {
      return { performed: false, code: selection.code, text: null, provider: id };
    }
    const modelDir = modelDirs[selection.provider] || "";
    if (!modelDir) {
      return { performed: false, code: "MODEL_NOT_INSTALLED", text: null, provider: selection.provider };
    }
    const plan = tokenPlan(selection.provider, sourceLocale, request.targetLocale, request.text);
    const result = runner({
      ...plan,
      text: request.text,
      sourceLocale,
      targetLocale: request.targetLocale,
      modelDir,
      timeoutMs: options.timeoutMs,
    });
    if (!result || result.performed !== true || typeof result.text !== "string" || !result.text.trim()) {
      return {
        performed: false,
        code: result?.code || "TRANSLATION_NOT_PERFORMED",
        text: null,
        provider: selection.provider,
      };
    }
    return {
      performed: true,
      text: result.text,
      provider: result.provider || selection.provider,
      license: LICENSES[selection.provider].license,
      attribution: LICENSES[selection.provider].attribution,
    };
  }

  function access() {
    return BASE_LOCALES.filter((locale) => locale !== "de").map((locale) => {
      const selection = selectProvider(locale);
      const modelDir = selection.provider ? modelDirs[selection.provider] : "";
      return {
        locale,
        provider: selection.provider,
        role: selection.role,
        license: selection.provider ? LICENSES[selection.provider].license : null,
        attribution: selection.provider ? LICENSES[selection.provider].attribution : null,
        nllbCode: NLLB_CODES[locale] || null,
        documented: Boolean(NLLB_CODES[locale]),
        runtimeAvailable: false,
        code: !selection.provider ? "NO_QUALIFIED_PROVIDER" : modelDir ? "MODEL_NOT_VERIFIED" : "MODEL_NOT_INSTALLED",
      };
    });
  }

  return {
    id,
    kind: "local",
    modelDirs,
    licenses: LICENSES,
    installPlan: INSTALL_PLAN,
    weightsLoaded: false,
    translate,
    access,
  };
}

module.exports = { createLocalModelAdapter, defaultRunner };
