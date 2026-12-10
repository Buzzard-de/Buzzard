"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { prepareCharacter } = require("../avatar/faceRig");
const { assetLine } = require("../avatar/characterPipeline");

const KINDS = Object.freeze(["ad", "brand", "product", "cinematic"]);
const CAST = Object.freeze(["pusat", "amelia", "adrian", "mira", "leon"]);

function memberAsset(id, root) {
  if (id === "pusat") {
    const rig = prepareCharacter("pusat", null, root);
    return {
      id,
      code: rig.ok ? "REFERENCE_ONLY" : rig.code,
      file: "data/models/avatars/pusat.glb",
      photoreal: false,
      copied: false,
      workflow: "digital-human",
    };
  }
  const line = assetLine(id, root);
  return {
    id,
    code: line.code,
    missing: line.missing || [],
    photoreal: false,
    copied: false,
    usesPusatModel: false,
    workflow: "digital-human",
  };
}

function draft(input = {}, root = process.cwd()) {
  const kind = KINDS.includes(input.kind) ? input.kind : null;
  if (!kind || !String(input.title || "").trim()) {
    return { ok: false, code: "FILM_INPUT_REQUIRED", rendered: false, spend: false, catalogWrite: false };
  }
  const cast = (input.cast || CAST).filter((id) => CAST.includes(id));
  const assets = cast.map((id) => memberAsset(id, root));
  return {
    ok: true,
    code: "FILM_DRAFT",
    kind,
    title: String(input.title).trim(),
    workflow: "film",
    orchestrator: "workforce",
    separateFromDigitalHuman: true,
    rendered: false,
    charactersComposited: false,
    voiceover: "NOT_STARTED",
    music: "NOT_STARTED",
    edit: "NOT_STARTED",
    shots: [
      { id: "open", asset: assets[0]?.id || null, spoken: false },
      { id: "product", asset: null, spoken: false },
      { id: "close", asset: assets[0]?.id || null, spoken: false },
    ],
    assets,
    blocked: assets.filter((asset) => asset.code === "BLOCKED_ASSET").map((asset) => asset.id),
    photoreal: false,
    spend: false,
    published: false,
    catalogWrite: false,
  };
}

function assembleLocal(input = {}) {
  const card = draft(input.draft || { kind: "brand", title: input.title || "Buzzard", cast: ["pusat", "amelia", "adrian", "mira", "leon"] }, input.root || process.cwd());
  if (!card.ok) return { ...card, rendered: false };
  const dir = input.outDir || fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-slate-"));
  fs.mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, "voice.wav");
  const tone = path.join(dir, "tone.wav");
  const mp4 = path.join(dir, "slate.mp4");
  const speech = spawnSync("espeak-ng", ["-v", "de", "-w", wav, "Buzzard Entwurf"], { timeout: 8000 });
  if (speech.status !== 0) {
    return { ok: false, code: "VOICE_TOOL_ABSENT", rendered: false, spend: false, paid: false, blocked: card.blocked, catalogWrite: false };
  }
  spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=0.4", tone], { timeout: 8000 });
  const video = spawnSync("ffmpeg", [
    "-y", "-f", "lavfi", "-i", "color=c=0x1a1a1a:s=320x180:d=1",
    "-i", wav, "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", mp4,
  ], { timeout: 20000 });
  const fileOk = video.status === 0 && fs.existsSync(mp4) && fs.statSync(mp4).size > 0;
  const probe = fileOk ? spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4], { timeout: 8000, encoding: "utf8" }) : { status: 1, stdout: "" };
  const seconds = Number(probe.stdout);
  return {
    ok: fileOk && probe.status === 0 && seconds > 0,
    code: fileOk ? "LOCAL_SLATE" : "LOCAL_VIDEO_FAILED",
    workflow: "film",
    separateFromDigitalHuman: true,
    rendered: fileOk,
    charactersComposited: false,
    voiceover: "LOCAL_ESPEAK",
    music: fs.existsSync(tone) && fs.statSync(tone).size > 0 ? "LOCAL_TONE" : "NOT_STARTED",
    edit: fileOk ? "LOCAL_FFMPEG" : "NOT_STARTED",
    blocked: card.blocked,
    photoreal: false,
    spend: false,
    paid: false,
    published: false,
    seconds: Number.isFinite(seconds) ? seconds : 0,
    file: fileOk ? mp4 : null,
    catalogWrite: false,
  };
}

module.exports = { draft, assembleLocal, KINDS, CAST };
