"use strict";

const fs = require("fs");
const path = require("path");

const MORPHS = Object.freeze([
  "jawOpen",
  "mouthSmile",
  "eyeBlinkLeft",
  "eyeBlinkRight",
  "browUp",
  "mouthFunnel",
  "viseme_aa",
]);

const VISEME = Object.freeze({
  REST: [0, 0, 0, 0, 0, 0, 0],
  A: [0.85, 0, 0, 0, 0, 0.05, 0.9],
  E: [0.35, 0.45, 0, 0, 0.1, 0, 0.25],
  I: [0.22, 0.7, 0, 0, 0.12, 0, 0.08],
  O: [0.7, 0, 0, 0, 0, 0.9, 0.3],
  U: [0.4, 0, 0, 0, 0, 0.95, 0.12],
  X: [0.12, 0, 0, 0, 0, 0.08, 0.05],
});

const POSES = Object.freeze({
  idle: { weights: [0, 0, 0, 0, 0, 0, 0], gaze: 0, headYaw: 0 },
  listening: { weights: [0, 0, 0.35, 0.35, 0.05, 0, 0], gaze: 0, headYaw: 0.08 },
  thinking: { weights: [0, 0, 0, 0, 0.4, 0, 0], gaze: 0.25, headYaw: -0.12 },
});

const FACE_MESHES = Object.freeze(["head", "teeth_lower", "tongue"]);
const cache = new Map();

function zeros() {
  return MORPHS.map(() => 0);
}

function loadGlb(file) {
  const stat = fs.statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === stat.mtimeMs) return hit;
  const buf = fs.readFileSync(file);
  if (buf.toString("utf8", 0, 4) !== "glTF") return null;
  const jsonLength = buf.readUInt32LE(12);
  const data = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8"));
  let offset = 20 + jsonLength;
  if (offset % 4) offset += 4 - (offset % 4);
  const binLength = buf.readUInt32LE(offset);
  const bin = buf.subarray(offset + 8, offset + 8 + binLength);
  const parsed = { data, bin, mtimeMs: stat.mtimeMs };
  cache.set(file, parsed);
  return parsed;
}

function accessorFloats(parsed, index) {
  const accessor = parsed.data.accessors[index];
  const view = parsed.data.bufferViews[accessor.bufferView];
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const rows = [];
  for (let i = 0; i < accessor.count; i += 1) {
    const row = [];
    for (let component = 0; component < width; component += 1) {
      row.push(parsed.bin.readFloatLE(start + (i * width + component) * 4));
    }
    rows.push(width === 1 ? row[0] : row);
  }
  return rows;
}

function inspectRig(file) {
  if (!file || !fs.existsSync(file)) return { ok: false, code: "AVATAR_FILE_MISSING", photoreal: false, digitalHuman: false };
  const parsed = loadGlb(file);
  if (!parsed) return { ok: false, code: "GLB_INVALID", photoreal: false, digitalHuman: false };
  const { data } = parsed;
  const meshes = (data.meshes || []).map((mesh) => ({
    name: mesh.name || null,
    morphs: mesh.extras?.targetNames || [],
    targets: (mesh.primitives?.[0]?.targets || []).length,
  }));
  const named = meshes.find((mesh) => mesh.morphs.length);
  const skin = (data.skins || [])[0] || null;
  const joints = skin ? skin.joints.map((index) => data.nodes[index]?.name || null) : [];
  return {
    ok: named?.morphs.length === MORPHS.length && joints.includes("jaw") && joints.includes("head"),
    code: named ? "PUSAT_RIG_READY" : "MORPH_TARGETS_MISSING",
    file: path.basename(file),
    meshes: meshes.length,
    morphs: named ? named.morphs.slice() : [],
    morphMeshes: meshes.filter((mesh) => mesh.morphs.length).map((mesh) => mesh.name),
    joints: joints.length,
    jointNames: joints,
    clips: (data.animations || []).map((clip) => clip.name),
    kind: data.extras?.kind || null,
    photoreal: data.extras?.photoreal === true,
    digitalHuman: data.extras?.digitalHuman === true,
    scannedBody: data.extras?.scannedBody === true,
    catalogWrite: false,
  };
}

