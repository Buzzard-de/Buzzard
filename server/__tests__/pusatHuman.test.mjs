import { createRequire } from "node:module";
import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { inspectSkinned, inspectRoom } = require("../lib/voice/skinnedAvatar.js");
const { presentSpeaker } = require("../lib/voice/meshAvatar.js");
const { memberAssetRegistry } = require("../lib/voice/memberAssets.js");
const { getAgent } = require("../lib/buzzardNative/core/identityRegistry.js");
const body = require("../lib/buzzardNative/engines/digitalBodySession.js");

const PARTS = [
  "head",
  "neck",
  "torso",
  "upper_arm_l",
  "forearm_l",
  "hand_l",
  "upper_arm_r",
  "forearm_r",
  "hand_r",
  "thigh_l",
  "shin_l",
  "foot_l",
  "thigh_r",
  "shin_r",
  "foot_r",
  "eye_l",
  "eye_r",
];

const { bindCheck } = require("../../public/pusat/figure.js");
const { readFileSync } = require("node:fs");

const CLIPS = ["idle", "breathe", "head_turn", "blink", "look", "gesture", "fingers", "expression", "talk", "walk", "sit", "live"];

describe("Pusat skinned human", () => {
  it("loads a skinned body and a constructed room without calling either a scan", () => {
    const human = inspectSkinned("data/models/avatars/pusat.glb");
    expect(statSync("data/models/avatars/pusat.glb").size).toBeGreaterThan(10000);
    expect(human.ok).toBe(true);
    expect(human.vertices).toBeGreaterThan(1000);
    expect(human.triangles).toBeGreaterThan(1000);
    expect(human.joints).toBe(42);
    expect(human.bindError).toBeLessThan(1e-3);
    expect(human.forearmMotion).toBeGreaterThan(0.02);
    expect(human.upperArmLeak).toBeLessThan(1e-3);
    expect(human.jawDelta).toBeGreaterThan(0.01);
    expect(human.jawLeavesBrow).toBe(true);
    for (const part of PARTS) expect(human.meshes).toContain(part);
    expect(human.workingMorphs).toEqual([
      "jawOpen",
      "mouthSmile",
      "eyeBlinkLeft",
      "eyeBlinkRight",
      "browUp",
      "mouthFunnel",
      "viseme_aa",
    ]);
    expect(human.clips).toEqual(CLIPS);
    expect(CLIPS.every((clip) => human.played[clip] === true)).toBe(true);
    expect(human.meshes).toEqual(expect.arrayContaining([
      "teeth_upper",
      "teeth_lower",
      "gums_upper",
      "gums_lower",
      "mouth_cavity",
      "tongue",
    ]));
    expect(human.limits.some((line) => line.includes("not scanned"))).toBe(true);
    expect(human.limits.some((line) => line.includes("tongue is still not clearly shown"))).toBe(true);
    expect(human.scannedBody).toBe(false);
    expect(human.photoreal).toBe(false);
    expect(human.digitalHuman).toBe(false);
    expect(human.limits.length).toBeGreaterThan(0);
    const file = readFileSync("data/models/avatars/pusat.glb");
    const moving = bindCheck(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    expect(moving.restError).toBeLessThan(1e-3);
    expect(moving.headMotion).toBeGreaterThan(0.004);
    expect(moving.blinkShift).toBeGreaterThan(0.008);
    expect(moving.clips).toContain("live");
    expect(moving.photoreal).toBe(false);
    expect(moving.scannedBody).toBe(false);
    expect(moving.digitalHuman).toBe(false);

    expect(human.sources).toEqual([
      "public/council/pusat-body.png",
      "public/council/pusat.png",
      "public/council/pusat-reference.png",
      "public/council/pusat-teeth-smile.jpg",
      "public/council/pusat-teeth-open.jpg",
      "public/council/pusat-teeth-grass.jpg",
    ]);

    const room = inspectRoom("public/council/pusat-office/room.glb");
    expect(room.ok).toBe(true);
    expect(room.meshes).toEqual([
      "floor",
      "wall",
      "window",
      "desk",
      "chair",
      "sofa",
      "bookshelf",
      "meeting_table",
      "meeting_chair",
    ]);
    expect(room.clips).toEqual(["camera_tour", "walk_to_desk", "sit"]);
    expect(room.cameraTravel).toBeGreaterThan(1);
    expect(room.walkCloser).toBe(true);
    expect(room.sitNearChair).toBe(true);
    expect(room.scannedRoom).toBe(false);
    expect(room.photoreal).toBe(false);
    expect(room.estimated.length).toBeGreaterThan(0);

    const face = presentSpeaker({ agentId: "pusat", wav: null, state: "idle" });
    expect(face).toMatchObject({
      is3d: true,
      display: "glb",
      skinned: true,
      photograph: false,
      previewMesh: false,
      placeholder: false,
      rigReady: true,
      lipSyncTarget: "AVATAR_MORPH",
      realModel: false,
      realCharacter: false,
      photoreal: false,
      digitalHuman: false,
      scannedBody: false,
    });
    const others = memberAssetRegistry().filter((item) => item.agentId !== "pusat");
    expect(others.every((item) => item.skinned === false && item.avatarAsset === "BLOCKED_ASSET")).toBe(true);
    expect(getAgent("sinan_bey").avatar_profile.file).toBe("public/council/sinan-bey.png");

    const session = body.openSession({ actorId: "pusat", profileKey: "pusat", lang: "tr" });
    expect(session.ok).toBe(true);
    expect(session.rendered).toBe(false);
    expect(session.rig.ok).toBe(true);
    expect(session.roomScene.walkCloser).toBe(true);
    expect(body.openSession({ actorId: "pusat", profileKey: "missing-room", lang: "tr" }).code).toBe("PROFILE_UNKNOWN");
    body.clearSessions();
  });
});
