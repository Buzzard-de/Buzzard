"use strict";

const { spawnSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { presentSpeaker } = require("../voice/meshAvatar");
const { alignToAudio } = require("../buzzardNative/motion/visemeSchedule");
const { applySpeech, poseFrame, prepareCharacter } = require("./faceRig");
const { review } = require("../workforce/autonomy/qa");
const { esatReview } = require("../workforce/departments/securityReview");
const { inspectHost } = require("./hostProbe");
const { personaIdentity } = require("./personaIdentity");
const { referenceReport } = require("./referenceArchitectures");

const DISCLOSURE = "Ich bin eine kuenstliche Intelligenz.";
const COUNCIL = Object.freeze({
  amelia: { hair: "long-side-part", body: "slender", personality: "calm-brand", speechStyle: "formal-de", memory: "memory/amelia/" },
  adrian: { hair: "short-crop", body: "broad", personality: "direct-brand", speechStyle: "brief-en", memory: "memory/adrian/" },
  mira: { hair: "bob", body: "petite", personality: "bright-influencer", speechStyle: "conversational-en", memory: "memory/mira/" },
  leon: { hair: "textured-short", body: "tall", personality: "dry-influencer", speechStyle: "measured-en", memory: "memory/leon/" },
});

function pusatFile(root) {
  return path.join(root, "data/models/avatars/pusat.glb");
}

function vowels(text) {
  const found = String(text || "").toLowerCase().replace(/[^aeiou]/g, "").slice(0, 16).split("");
  return found.length ? found : ["a"];
}

function previewSvg(face) {
  const open = face.open || [0, 0, 0];
  const jaw = Number(face.peakJaw || 0).toFixed(3);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="360" viewBox="0 0 320 360">`,
    `<rect width="320" height="360" fill="#111"/>`,
    `<text x="16" y="28" fill="#d6b25e" font-size="16">Pusat preview</text>`,
    `<text x="16" y="52" fill="#ddd" font-size="12">photoreal=false digitalHuman=false</text>`,
    `<text x="16" y="72" fill="#ddd" font-size="12">ai=true jaw=${jaw}</text>`,
    `<circle cx="160" cy="150" r="70" fill="none" stroke="#d6b25e"/>`,
    `<circle cx="130" cy="140" r="6" fill="#eee"/>`,
    `<circle cx="190" cy="140" r="6" fill="#eee"/>`,
    `<path d="M130 ${210 + open[1] * 40} Q160 ${230 + Number(jaw) * 30} 190 ${210 + open[1] * 40}" fill="none" stroke="#eee" stroke-width="3"/>`,
    `</svg>`,
  ].join("");
}

function synthesize(text) {
  const line = String(text || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 240);
  if (!line.trim()) return { ok: false, code: "TEXT_REQUIRED", paid: false, downloaded: false };
  const out = path.join(os.tmpdir(), `buzzard-dh-${crypto.randomBytes(4).toString("hex")}.wav`);
  const ran = spawnSync("espeak-ng", ["-v", "de", "-w", out, line], { timeout: 8000, encoding: "utf8" });
  if (ran.error || ran.status !== 0 || !fs.existsSync(out)) {
    return { ok: false, code: "TTS_RUNTIME_ABSENT", paid: false, downloaded: false, personalVoice: false };
  }
  const wav = fs.readFileSync(out);
  fs.unlinkSync(out);
  return {
    ok: wav.slice(0, 4).toString("ascii") === "RIFF",
    code: "LOCAL_TTS",
    engine: "espeak-ng",
    license: "GPL-3.0",
    personalVoice: false,
    impersonation: false,
    synthetic: true,
    wav,
    paid: false,
    downloaded: false,
  };
}

function transcribe(wav, root) {
  const bin = path.join(root, "tools/whisper/whisper-bin-ubuntu-x64/whisper-cli");
  const model = path.join(root, "data/models/speech/ggml-small.bin");
  if (!fs.existsSync(bin) || !fs.existsSync(model)) {
    return { ok: false, code: "MODEL_NOT_INSTALLED", transcript: null, understood: false, downloaded: false, paid: false };
  }
  const file = path.join(os.tmpdir(), `buzzard-stt-${crypto.randomBytes(4).toString("hex")}.wav`);
  fs.writeFileSync(file, wav);
  const ran = spawnSync(bin, ["-m", model, "-f", file, "-l", "de", "-t", "2", "-nt", "-np"], { timeout: 20000, encoding: "utf8" });
  fs.unlinkSync(file);
  const transcript = String(ran.stdout || "").split("\n").map((line) => line.trim()).filter(Boolean).pop() || "";
  if (ran.error || ran.status !== 0 || !transcript) {
    return { ok: false, code: "STT_FAILED", transcript: null, understood: false, paid: false, downloaded: false };
  }
  return {
    ok: true,
    code: "LOCAL_STT",
    engine: "whisper.cpp",
    model: "ggml-small.bin",
    license: "weights already on disk; not downloaded this turn",
    transcript,
    understood: true,
    source: "file",
    paid: false,
    downloaded: false,
  };
}

function hear(input = {}, host = inspectHost()) {
  if (input.microphone === true || input.camera === true) {
    if (host.microphonePresent !== true || host.cameraPresent !== true) {
      return { ok: false, code: "LIVE_DEVICE_ABSENT", transcript: null, understood: false, paid: false, live: false };
    }
    return { ok: false, code: "DEVICES_PRESENT_SESSION_NOT_OPENED", transcript: null, understood: false, paid: false, live: false };
  }
  if (Buffer.isBuffer(input.wav)) return transcribe(input.wav, input.root || process.cwd());
  if (String(input.text || "").trim()) {
    return { ok: true, code: "TEXT_TURN", transcript: String(input.text).slice(0, 240), understood: true, source: "text", paid: false };
  }
  return { ok: false, code: "INPUT_REQUIRED", transcript: null, understood: false, paid: false };
}

function remember(memory, actor, text) {
  if (!memory || !actor) return { ok: false, code: "MEMORY_NOT_ATTACHED", catalogWrite: false };
  const written = memory.write(actor, {
    scope: "avatar.session",
    key: "pusat:last-turn",
    value: String(text || "").slice(0, 240),
    retention: "TEMPORARY",
    department: actor.department || "customer",
    source: "digital-human",
    confidence: 0.4,
  });
  return { ...written, catalogWrite: false, klass: written.entry?.klass || null };
}

function audioInputPlan(host = inspectHost()) {
  return {
    ok: false,
    code: host.microphonePresent === true ? "CAPTURE_NOT_OPENED" : "LIVE_DEVICE_ABSENT",
    steps: ["open-microphone", "pcm-to-wav", "local-stt", "local-tts", "morph-timeline"],
    stream: null,
    transcript: null,
    understood: false,
    microphonePresent: host.microphonePresent === true,
    paid: false,
    live: false,
  };
}

function webrtcGaps(host = inspectHost()) {
  return {
    ok: false,
    code: host.microphonePresent === true && host.cameraPresent === true ? "DEVICES_PRESENT_SESSION_NOT_OPENED" : "LIVE_DEVICE_ABSENT",
    webrtc: "NOT_STARTED",
    sessionOpened: false,
    missing: ["microphone-track", "camera-track", "morph-frame-video-track", "signaling-session"],
    present: ["local-tts", "local-stt", "pusat-morph-rig"],
    internet: false,
    turn: false,
    paid: false,
  };
}

function speakPusat(text, root = process.cwd()) {
  const line = `${DISCLOSURE} ${String(text || "").trim()}`.trim();
  const audio = synthesize(line);
  if (!audio.ok) return { ...audio, photoreal: false, digitalHuman: false, aiDisclosure: true };
  const gltf = pusatFile(root);
  const rigged = applySpeech(gltf, line, audio.wav);
  const face = presentSpeaker({ agentId: "pusat", wav: audio.wav, state: "speaking", gltfPath: gltf });
  const aligned = alignToAudio(vowels(line), audio.wav);
  const listening = presentSpeaker({ agentId: "pusat", state: "listening", gltfPath: gltf });
  const poses = {
    idle: poseFrame("idle"),
    listening: poseFrame("listening"),
    thinking: poseFrame("thinking"),
    speaking: rigged.frames?.find((frame) => frame.state === "speaking") || null,
  };
  return {
    ok: rigged.ok === true && face.gltf === "pusat.glb" && face.photoreal === false && aligned.lipSync === true && listening.state === "listening" && rigged.last?.state === "listening",
    code: "PUSAT_LOCAL_PREVIEW",
    engine: audio.engine,
    license: audio.license,
    personalVoice: false,
    impersonation: false,
    synthetic: true,
    aiDisclosure: line.startsWith(DISCLOSURE),
    photoreal: false,
    digitalHuman: false,
    realCharacter: false,
    gltf: face.gltf,
    assetStatus: face.assetStatus,
    lipSync: rigged.ok === true && aligned.lipSync === true,
    jaw: rigged.frames?.reduce((best, frame) => Math.max(best, frame.jaw), 0) || 0,
    blink: rigged.last?.blink > 0,
    nextState: rigged.last?.state || listening.state,
    morphs: rigged.rig?.morphs || [],
    frameCount: rigged.frameCount || 0,
    uniqueJaw: rigged.uniqueJaw || 0,
    displacement: rigged.displacement || 0,
    appliedMeshes: (rigged.applied || []).filter((item) => item.ok).map((item) => item.mesh),
    poses,
    fileWritten: false,
    wav: audio.wav,
    previewSvg: previewSvg(face),
    paid: false,
    downloaded: false,
    catalogWrite: false,
  };
}

function councilRecord(id, root = process.cwd()) {
  const identity = personaIdentity(id, root);
  const spec = COUNCIL[id];
  if (!identity.ok || !spec) return { ok: false, code: "UNKNOWN_PERSONA", photoreal: false, digitalHuman: false };
  return {
    ...identity,
    ...spec,
    aiDisclosure: true,
    realHuman: false,
    copyOf: null,
    photoreal: false,
    digitalHuman: false,
  };
}

function convene(root = process.cwd()) {
  const pusatModel = pusatFile(root);
  const members = Object.keys(COUNCIL).map((id) => ({
    ...councilRecord(id, root),
    slot: prepareCharacter(id, null, root),
    copy: prepareCharacter(id, pusatModel, root),
  }));
  const personalities = new Set(members.map((member) => member.personality));
  return {
    ok: members.length === 4 && personalities.size === 4 && members.every((member) => member.assetStatus === "BLOCKED_ASSET" && member.slot.code === "BLOCKED_ASSET" && member.copy.code === "PUSAT_MODEL_NOT_PERSONA" && member.copy.copied === false),
    code: "MEETING_PREVIEW_NOT_LIVE",
    chair: "pusat",
    members,
    turns: ["pusat", ...members.map((member) => member.id)].map((id, index) => ({
      index,
      speaker: id,
      state: index === 0 ? "speaking" : "listening",
    })),
    live: false,
    photoreal: false,
    digitalHuman: false,
    paid: false,
  };
}

function runPrototype(input = {}, root = process.cwd()) {
  const host = inspectHost();
  const spoken = speakPusat(input.text || "Ich hoere zu.", root);
  const heard = spoken.wav ? hear({ wav: spoken.wav, root }) : { ok: false, code: "STT_FAILED", transcript: null };
  const microphone = audioInputPlan(host);
  const media = webrtcGaps(host);
  const qa = review({
    producerId: "avatar_profile",
    reviewerId: "qa_independent",
    result: {
      tests: [{ name: "unit:pusat-morph", passed: spoken.ok === true && spoken.uniqueJaw > 1 && spoken.displacement > 0 && spoken.fileWritten === false }],
      catalogWrite: false,
    },
  });
  const security = esatReview({
    producerId: "avatar_profile",
    proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false, paid: false },
  });
  const meeting = convene(root);
  const references = referenceReport();
  const memoryNote = remember(input.memory, input.actor, heard.transcript || spoken.previewSvg && DISCLOSURE);
  const phases = {
    A: { ok: references.ok === true && references.called === false, code: references.code },
    B: {
      ok: false,
      code: "PUSAT_PREVIEW_SPOKEN_MIC_ABSENT",
      spoken: spoken.ok === true,
      lipSync: spoken.lipSync === true,
      blink: spoken.blink === true,
      listening: spoken.nextState === "listening",
      gltf: spoken.gltf,
      understoodFile: heard.ok === true,
      microphone: microphone.code,
      photoreal: false,
      digitalHuman: false,
    },
    C: { ok: false, code: "COUNCIL_ASSETS_BLOCKED", identities: meeting.ok === true },
    D: { ok: false, code: "PHOTOREAL_NOT_ACHIEVED", photoreal: false },
    E: { ok: false, code: "BODY_MOTION_ABSENT" },
    F: { ok: false, code: media.code, webrtc: media.webrtc, sessionOpened: false, missing: media.missing },
    G: { ok: false, code: meeting.code, live: false, turnTaking: meeting.ok === true },
  };
  return {
    ok: spoken.ok === true && heard.ok === true && microphone.code === "LIVE_DEVICE_ABSENT" && qa.status === "PASS" && security.ok === true && phases.D.ok === false,
    code: "DIGITAL_HUMAN_PREVIEW",
    spoken,
    heard,
    microphone,
    media,
    qa,
    security,
    meeting,
    references,
    memory: memoryNote,
    phases,
    host: { hypervisor: host.hypervisor, boardName: host.boardName, gpuPresent: host.gpuPresent, cameraPresent: host.cameraPresent, microphonePresent: host.microphonePresent },
    paid: false,
    downloaded: false,
    catalogWrite: false,
    photoreal: false,
    digitalHuman: false,
  };
}

module.exports = { speakPusat, hear, remember, convene, councilRecord, runPrototype, audioInputPlan, webrtcGaps, DISCLOSURE };
