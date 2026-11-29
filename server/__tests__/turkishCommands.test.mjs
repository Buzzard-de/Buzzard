import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { speakNatural } = require("../lib/voice/naturalSpeech.js");
const { acceptHeardCommand } = require("../lib/voice/councilFloor.js");
const { presentSpeaker } = require("../lib/voice/meshAvatar.js");
const { memberAssetRegistry, validateMemberFile, voicePath } = require("../lib/voice/memberAssets.js");
const { cemStatus } = require("../lib/voice/turkishCatalog.js");

describe("turkish command hearing", () => {
  it("keeps a misheard Antalia command from running and records every member file", () => {
    const said = speakNatural({ text: "güvenlik durumu", lang: "tr", agentId: "esat_bey", turkish: true });
    expect(said.ok).toBe(true);
    expect(said.ownVoice).toBe(false);
    expect(said.modelFile).toBe("tr_TR-antalia-medium.onnx");
    expect(said.wav.readUInt32LE(24)).toBe(22050);
    expect(said.wav.readUInt16LE(22)).toBe(1);

    const registry = memberAssetRegistry();
    expect(registry).toHaveLength(17);
    expect(new Set(registry.map((row) => row.agentId)).size).toBe(17);
    expect(registry.every((row) => row.personalVoice === "BLOCKED_ASSET" && row.ownVoice === false && row.sharedVoice === "tr_TR-antalia-medium.onnx" && row.sharedIsPersonal === false)).toBe(true);
    expect(registry.filter((row) => row.agentId !== "pusat").every((row) => row.avatarAsset === "BLOCKED_ASSET" && row.previewMesh === true && row.photograph === false)).toBe(true);
    expect(registry.find((row) => row.agentId === "pusat")).toMatchObject({ avatarAsset: "PARTIAL", photograph: false, skinned: true, previewMesh: false, photoreal: false, digitalHuman: false, realCharacter: false });
    expect(registry.every((row) => row.realCharacter === false && row.digitalHuman === false)).toBe(true);
    expect(validateMemberFile({ agentId: "esat_bey", kind: "voice", filePath: voicePath("pusat") }).code).toBe("AGENT_MISMATCH");
    expect(validateMemberFile({ agentId: "esat_bey", kind: "voice", filePath: voicePath("esat_bey") }).code).toBe("BLOCKED_ASSET");

    const speaking = presentSpeaker({ agentId: "esat_bey", wav: said.wav, state: "speaking" });
    const listening = presentSpeaker({ agentId: "pusat", wav: null, state: "listening" });
    const idle = presentSpeaker({ agentId: "stock_ai", wav: null, state: "idle" });
    expect(speaking.lipSync).toBe(true);
    expect(speaking.peakJaw).toBeGreaterThan(0);
    expect(speaking.eyeOpen).toBe(1);
    expect(speaking.digitalHuman).toBe(false);
    expect(speaking.photoreal).toBe(false);
    expect(listening.peakJaw).toBe(0);
    expect(listening.lipSync).toBe(false);
    expect(listening.photograph).toBe(false);
    expect(listening.skinned).toBe(true);
    expect(listening.rigReady).toBe(true);
    expect(listening.scannedBody).toBe(false);
    expect(listening.figure).toBe("/council/pusat-body.png");
    expect(listening.eyeOpen).toBe(0);
    expect(listening.headYaw).not.toBe(0);
    expect(idle.peakJaw).toBe(0);
    expect(idle.eyeOpen).toBe(1);
    expect(idle.headYaw).toBe(0);
    expect(cemStatus()).toMatchObject({ id: "cem", tokenPresent: false, downloaded: false, reason: "GATED_REPO", personal: false });
    expect(acceptHeardCommand("Güvenlik buyurumu.")).toBeNull();
    expect(acceptHeardCommand("Sıfık kaptı")).toBeNull();
    expect(acceptHeardCommand("Gel buraya sen.")).toBeNull();
    expect(acceptHeardCommand("Toplantıyı başlat.")).toBe("toplantıyı başlat");
  }, 120000);
});
