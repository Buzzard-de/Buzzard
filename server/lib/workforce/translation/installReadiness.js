"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { INSTALL_PLAN, M2M_TARGETS, OPUS_TARGETS, selectProvider } = require("./providers");

function modulePresent(name) {
  if (!/^[a-z0-9_]+$/.test(name)) return false;
  const child = spawnSync("python3", ["-c", `import ${name}`], {
    encoding: "utf8",
    timeout: 8000,
  });
  return child.status === 0;
}

function markerPresent(envName) {
  const dir = process.env[envName] || "";
  if (!dir) return { envSet: false, marker: false };
  return { envSet: true, marker: fs.existsSync(path.join(dir, "model.bin")) };
}

function installReadiness() {
  const ctranslate2 = modulePresent("ctranslate2");
  const sentencepiece = modulePresent("sentencepiece");
  const opus = markerPresent("BUZZARD_OPUS_MT_DIR");
  const m2mMarker = markerPresent("BUZZARD_M2M100_DIR");
  const ready = ctranslate2 && sentencepiece && opus.marker && m2mMarker.marker;
  return {
    downloadApproved: INSTALL_PLAN.downloadApproved,
    dependenciesApproved: INSTALL_PLAN.dependenciesApproved,
    weightsDownloaded: false,
    packagesInstalled: ctranslate2 && sentencepiece,
    ctranslate2,
    sentencepiece,
    opus,
    opusTargetCount: OPUS_TARGETS.size,
    m2mTargetCount: M2M_TARGETS.size,
    m2mCoversBasque: M2M_TARGETS.has("eu"),
    m2mCoversMaltese: M2M_TARGETS.has("mt"),
    opusCoversSlovene: OPUS_TARGETS.has("sl"),
    maltese: {
      provider: selectProvider("mt").code,
      nllbCode: "mlt_Latn",
      nllbLicense: "CC-BY-NC-4.0",
      nllbCommercialUse: false,
      approvedLocalModel: null,
      note: "No commercial German–Maltese model is in the approved set. NLLB covers mlt_Latn under CC-BY-NC-4.0 and is not approved. Human translation is the local path until a commercial model is approved.",
    },
    m2m: {
      ...m2mMarker,
      id: "m2m100-418M",
      license: "MIT",
      commercialUse: true,
      sizeNote: "418M fp32 is about 2 GB. CPU fallback. The 1.2B checkpoint is not selected.",
      covers: ["lv", "sk", "sl", "gl", "ga"],
      absent: ["eu", "mt"],
      weightsDownloaded: false,
    },
    code: ready ? "READY" : "MODEL_NOT_INSTALLED",
    catalogWrite: false,
    humanReviewed: false,
  };
}

module.exports = { installReadiness };
