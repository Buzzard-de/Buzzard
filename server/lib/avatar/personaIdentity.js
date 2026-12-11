"use strict";

const fs = require("fs");
const path = require("path");

const PERSONAS = Object.freeze({
  amelia: { role: "ambassador", voice: "de_DE-eva_k-x_low.onnx", face: { jaw: 0.42, eye: 0.62, brow: 0.18, head: -0.08 } },
  adrian: { role: "ambassador", voice: "en_US-lessac-medium.onnx", face: { jaw: 0.5, eye: 0.48, brow: 0.28, head: 0.12 } },
  mira: { role: "influencer", voice: "en_US-amy-low.onnx", face: { jaw: 0.36, eye: 0.7, brow: 0.1, head: -0.16 } },
  leon: { role: "influencer", voice: "en_US-ljspeech-medium.onnx", face: { jaw: 0.55, eye: 0.4, brow: 0.34, head: 0.2 } },
});

function personaIdentity(id, root = process.cwd()) {
  const spec = PERSONAS[id];
  if (!spec) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false, digitalHuman: false, catalogWrite: false };
  const ownFile = path.join(root, "data/models/avatars", `${id}.glb`);
  const present = fs.existsSync(ownFile);
  return {
    ok: true,
    code: present ? "PERSONA_ASSET_PARTIAL" : "BLOCKED_ASSET",
    id,
    role: spec.role,
    voiceFile: spec.voice,
    face: { ...spec.face },
    assetStatus: present ? "PARTIAL" : "BLOCKED_ASSET",
    modelFile: present ? ownFile : null,
    usesPusatModel: false,
    photoreal: false,
    digitalHuman: false,
    scannedBody: false,
    catalogWrite: false,
  };
}

function rejectForeignModel(id, modelFile) {
  const base = path.basename(String(modelFile || ""));
  if (base === "pusat.glb" || base === "pusat.gltf") {
    return { ok: false, code: "PUSAT_MODEL_NOT_PERSONA", id, usesPusatModel: false, photoreal: false, digitalHuman: false };
  }
  return { ok: true, code: "MODEL_SLOT_EMPTY", id };
}

function expressionFrame(id, pose = "idle") {
  const identity = personaIdentity(id);
  if (!identity.ok) return identity;
  const speaking = pose === "speaking";
  return {
    ok: true,
    code: "EXPRESSION_PREVIEW",
    id,
    pose,
    eyes: speaking ? identity.face.eye : identity.face.eye * 0.8,
    brows: identity.face.brow,
    mouth: speaking ? identity.face.jaw : 0,
    headYaw: identity.face.head,
    photoreal: false,
    digitalHuman: false,
    assetStatus: identity.assetStatus,
  };
}

function localTranscript(root = process.cwd()) {
  const file = path.join(root, "data/models/speech/stt.bin");
  if (!fs.existsSync(file)) {
    return { ok: false, code: "MODEL_NOT_INSTALLED", downloaded: false, paid: false, text: null };
  }
  return { ok: false, code: "STT_FILE_PRESENT_NOT_LIVE", downloaded: false, paid: false, live: false, text: null };
}

function localSpeech(id, root = process.cwd()) {
  const identity = personaIdentity(id, root);
  if (!identity.ok) return identity;
  const file = path.join(root, "data/models/speech", identity.voiceFile);
  if (!fs.existsSync(file)) {
    return { ok: false, code: "MODEL_NOT_INSTALLED", id, downloaded: false, paid: false, text: null, audio: null };
  }
  return { ok: false, code: "SPEECH_FILE_PRESENT_NOT_LIVE", id, downloaded: false, paid: false, live: false };
}

module.exports = { PERSONAS, personaIdentity, rejectForeignModel, expressionFrame, localSpeech, localTranscript };
