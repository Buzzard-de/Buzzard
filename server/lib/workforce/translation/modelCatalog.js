"use strict";

const os = require("os");
const { BASE_LOCALES } = require("../contract");
const { LICENSES, selectProvider } = require("./providers");

/**
 * Documented coverage from the NLLB-200 model card (CC-BY-NC 4.0).
 * This is not a measured quality score.
 */
const NLLB_CODES = Object.freeze({
  de: "deu_Latn",
  en: "eng_Latn",
  tr: "tur_Latn",
  ar: "arb_Arab",
  fr: "fra_Latn",
  nl: "nld_Latn",
  bg: "bul_Cyrl",
  hr: "hrv_Latn",
  el: "ell_Grek",
  cs: "ces_Latn",
  da: "dan_Latn",
  et: "est_Latn",
  fi: "fin_Latn",
  hu: "hun_Latn",
  it: "ita_Latn",
  lv: "lvs_Latn",
  lt: "lit_Latn",
  lb: "ltz_Latn",
  mt: "mlt_Latn",
  pl: "pol_Latn",
  pt: "por_Latn",
  ro: "ron_Latn",
  sk: "slk_Latn",
  sl: "slv_Latn",
  es: "spa_Latn",
  ca: "cat_Latn",
  eu: "eus_Latn",
  gl: "glg_Latn",
  sv: "swe_Latn",
  ga: "gle_Latn",
});

const COMPARISON = Object.freeze([
  {
    id: "nllb-200-distilled-600M",
    family: "NLLB-200",
    license: "CC-BY-NC-4.0",
    commercialUse: false,
    languagesClaimed: 200,
    coversBuzzardLocales: true,
    hardwareNote: "600M distilled checkpoint is the smallest NLLB variant. No GPU is required to attempt CPU inference. Not downloaded here.",
    qualityNote: "Publisher reports FLORES metrics. This host did not run the model, so no Buzzard accuracy figure exists.",
    blockedReason: "Non-commercial license. Not approved for the Buzzard catalog.",
  },
  {
    id: "madlad400-3b-mt",
    family: "MADLAD-400",
    license: "Apache-2.0",
    commercialUse: true,
    languagesClaimed: 400,
    coversBuzzardLocales: true,
    hardwareNote: "Model card lists an 11.8 GB checkpoint and a 1.65 GB quantized file. The 11.8 GB file does not fit the free RAM measured on this host. The quantized file was not downloaded or timed.",
    qualityNote: "The model card says the checkpoint was not assessed for production use. No local quality measurement was made.",
    blockedReason: "Download was not approved. Inference was not run. The 3B checkpoint needs more free RAM than this host has.",
  },
  {
    id: "opus-mt",
    family: "OPUS-MT",
    license: LICENSES["opus-mt"].license,
    commercialUse: true,
    attribution: LICENSES["opus-mt"].attribution,
    languagesClaimed: null,
    coversBuzzardLocales: false,
    hardwareNote: "One Marian pair is a few hundred megabytes and is the CPU path for this host. Weights were not downloaded or timed.",
    qualityNote: "Tatoeba scores exist for the selected German-source pairs. They are not Buzzard category-label scores. Slovene is excluded because the published score is 8.9.",
    blockedReason: "Download was not approved.",
  },
  {
    id: "m2m100-418M",
    family: "M2M-100",
    license: LICENSES["m2m100-418M"].license,
    commercialUse: true,
    attribution: LICENSES["m2m100-418M"].attribution,
    languagesClaimed: 100,
    coversBuzzardLocales: false,
    hardwareNote: "418M fp32 is about 2 GB. It can be the fallback on this host. The 1.2B checkpoint is not selected. Weights were not downloaded or timed.",
    qualityNote: "The model card lists 100 languages. Maltese and Basque are not in that list. No local quality measurement was made.",
    blockedReason: "Download was not approved.",
  },
]);

function hostSnapshot() {
  const cpu = os.cpus()[0] || {};
  return {
    cpuCount: os.cpus().length,
    cpuModel: cpu.model || "unknown",
    totalMemBytes: os.totalmem(),
    freeMemBytes: os.freemem(),
    gpu: false,
    measuredAt: new Date().toISOString(),
    translationSpeed: null,
    translationAccuracy: null,
  };
}

function localeCoverage() {
  return BASE_LOCALES.map((locale) => {
    const selection = locale === "de" ? { provider: null, role: null } : selectProvider(locale);
    return {
      locale,
      source: locale === "de",
      nllbCode: NLLB_CODES[locale] || null,
      documentedInNllb: Boolean(NLLB_CODES[locale]),
      nllbCommercialUse: false,
      qualifiedProvider: selection.provider,
      providerRole: selection.role,
      opusQualified: selection.provider === "opus-mt",
      m2mQualified: selection.provider === "m2m100-418M",
      runtimeAvailable: false,
      translationMeasured: false,
    };
  });
}

module.exports = {
  NLLB_CODES,
  COMPARISON,
  hostSnapshot,
  localeCoverage,
};