function parseWav(wav) {
  if (!Buffer.isBuffer(wav) || wav.toString("ascii", 0, 4) !== "RIFF") return null;
  let offset = 12;
  let rate = 0;
  let channels = 1;
  let bits = 16;
  let dataStart = 0;
  let dataSize = 0;
  while (offset + 8 <= wav.length) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    if (id === "fmt ") {
      channels = wav.readUInt16LE(offset + 10);
      rate = wav.readUInt32LE(offset + 12);
      bits = wav.readUInt16LE(offset + 22);
    } else if (id === "data") {
      dataStart = offset + 8;
      dataSize = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (!rate || !dataSize) return null;
  return { rate, channels, bits, dataStart, dataSize, duration: dataSize / (rate * channels * (bits / 8)) };
}

function energyAt(wav, info, start, end) {
  const width = info.channels * (info.bits / 8);
  const first = Math.floor(start * info.rate);
  const last = Math.max(first + 1, Math.floor(end * info.rate));
  let energy = 0;
  let count = 0;
  for (let sample = first; sample < last; sample += 4) {
    const at = info.dataStart + sample * width;
    if (at + 2 > info.dataStart + info.dataSize) break;
    const value = wav.readInt16LE(at) / 32768;
    energy += value * value;
    count += 1;
  }
  return Math.max(0, Math.min(1, Math.sqrt(energy / Math.max(1, count)) * 8));
}

function visemesFor(text) {
  const map = { a: "A", e: "E", i: "I", o: "O", u: "U" };
  const seq = [];
  for (const char of String(text || "").toLowerCase()) {
    if (map[char]) seq.push(map[char]);
    else if (/[bcdfghjklmnpqrstvwxyz]/.test(char)) seq.push("X");
  }
  return seq.length ? seq : ["REST"];
}

function mix(viseme, energy) {
  const source = VISEME[viseme] || VISEME.REST;
  const gain = 0.2 + 0.8 * energy;
  return source.map((weight, index) => (index === 2 || index === 3 ? weight : Math.min(1, weight * gain)));
}

function poseFrame(state) {
  const pose = POSES[state] || POSES.idle;
  return {
    state,
    weights: pose.weights.slice(),
    jaw: pose.weights[0],
    blink: pose.weights[2],
    brow: pose.weights[4],
    gaze: pose.gaze,
    headYaw: pose.headYaw,
  };
}

function speechTimeline(text, wav) {
  const info = parseWav(wav);
  if (!info) return { ok: false, code: "AUDIO_REQUIRED", frames: [] };
  const seq = visemesFor(text);
  const step = 0.04;
  const count = Math.max(2, Math.ceil(info.duration / step));
  const frames = [];
  for (let index = 0; index < count; index += 1) {
    const t = index * step;
    const viseme = seq[Math.min(seq.length - 1, Math.floor((index / count) * seq.length))];
    const weights = mix(viseme, energyAt(wav, info, t, t + step));
    frames.push({
      t: Number(t.toFixed(3)),
      state: "speaking",
      viseme,
      weights,
      jaw: weights[0],
      blink: weights[2],
      brow: weights[4],
      gaze: 0.05,
      headYaw: Math.sin(t * 3) * 0.06,
    });
  }
  const listen = poseFrame("listening");
  frames.push({ t: Number(info.duration.toFixed(3)), ...listen, viseme: "REST" });
  const jaws = new Set(frames.filter((frame) => frame.state === "speaking").map((frame) => frame.jaw.toFixed(2)));
  return { ok: jaws.size > 1, code: jaws.size > 1 ? "VISEME_TIMELINE" : "FLAT_JAW", frames, duration: info.duration, sampleRate: info.rate };
}

function vertexDelta(parsed, meshName, weights) {
  const mesh = (parsed.data.meshes || []).find((item) => item.name === meshName);
  const names = mesh?.extras?.targetNames || [];
  const targets = mesh?.primitives?.[0]?.targets || [];
  const position = mesh?.primitives?.[0]?.attributes?.POSITION;
  if (!names.length || names.length !== weights.length || position == null) return { ok: false, code: "MORPH_MESH_MISSING", mesh: meshName };
  const base = accessorFloats(parsed, position);
  const deltas = targets.map((target) => accessorFloats(parsed, target.POSITION));
  let index = 0;
  let best = 0;
  deltas[0].forEach((delta, vertex) => {
    const size = Math.hypot(delta[0], delta[1], delta[2]);
    if (size > best) {
      best = size;
      index = vertex;
    }
  });
  const rest = base[index];
  const posed = [rest[0], rest[1], rest[2]];
  weights.forEach((weight, target) => {
    const delta = deltas[target][index];
    posed[0] += weight * delta[0];
    posed[1] += weight * delta[1];
    posed[2] += weight * delta[2];
  });
  const moved = Math.hypot(posed[0] - rest[0], posed[1] - rest[1], posed[2] - rest[2]);
  return { ok: moved > 0, code: moved > 0 ? "MORPH_APPLIED" : "MORPH_UNMOVED", mesh: meshName, vertex: index, rest, posed, moved };
}

function applySpeech(file, text, wav) {
  const rig = inspectRig(file);
  const timeline = speechTimeline(text, wav);
  if (!rig.ok || !timeline.ok) return { ok: false, code: rig.ok ? timeline.code : rig.code, rig, timeline, photoreal: false, digitalHuman: false };
  const parsed = loadGlb(file);
  const loud = timeline.frames.filter((frame) => frame.state === "speaking").reduce((best, frame) => (frame.jaw > best.jaw ? frame : best));
  const applied = FACE_MESHES.map((mesh) => vertexDelta(parsed, mesh, loud.weights));
  const last = timeline.frames[timeline.frames.length - 1];
  return {
    ok: applied.every((item) => item.ok) && last.state === "listening" && last.jaw === 0,
    code: "FACE_RIG_APPLIED",
    rig,
    frames: timeline.frames,
    frameCount: timeline.frames.length,
    uniqueJaw: new Set(timeline.frames.map((frame) => frame.jaw.toFixed(2))).size,
    applied,
    displacement: applied[0].moved,
    last,
    fileWritten: false,
    photoreal: rig.photoreal,
    digitalHuman: rig.digitalHuman,
    catalogWrite: false,
  };
}

function sampleClip(file, clipName) {
  const parsed = loadGlb(file);
  if (!parsed) return { ok: false, code: "GLB_INVALID", fileWritten: false, photoreal: false, digitalHuman: false };
  const clip = (parsed.data.animations || []).find((item) => item.name === clipName);
  if (!clip) return { ok: false, code: "CLIP_MISSING", clip: clipName, fileWritten: false, photoreal: false, digitalHuman: false };
  const channels = clip.channels.map((channel) => {
    const sampler = clip.samplers[channel.sampler];
    const times = accessorFloats(parsed, sampler.input);
    const values = accessorFloats(parsed, sampler.output);
    const first = values[0];
    const last = values[values.length - 1];
    return {
      node: parsed.data.nodes[channel.target.node]?.name || null,
      path: channel.target.path,
      keys: times.length,
      moved: JSON.stringify(first) !== JSON.stringify(last),
    };
  });
  return {
    ok: channels.some((channel) => channel.moved),
    code: channels.some((channel) => channel.moved) ? "CLIP_SAMPLED" : "CLIP_STATIC",
    clip: clipName,
    channels,
    fileWritten: false,
    photoreal: false,
    digitalHuman: false,
    catalogWrite: false,
  };
}

function prepareCharacter(id, modelFile, root = process.cwd()) {
  const base = path.basename(String(modelFile || ""));
  if (id !== "pusat" && (base === "pusat.glb" || base === "pusat.gltf")) {
    return { ok: false, code: "PUSAT_MODEL_NOT_PERSONA", id, usesPusatModel: false, copied: false, photoreal: false, digitalHuman: false };
  }
  if (id === "pusat") return inspectRig(modelFile || path.join(root, "data/models/avatars/pusat.glb"));
  const own = path.join(root, "data/models/avatars", `${id}.glb`);
  if (!fs.existsSync(own)) {
    return {
      ok: false,
      code: "BLOCKED_ASSET",
      id,
      usesPusatModel: false,
      copied: false,
      morphContract: MORPHS,
      photoreal: false,
      digitalHuman: false,
      catalogWrite: false,
    };
  }
  return inspectRig(own);
}

module.exports = {
  MORPHS,
  inspectRig,
  poseFrame,
  speechTimeline,
  applySpeech,
  sampleClip,
  prepareCharacter,
};
