"use strict";

const path = require("path");
const { inspectRig, prepareCharacter } = require("./faceRig");
const { inspectHost } = require("./hostProbe");

const CAST = Object.freeze(["amelia", "adrian", "mira", "leon"]);
const FEATURES = Object.freeze([
  ["photoreal-face", "BLOCKED", "The glTF record says photoreal false. Morph deltas are authored, not a scanned face."],
  ["skin-response", "BLOCKED", "Materials are named colors. There is no measured subsurface shader."],
  ["eyes-gaze", "PARTIAL", "Blink and look clips exist. There is no camera to track a viewer."],
  ["teeth-tongue", "PARTIAL", "Teeth, gums, and tongue meshes move with the speech morphs. They are not scans."],
  ["hair-strands", "BLOCKED", "A bun mesh exists. Strand hair and hair physics do not."],
  ["head-neck", "PARTIAL", "Head and neck joints exist. Motion is a small clip, not captured performance."],
  ["full-body", "PARTIAL", "A photo-skinned body is in the file. scannedBody is false."],
  ["limbs", "PARTIAL", "Arm, hand, finger, and leg joints have clips. They are not retargeted motion capture."],
  ["walk-sit", "PARTIAL", "walk and sit clips are present and unproven as natural gait."],
  ["expressions", "PARTIAL", "Smile, brow, listen, and think weights are preview poses."],
  ["speech-gesture", "BLOCKED", "No clip ties hand motion to the speech timeline."],
  ["lip-sync", "PARTIAL", "Viseme frames drive jawOpen, mouthFunnel, and viseme_aa on the real mesh."],
  ["realtime-behavior", "BLOCKED", "The loop speaks after a turn. It does not revise motion while listening."],
]);

function pusatRealism(root = process.cwd()) {
  const file = path.join(root, "data/models/avatars/pusat.glb");
  const rig = inspectRig(file);
  return {
    ok: rig.ok === true && rig.photoreal === false && rig.digitalHuman === false,
    code: "PHOTOREAL_NOT_ACHIEVED",
    file: rig.file,
    meshes: rig.meshes,
    joints: rig.joints,
    morphs: rig.morphs,
    clips: rig.clips,
    photoreal: false,
    digitalHuman: false,
    scannedBody: rig.scannedBody === true,
    features: FEATURES.map(([id, status, reason]) => ({ id, status, reason })),
    catalogWrite: false,
    downloaded: false,
  };
}

function castSlots(root = process.cwd()) {
  const pusat = path.join(root, "data/models/avatars/pusat.glb");
  const members = CAST.map((id) => {
    const own = prepareCharacter(id, null, root);
    const copy = prepareCharacter(id, pusat, root);
    return { id, own: own.code, copy: copy.code, copied: copy.copied === true, face: null, hair: null, body: null };
  });
  return {
    ok: members.every((member) => member.own === "BLOCKED_ASSET" && member.copy === "PUSAT_MODEL_NOT_PERSONA" && member.copied === false),
    code: "CAST_ASSETS_BLOCKED",
    members,
    photoreal: false,
    catalogWrite: false,
  };
}

function liveLadder(host = inspectHost()) {
  const mic = host.microphonePresent === true;
  const camera = host.cameraPresent === true;
  const steps = [
    ["microphone", mic ? "DEVICE_PRESENT" : "LIVE_DEVICE_ABSENT"],
    ["camera", camera ? "DEVICE_PRESENT" : "LIVE_DEVICE_ABSENT"],
    ["capture", "NOT_OPENED"],
    ["local-stt", "FILE_LOOP_ONLY"],
    ["local-tts", "ESPEAK_SYNTHETIC"],
    ["viseme", "MORPH_TIMELINE"],
    ["webrtc-signal", "NOT_STARTED"],
    ["media-transport", "NOT_STARTED"],
    ["conversation", "TEXT_AND_FILE_ONLY"],
    ["interrupt", "NOT_ACHIEVED"],
    ["turn-taking", "PREVIEW_ONLY"],
    ["council-live", "BLOCKED_ASSET"],
  ];
  return {
    ok: false,
    code: mic && camera ? "DEVICES_PRESENT_SESSION_NOT_OPENED" : "LIVE_DEVICE_ABSENT",
    isolated: "FILE_LOOP_PASS",
    microphoneTest: mic ? "NOT_RUN" : "NOT_RUN_DEVICE_ABSENT",
    cameraTest: camera ? "NOT_RUN" : "NOT_RUN_DEVICE_ABSENT",
    liveCall: false,
    steps: steps.map(([id, status]) => ({ id, status })),
    paid: false,
    turn: false,
  };
}

function filmBridge(root = process.cwd()) {
  const realism = pusatRealism(root);
  const cast = castSlots(root);
  return {
    ok: false,
    code: "FILM_STUDIO_ABSENT",
    workflows: { digitalHuman: "server/lib/avatar/faceRig.js", film: null },
    independent: true,
    shared: {
      pusat: { file: realism.file, photoreal: false, use: "reference-only" },
      cast: cast.members,
    },
    spend: false,
    published: false,
    catalogWrite: false,
  };
}

function schedule() {
  const blocked = "Clock has not started. No licensed scan, strand groom, or GPU is available, and agent count does not divide this work.";
  return {
    ok: true,
    code: "SCHEDULE_NOT_COMPRESSED",
    agentMultiplier: false,
    items: [
      { id: "pusat-face", optimistic: "30-45 days after a licensed scan and a GPU exist", realistic: "90-180 days", hard: blocked },
      { id: "full-body", optimistic: "45-90 days after a real body model exists", realistic: "120-240 days", hard: blocked },
      { id: "hair-skin-motion", optimistic: "60-90 days after groom and shader assets exist", realistic: "180-365 days", hard: blocked },
      { id: "live-microphone", optimistic: "1-3 days on a physical machine with a microphone", realistic: "7-21 days", hard: "Cannot be completed on this KVM guest" },
      { id: "webrtc-video", optimistic: "14-30 days on a machine with a camera and a software encoder", realistic: "45-90 days", hard: "Blocked on this guest" },
      { id: "four-characters", optimistic: "Each character repeats the face schedule. Parallel agents do not quarter it.", realistic: "6-12 months", hard: blocked },
      { id: "first-working", optimistic: "Local speech and morph preview already run. Photoreal does not.", realistic: "Unscheduled until assets exist", hard: blocked },
      { id: "final-photoreal", optimistic: "Not schedulable from this repository", realistic: "Not schedulable from this repository", hard: blocked },
    ],
  };
}

module.exports = { pusatRealism, castSlots, liveLadder, filmBridge, schedule };
