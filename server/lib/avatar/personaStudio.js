"use strict";

const { PERSONAS, inspectHost, classify, boardVerdict } = require("./hostProbe");
const { presentSpeaker } = require("../voice/meshAvatar");
const { personaIdentity, expressionFrame, rejectForeignModel } = require("./personaIdentity");
const { prepareCharacter, poseFrame } = require("./faceRig");
const { alignToAudio } = require("../buzzardNative/motion/visemeSchedule");

function roleOf(id) {
  return PERSONAS.find((persona) => persona.id === id)?.role || null;
}

function runStudio(input = {}) {
  const host = input.host || inspectHost();
  const levels = classify(host);
  const board = boardVerdict(host);
  const locked = { internet: false, paid: false, catalogWrite: false, live: false, photoreal: false, digitalHuman: false };
  if (input.live === true || input.camera === true || input.microphone === true || input.encode === true) {
    return { ok: false, code: "LIVE_DEVICE_ABSENT", levels, board, ...locked };
  }
  if (input.modelFile) {
    const foreign = rejectForeignModel(input.speaker || "amelia", input.modelFile);
    if (!foreign.ok) return { ...foreign, levels, board, ...locked };
  }
  const ids = Array.isArray(input.personas) && input.personas.length ? input.personas : PERSONAS.map((persona) => persona.id);
  if (ids.length > host.cpus) return { ok: false, code: "AVATAR_CAP", levels, board, cpus: host.cpus, ...locked };
  const unknown = ids.filter((id) => !roleOf(id));
  if (unknown.length) return { ok: false, code: "UNKNOWN_PERSONA", unknown, ...locked };
  const speaker = input.speaker || ids[0];
  if (!ids.includes(speaker)) return { ok: false, code: "SPEAKER_NOT_IN_CAST", ...locked };
  const mouth = input.wav ? alignToAudio(input.phonemes || ["a", "_"], input.wav) : { ok: false, lipSync: false, code: "AUDIO_REQUIRED" };
  const cast = ids.map((id) => {
    const speaking = id === speaker && mouth.lipSync === true;
    const identity = personaIdentity(id);
    const expression = expressionFrame(id, speaking ? "speaking" : "idle");
    const face = presentSpeaker({ agentId: id, wav: speaking ? input.wav : null, state: speaking ? "speaking" : "idle" });
    return {
      id,
      role: identity.role,
      state: speaking ? "speaking" : "idle",
      lipSync: speaking && face.lipSync === true,
      headYaw: expression.headYaw,
      eyes: expression.eyes,
      mouth: expression.mouth,
      assetStatus: identity.assetStatus,
      usesPusatModel: false,
      previewMesh: identity.assetStatus !== "PARTIAL",
      photoreal: false,
      digitalHuman: false,
    };
  });
  return {
    ok: cast.length === ids.length && cast.filter((persona) => persona.lipSync).length <= 1,
    code: "AVATAR_PREVIEW",
    cast,
    mouth: { ok: mouth.ok === true, lipSync: mouth.lipSync === true, code: mouth.code || null },
    levels,
    board,
    modules: {
      audio: mouth.lipSync ? "LOCAL_WAV" : "NO_CAPTURE_DEVICE",
      webrtc: "NOT_STARTED",
      picture: "CPU_PREVIEW",
      lipSync: mouth.lipSync ? "VISEME_TO_PREVIEW" : "IDLE",
      control: "ONE_SPEAKER",
    },
    ...locked,
  };
}

function stageCharacter(id, modelFile, root = process.cwd()) {
  const slot = prepareCharacter(id, modelFile, root);
  return {
    ...slot,
    poses: id === "pusat" && slot.ok ? { idle: poseFrame("idle"), listening: poseFrame("listening"), thinking: poseFrame("thinking") } : null,
    copied: false,
    paid: false,
    catalogWrite: false,
  };
}

module.exports = { runStudio, stageCharacter, PERSONAS };
