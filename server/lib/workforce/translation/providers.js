"use strict";

/**
 * Provider selection for the local translation adapter.
 * Weights are not downloaded here. A missing directory is MODEL_NOT_INSTALLED.
 * Maltese has no qualified German-source model in the approved set.
 */

const LICENSES = Object.freeze({
  "opus-mt": Object.freeze({
    id: "opus-mt",
    family: "OPUS-MT",
    license: "CC-BY-4.0",
    cardLicenseNote: "Some Hugging Face cards also say Apache-2.0. Attribution is kept either way.",
    commercialUse: true,
    attributionRequired: true,
    attribution: "Helsinki-NLP OPUS-MT / Tatoeba-MT. License CC-BY 4.0. Attribute the University of Helsinki Language Technology Research Group.",
    weightsInstalled: false,
    downloadApproved: false,
  }),
  "m2m100-418M": Object.freeze({
    id: "m2m100-418M",
    family: "M2M-100",
    license: "MIT",
    commercialUse: true,
    attributionRequired: false,
    attribution: "facebook/m2m100_418M. MIT license. Fan et al., 2020.",
    weightsInstalled: false,
    downloadApproved: false,
  }),
});

/** German-source OPUS directions with a published Tatoeba model. Slovene 8.9 BLEU is excluded. */
const OPUS_TARGETS = new Set([
  "en", "tr", "ar", "fr", "nl", "bg", "hr", "el", "cs", "da", "et", "fi", "hu",
  "it", "lt", "pl", "pt", "ro", "es", "ca", "eu", "sv", "lb",
]);

/** M2M-100 418M list. Basque and Maltese are absent from the model card. */
const M2M_TARGETS = new Set([
  "en", "tr", "ar", "fr", "nl", "bg", "hr", "el", "cs", "da", "et", "fi", "hu",
  "it", "lv", "lt", "lb", "pl", "pt", "ro", "sk", "sl", "es", "ca", "gl", "sv", "ga",
]);

const INSTALL_PLAN = Object.freeze({
  downloadApproved: false,
  dependenciesApproved: false,
  packagesNotInstalled: Object.freeze(["ctranslate2", "sentencepiece"]),
  providers: Object.freeze([
    Object.freeze({
      id: "opus-mt",
      role: "primary",
      expectedDirectoryEnv: "BUZZARD_OPUS_MT_DIR",
      markerFile: "model.bin",
    }),
    Object.freeze({
      id: "m2m100-418M",
      role: "fallback",
      expectedDirectoryEnv: "BUZZARD_M2M100_DIR",
      markerFile: "model.bin",
    }),
  ]),
});

function selectProvider(targetLocale) {
  const locale = String(targetLocale || "");
  if (!locale || locale === "de") return { provider: null, role: null, code: "SOURCE_LOCALE" };
  if (OPUS_TARGETS.has(locale)) return { provider: "opus-mt", role: "primary", code: "PROVIDER_SELECTED" };
  if (M2M_TARGETS.has(locale)) return { provider: "m2m100-418M", role: "fallback", code: "PROVIDER_SELECTED" };
  return { provider: null, role: null, code: "NO_QUALIFIED_PROVIDER" };
}

function tokenPlan(provider, sourceLocale, targetLocale, text) {
  const source = sourceLocale || "de";
  const target = String(targetLocale || "");
  const body = String(text || "");
  if (provider === "opus-mt") {
    return {
      provider,
      sourceLocale: source,
      targetLocale: target,
      text: body,
      sourcePrefix: `>>${target}<<`,
      prefixedText: `>>${target}<< ${body}`,
      targetPrefix: null,
      forcedBos: null,
    };
  }
  if (provider === "m2m100-418M") {
    return {
      provider,
      sourceLocale: source,
      targetLocale: target,
      text: body,
      sourcePrefix: `__${source}__`,
      prefixedText: body,
      targetPrefix: `__${target}__`,
      forcedBos: `__${target}__`,
    };
  }
  return null;
}

module.exports = {
  LICENSES,
  OPUS_TARGETS,
  M2M_TARGETS,
  INSTALL_PLAN,
  selectProvider,
  tokenPlan,
};
