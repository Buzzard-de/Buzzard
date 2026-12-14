"use strict";

const fs = require("fs");
const path = require("path");
const { PERSONAS, localSpeech, localTranscript, rejectForeignModel } = require("./personaIdentity");

const CAST = Object.freeze(["amelia", "adrian", "mira", "leon"]);
const SLOTS = Object.freeze(["face", "skin", "eyes", "teeth", "hair", "cloth", "body", "hands", "locomotion"]);
const EMOTIONS = Object.freeze(["smile", "surprise", "think", "listen"]);
const MOVES = Object.freeze(["stand", "walk", "sit"]);
const PARITY = Object.freeze([
  "realtime-face",
  "lip-sync",
  "emotion",
  "turn-taking",
  "multilingual-speech",
  "hair-cloth-motion",
  "body-hands",
]);

function assetLine(id, root = process.cwd()) {
  if (!PERSONAS[id]) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false, digitalHuman: false, usesPusatModel: false };
  const missing = SLOTS.filter((slot) => !fs.existsSync(path.join(root, "data/models/avatars", id, `${slot}.glb`)));
  return {
    ok: missing.length === 0,
    code: missing.length ? "BLOCKED_ASSET" : "ASSET_LOCAL",
    id,
    missing,
    modelRoot: path.join("data/models/avatars", id),
    usesPusatModel: false,
    photoreal: false,
    digitalHuman: false,
    scannedBody: false,
    catalogWrite: false,
    paid: false,
    downloaded: false,
  };
}

function emotionFrame(id, emotion = "listen") {
  const identity = PERSONAS[id];
  if (!identity) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false, digitalHuman: false };
  if (!EMOTIONS.includes(emotion)) return { ok: false, code: "UNKNOWN_EMOTION", photoreal: false, digitalHuman: false };
  const index = EMOTIONS.indexOf(emotion);
  const face = identity.face;
  return {
    ok: true,
    code: "EMOTION_PREVIEW",
    id,
    emotion,
    blink: Number((0.15 + index * 0.05).toFixed(2)),
    gaze: face.eye,
    brow: Number((face.brow + index * 0.04).toFixed(2)),
    jaw: emotion === "smile" || emotion === "surprise" ? face.jaw : face.jaw * 0.2,
    tongue: emotion === "surprise" ? 0.2 : 0,
    mouth: emotion === "smile" ? face.jaw : 0,
    photoreal: false,
    digitalHuman: false,
    assetStatus: "BLOCKED_ASSET",
  };
}

function motionPreview(id, move = "stand", root = process.cwd()) {
  if (!PERSONAS[id]) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false };
  if (!MOVES.includes(move)) return { ok: false, code: "UNKNOWN_MOVE", photoreal: false };
  const clip = path.join(root, "data/models/avatars", id, `${move}.glb`);
  return {
    ok: false,
    code: fs.existsSync(clip) ? "MOTION_FILE_PRESENT_NOT_LIVE" : "MOTION_CLIP_ABSENT",
    id,
    move,
    photoreal: false,
    digitalHuman: false,
    downloaded: false,
  };
}

function dialogueRound(turns = []) {
  if (!Array.isArray(turns) || !turns.length) return { ok: false, code: "DIALOGUE_REQUIRED", photoreal: false, digitalHuman: false, paid: false };
  const used = new Set();
  const frames = [];
  for (const turn of turns) {
    if (!PERSONAS[turn.speaker]) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false, digitalHuman: false };
    const index = Number.isInteger(turn.index) ? turn.index : frames.length;
    if (used.has(index)) return { ok: false, code: "OVERLAP_FORBIDDEN", photoreal: false, digitalHuman: false };
    used.add(index);
    const locale = String(turn.locale || "");
    if (locale === "ar" && !/[\u0600-\u06FF]/.test(String(turn.text || ""))) {
      return { ok: false, code: "ARABIC_SCRIPT_REQUIRED", photoreal: false, digitalHuman: false };
    }
    const emotion = emotionFrame(turn.speaker, turn.emotion || "listen");
    if (!emotion.ok) return emotion;
    frames.push({
      index,
      speaker: turn.speaker,
      state: "speaking",
      listeners: CAST.filter((name) => name !== turn.speaker).map((name) => ({ id: name, state: "listening" })),
      locale,
      speech: localSpeech(turn.speaker).code,
      emotion: emotion.emotion,
      photoreal: false,
    });
  }
  return { ok: true, code: "DIALOGUE_PREVIEW", frames, photoreal: false, digitalHuman: false, paid: false, live: false, catalogWrite: false };
}

function mediaPlan(host = {}) {
  const camera = host.camera === true;
  const microphone = host.microphone === true;
  const encoder = host.hardwareEncoder === true;
  const ready = camera && microphone && encoder;
  return {
    ok: false,
    code: ready ? "DEVICES_PRESENT_SESSION_NOT_OPENED" : "LIVE_DEVICE_ABSENT",
    webrtc: "NOT_STARTED",
    sessionOpened: false,
    camera,
    microphone,
    encoder,
    internet: false,
    turn: false,
    paid: false,
    catalogWrite: false,
  };
}

function localCapabilities(root = process.cwd()) {
  const piper = fs.existsSync(path.join(root, "tools/piper/piper/piper"));
  const whisper = fs.existsSync(path.join(root, "tools/whisper/whisper-bin-ubuntu-x64/whisper-cli"));
  const transcript = localTranscript(root);
  return {
    ok: true,
    code: "LOCAL_STACK_REVIEW",
    paid: false,
    downloaded: false,
    reference: { name: "Tavus Griffin", used: false, paidApi: false },
    tts: { engine: "piper", runnerPresent: piper, live: false, paid: false },
    stt: { engine: "whisper.cpp", runnerPresent: whisper, code: transcript.code, downloaded: false, live: false, paid: false },
    webrtc: { engine: "werift-loopback", session: "NOT_STARTED", turn: false, paid: false },
    parity: PARITY.map((capability) => ({ capability, status: "LOCAL_TARGET", achieved: false, photoreal: false })),
    pusatRejected: rejectForeignModel("amelia", "pusat.glb").code,
  };
}

module.exports = {
  CAST,
  SLOTS,
  assetLine,
  emotionFrame,
  motionPreview,
  dialogueRound,
  mediaPlan,
  localCapabilities,
};
