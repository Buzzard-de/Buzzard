/**
 * Stage 2 voice choice for Pusat.
 * Antalia stays the only speaking voice until a tested personal model exists.
 * The reference recording is never sent out and never mixed into synthesis.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { speakNatural, TURKISH } = require("./naturalSpeech");

const REFERENCE_REL = "assets/voice-reference/pusat-suleyman-reference.m4a";
const MODEL_REL = "data/models/speech/members/pusat-personal.onnx";
const CARD_REL = "data/models/speech/members/pusat-personal.json";
const PROBE_SENTENCE = "Merhaba Süleyman Bey.\nBen Pusat.\nBuzzard'ın çalışmalarını birlikte sürdürüyoruz.";

const TECHNOLOGY = Object.freeze({
  selected: "local-piper-personal-onnx",
  installed: false,
  paid: false,
  externalTransfer: false,
  accountOpened: false,
  license: "untrained",
  hardware: "CPU, same Piper runner as Antalia",
  realtime: false,
  reason: "Antalia is the local CC-BY-4.0 Turkish Piper voice. A personal Piper ONNX is the compatible slot and is not trained. The two-minute reference cannot train it. Few-shot cloners and paid voices were not started.",
  considered: Object.freeze([
    { id: "piper-personal-onnx", local: true, turkish: true, commercial: "depends on the training license", cost: "none", hardware: "CPU", chosen: true, installed: false },
    { id: "xtts-v2", local: true, turkish: true, commercial: "Coqui Public Model License limits", cost: "none if local", hardware: "GPU preferred", chosen: false, installed: false },
    { id: "paid-neural-clone", local: false, turkish: true, commercial: "vendor", cost: "paid", hardware: "remote", chosen: false, installed: false },
  ]),
});

function rootOf(root) {
  return root || process.cwd();
}

function referenceFile(root) {
  return path.join(rootOf(root), REFERENCE_REL);
}

function modelFile(root) {
  return path.join(rootOf(root), MODEL_REL);
}

function cardFile(root) {
  return path.join(rootOf(root), CARD_REL);
}

function sha256File(file) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(file));
  return hash.digest("hex");
}

function mediaFacts(file) {
  const ran = spawnSync("ffprobe", [
    "-hide_banner", "-show_entries", "format=duration",
    "-show_entries", "stream=sample_rate,channels,codec_name",
    "-of", "json", file,
  ], { encoding: "utf8", timeout: 5000 });
  if (ran.status !== 0) return { durationSeconds: null, sampleRate: null, channels: null, codec: null };
  try {
    const body = JSON.parse(ran.stdout || "{}");
    const stream = (body.streams || [])[0] || {};
    const duration = Number(body.format?.duration);
    return {
      durationSeconds: Number.isFinite(duration) ? duration : null,
      sampleRate: stream.sample_rate ? Number(stream.sample_rate) : null,
      channels: stream.channels ? Number(stream.channels) : null,
      codec: stream.codec_name || null,
    };
  } catch {
    return { durationSeconds: null, sampleRate: null, channels: null, codec: null };
  }
}

function inspectReference({ root } = {}) {
  const file = referenceFile(root);
  if (!fs.existsSync(file)) {
    return {
      present: false,
      code: "REFERENCE_MISSING",
      bytes: 0,
      sha256: null,
      file: REFERENCE_REL,
      audioLogged: false,
      productionData: false,
      customerData: false,
      speakingVoice: false,
      referenceMixedIntoTts: false,
    };
  }
  const stat = fs.statSync(file);
  const media = mediaFacts(file);
  return {
    present: stat.isFile() && stat.size > 0,
    code: stat.size > 0 ? "REFERENCE_PRESENT" : "REFERENCE_MISSING",
    bytes: stat.size,
    sha256: stat.size > 0 ? sha256File(file) : null,
    file: REFERENCE_REL,
    durationSeconds: media.durationSeconds,
    sampleRate: media.sampleRate,
    channels: media.channels,
    codec: media.codec,
    audioLogged: false,
    productionData: false,
    customerData: false,
    speakingVoice: false,
    referenceMixedIntoTts: false,
    owner: "suleyman",
    agentId: "pusat",
    approvedForPusat: true,
  };
}

function modelRecord({ root } = {}) {
  const file = modelFile(root);
  const cardPath = cardFile(root);
  const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
  let card = null;
  if (fs.existsSync(cardPath)) {
    try {
      card = JSON.parse(fs.readFileSync(cardPath, "utf8"));
    } catch {
      card = null;
    }
  }
  const created = size > 1024 * 1024 && card?.modelCreated === true && card?.tested === true && Boolean(card?.license);
  return {
    created,
    active: created,
    tested: created,
    bytes: size,
    file: MODEL_REL,
    license: created ? String(card.license) : null,
    code: created ? "PERSONAL_MODEL_READY" : "PERSONAL_VOICE_MODEL_NOT_CREATED",
  };
}

function selectProvider({ provider = "antalia", agentId = "pusat", root } = {}) {
  const requested = provider === "personal" ? "personal" : "antalia";
  const model = modelRecord({ root });
  const personalAllowed = agentId === "pusat" && model.active === true;
  if (requested === "personal" && personalAllowed) {
    return {
      selected: "personal",
      requestedProvider: "personal",
      fallback: false,
      personalActive: true,
      modelCreated: true,
      reason: null,
      agentId,
    };
  }
  return {
    selected: "antalia",
    requestedProvider: requested,
    fallback: requested === "personal",
    personalActive: false,
    modelCreated: model.created === true,
    reason: requested === "personal" ? model.code : null,
    agentId,
  };
}

function catalog({ root } = {}) {
  const antaliaFile = path.join(rootOf(root), "data", "models", "speech", TURKISH.file);
  const model = modelRecord({ root });
  return {
    defaultProvider: "antalia",
    antalia: {
      id: "antalia",
      active: fs.existsSync(antaliaFile),
      default: true,
      file: TURKISH.file,
      license: TURKISH.license,
      synthetic: true,
      personal: false,
    },
    personal: {
      id: "personal",
      active: model.active === true,
      default: false,
      modelCreated: model.created === true,
      tested: model.tested === true,
      file: model.file,
      fallback: "antalia",
      reference: REFERENCE_REL,
    },
    technology: TECHNOLOGY,
    liveConversation: false,
  };
}

function withChoice(clip, choice) {
  return {
    ...clip,
    provider: choice.selected,
    requestedProvider: choice.requestedProvider,
    personalActive: choice.personalActive === true && clip.ok === true && choice.selected === "personal",
    modelCreated: choice.modelCreated === true,
    realPersonalAudio: choice.selected === "personal" && clip.ok === true,
    fallback: choice.fallback === true,
    referenceMixedIntoTts: false,
    mock: false,
    paid: false,
    externalTransfer: false,
  };
}

function speakForAgent({ text, agentId = "pusat", provider = "antalia", lang = "tr", root } = {}) {
  const choice = selectProvider({ provider, agentId, root });
  if (choice.selected === "personal") {
    const personal = speakNatural({
      text,
      lang,
      agentId,
      turkish: true,
      modelFile: path.basename(MODEL_REL),
    });
    if (personal.ok === true && personal.modelFile === path.basename(MODEL_REL)) return withChoice(personal, choice);
    const fallen = speakNatural({ text, lang, agentId, turkish: true });
    return withChoice(fallen, { ...choice, selected: "antalia", fallback: true, personalActive: false, reason: personal.code || "TTS_FAILED" });
  }
  const spoken = speakNatural({ text, lang, agentId, turkish: true });
  return withChoice(spoken, choice);
}

function probePersonal() {
  const model = modelRecord();
  return {
    modelCreated: model.created === true,
    personalActive: false,
    audio: false,
    wav: null,
    realPersonalAudio: false,
    mock: false,
    code: "PERSONAL_VOICE_MODEL_NOT_CREATED",
    sentence: PROBE_SENTENCE,
    provider: "antalia",
  };
}

module.exports = {
  REFERENCE_REL,
  MODEL_REL,
  PROBE_SENTENCE,
  TECHNOLOGY,
  inspectReference,
  modelRecord,
  selectProvider,
  catalog,
  speakForAgent,
  probePersonal,
};
