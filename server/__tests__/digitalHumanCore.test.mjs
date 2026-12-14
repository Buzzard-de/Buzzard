import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { runPrototype } = require("../lib/avatar/digitalHumanCore");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "data/vat-rate-status.json",
];

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

describe("digital human core", () => {
  it("speaks a local Pusat preview, reads it back, and keeps the live call closed", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const result = runPrototype({ text: "Ich hoere zu.", memory: workforce.memory, actor: workforce.human }, root);
    expect(result).toMatchObject({
      code: "DIGITAL_HUMAN_PREVIEW",
      paid: false,
      downloaded: false,
      catalogWrite: false,
      photoreal: false,
      digitalHuman: false,
    });
    expect(result.spoken).toMatchObject({
      code: "PUSAT_LOCAL_PREVIEW",
      gltf: "pusat.glb",
      lipSync: true,
      blink: true,
      nextState: "listening",
      aiDisclosure: true,
      personalVoice: false,
      impersonation: false,
      photoreal: false,
      fileWritten: false,
    });
    expect(result.spoken.morphs).toEqual(["jawOpen", "mouthSmile", "eyeBlinkLeft", "eyeBlinkRight", "browUp", "mouthFunnel", "viseme_aa"]);
    expect(result.spoken.uniqueJaw).toBeGreaterThan(1);
    expect(result.spoken.displacement).toBeGreaterThan(0);
    expect(result.spoken.appliedMeshes).toEqual(expect.arrayContaining(["head", "teeth_lower", "tongue"]));
    expect(result.spoken.poses.thinking.brow).toBeGreaterThan(result.spoken.poses.idle.brow);
    expect(result.spoken.poses.listening.jaw).toBe(0);
    expect(result.spoken.poses.speaking.state).toBe("speaking");
    expect(result.qa).toMatchObject({ status: "PASS", code: "QA_PASS" });
    expect(result.security).toMatchObject({ code: "ESAT_PASS", independent: true });
    expect(result.media).toMatchObject({ webrtc: "NOT_STARTED", sessionOpened: false, paid: false });
    expect(result.media.missing).toEqual(expect.arrayContaining(["microphone-track", "camera-track", "morph-frame-video-track", "signaling-session"]));
    expect(result.meeting.members.every((member) => member.slot.code === "BLOCKED_ASSET" && member.copy.code === "PUSAT_MODEL_NOT_PERSONA")).toBe(true);
    expect(result.spoken.previewSvg).toContain("photoreal=false");
    expect(result.heard).toMatchObject({ code: "LOCAL_STT", understood: true, paid: false, downloaded: false });
    expect(result.heard.transcript.toLowerCase()).toContain("intelligenz");
    expect(result.microphone).toMatchObject({ code: "LIVE_DEVICE_ABSENT", transcript: null, understood: false, live: false });
    expect(result.host).toMatchObject({ hypervisor: "kvm", boardName: null, gpuPresent: false, cameraPresent: false, microphonePresent: false });
    expect(result.phases.A).toMatchObject({ ok: true, code: "REFERENCE_RECORDED" });
    expect(result.phases.B).toMatchObject({ ok: false, spoken: true, lipSync: true, microphone: "LIVE_DEVICE_ABSENT", photoreal: false });
    expect(result.phases.C).toMatchObject({ ok: false, identities: true, code: "COUNCIL_ASSETS_BLOCKED" });
    expect(result.phases.D.ok).toBe(false);
    expect(result.phases.E.ok).toBe(false);
    expect(result.phases.F).toMatchObject({ ok: false, webrtc: "NOT_STARTED", sessionOpened: false });
    expect(result.phases.G).toMatchObject({ ok: false, live: false, turnTaking: true });
    expect(result.references.called).toBe(false);
    expect(result.references.systems.map((system) => system.id)).toEqual(expect.arrayContaining(["tavus-griffin", "meta-muse", "nvidia-ace-audio2face", "alibaba-live-avatar"]));
    const personalities = result.meeting.members.map((member) => member.personality);
    expect(new Set(personalities).size).toBe(4);
    expect(result.meeting.members.every((member) => member.usesPusatModel === false && member.realHuman === false && member.assetStatus === "BLOCKED_ASSET")).toBe(true);
    expect(result.memory).toMatchObject({ ok: true, klass: "TEMPORARY", catalogWrite: false });
    expect(workforce.memory.recall(workforce.human, { scope: "avatar.session", key: "pusat:last-turn" }).code).toBe("NOT_VERIFIED");
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  }, 25000);
});
