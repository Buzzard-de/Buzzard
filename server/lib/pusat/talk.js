/**
 * One local push-to-talk turn.
 * Whisper hears the wav, handleRequest answers, Antalia speaks that answer.
 * The personal voice model is not used. The production database is not opened.
 */
const os = require("os");
const path = require("path");
const { isProduction } = require("../runtimeEnv");
const { isSalesEnabled } = require("../salesMode");
const { recognizeNatural } = require("../voice/naturalSpeech");
const { speakForAgent } = require("../voice/personalVoice");

const TALK_DB = path.join(os.tmpdir(), "buzzard-pusat-talk.sqlite");

function coordinationSpeech(state, decision) {
  const sales = isSalesEnabled() ? "açık" : "kapalı";
  const live = state && state.live ? "açık" : "kapalı";
  const queued = Number(state?.queued) || 0;
  const running = Number(state?.running) || 0;
  const completed = Number(state?.completed) || 0;
  const failed = Number(state?.failed) || 0;
  return `Pusat. Satış kilidi ${sales}. Canlı çalışma ${live}. Yerel kuyrukta bekleyen ${queued}, çalışan ${running}, tamamlanan ${completed}, başarısız ${failed}. ${replyText(decision)}`;
}

function replyText(decision) {
  if (typeof decision.answer === "string" && decision.answer.trim()) return decision.answer.trim();
  const lines = (decision.specialists || []).map((row) => row.verifiedSentence).filter(Boolean);
  if (lines.length) return lines.join(" ");
  if (decision.code === "UNCLASSIFIED") return "Bu isteği sınıflandıramadım.";
  if (decision.code === "SALES_LOCKED") return "Satış kilidi kapalı.";
  if (decision.code === "HUMAN_GATE_REQUIRED") return "Bu işlem için insan onayı gerekiyor.";
  if (decision.code === "PERMISSION_DENIED") return "Bu istek için izin yok.";
  return "Pusat bu istek için cevap üretemedi.";
}

function talkTurn({ wav } = {}) {
  if (isProduction()) {
    return { ok: false, code: "TALK_DISABLED", audio: false, paid: false, personalActive: false, realPersonalAudio: false };
  }
  if (!Buffer.isBuffer(wav) || wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF") {
    return { ok: false, code: "AUDIO_REQUIRED", transcript: null, audio: false, paid: false, personalActive: false };
  }
  const heard = recognizeNatural({ wav, lang: "tr", prompt: "Pusat Buzzard merhaba durum" });
  if (!heard.ok || !heard.transcript) {
    return {
      ok: false,
      code: heard.code || "STT_FAILED",
      transcript: heard.transcript || null,
      audio: false,
      paid: false,
      personalActive: false,
      realPersonalAudio: false,
      provider: "antalia",
    };
  }
  const { getOrchestrator } = require("./orchRuntime");
  const orch = getOrchestrator({ dbPath: TALK_DB });
  const decision = orch.handleRequest({
    text: heard.transcript,
    requester: "suleyman_bey",
    voice: false,
    voiceProvider: "antalia",
  });
  const answer = decision.domain === "coordination" ? coordinationSpeech(orch.status(), decision) : replyText(decision);
  const spoken = speakForAgent({
    text: answer,
    agentId: "pusat",
    provider: "antalia",
    lang: "tr",
  });
  return {
    ok: spoken.ok === true,
    code: spoken.ok ? "PUSAT_TALK" : spoken.code || "TTS_FAILED",
    transcript: heard.transcript,
    answer,
    orchestratorOk: decision.ok === true,
    orchestratorCode: decision.code || null,
    domain: decision.domain || null,
    from: decision.from || "pusat",
    to: decision.to || "suleyman_bey",
    audio: spoken.audio === true,
    wav: spoken.wav || null,
    bytes: spoken.bytes || 0,
    voiceModel: spoken.modelFile || null,
    provider: spoken.provider || "antalia",
    personalActive: spoken.personalActive === true,
    modelCreated: spoken.modelCreated === true,
    realPersonalAudio: spoken.realPersonalAudio === true,
    fallback: spoken.fallback === true,
    paid: false,
    externalTransfer: false,
    live: false,
    dbPath: TALK_DB,
  };
}

module.exports = { talkTurn, replyText, TALK_DB };
