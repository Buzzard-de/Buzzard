import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { inspectHost, classify, boardVerdict } = require("../lib/avatar/hostProbe");
const { runStudio, stageCharacter } = require("../lib/avatar/personaStudio");
const { localSpeech, localTranscript } = require("../lib/avatar/personaIdentity");
const { scanTranslationGaps, protectApprovedBatch } = require("../lib/workforce/translation/gapScan");

function wav(samples = 400) {
  const data = Buffer.alloc(samples * 2);
  for (let index = 0; index < samples; index += 1) data.writeInt16LE(index % 2 ? 12000 : -12000, index * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(16000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

describe("persona studio on the measured host", () => {
  it("does not invent a motherboard replacement", () => {
    const host = inspectHost();
    const board = boardVerdict(host);
    expect(host.hypervisor).toBe("kvm");
    expect(host.dmiReadable).toBe(false);
    expect(host.boardName).toBeNull();
    expect(host.gpuPresent).toBe(false);
    expect(host.cameraPresent).toBe(false);
    expect(host.microphonePresent).toBe(false);
    expect(host.hardwareEncoder).toBe(false);
    expect(board).toMatchObject({ code: "INSUFFICIENT_EVIDENCE", replaceBoard: false });
    const levels = classify(host);
    expect(levels.liveVoice).toBe("UYGUN DEĞİL");
    expect(levels.webrtc).toBe("UYGUN DEĞİL");
    expect(levels.p720).toBe("UYGUN DEĞİL");
    expect(levels.p1080).toBe("UYGUN DEĞİL");
    expect(levels.localVision).toBe("UYGUN DEĞİL");
    expect(levels.avatarView).toBe("SINIRLI");
    expect(levels.lipSync).toBe("SINIRLI");
    expect(levels.multiAvatar).toBe("SINIRLI");
  });

  it("drives four persona previews with one speaker and no live devices", () => {
    const result = runStudio({ speaker: "amelia", wav: wav(), phonemes: ["a", "_"] });
    expect(result.code).toBe("AVATAR_PREVIEW");
    expect(result.cast.map((persona) => persona.id)).toEqual(["amelia", "adrian", "mira", "leon"]);
    expect(result.cast.find((persona) => persona.id === "amelia")).toMatchObject({ role: "ambassador", state: "speaking", lipSync: true, photoreal: false, assetStatus: "BLOCKED_ASSET" });
    expect(result.cast.filter((persona) => persona.id !== "amelia").every((persona) => persona.state === "idle" && persona.lipSync === false)).toBe(true);
    expect(result.modules).toMatchObject({ audio: "LOCAL_WAV", webrtc: "NOT_STARTED", picture: "CPU_PREVIEW", control: "ONE_SPEAKER" });
    expect(result).toMatchObject({ internet: false, paid: false, live: false, catalogWrite: false, digitalHuman: false });
    expect(runStudio({ live: true }).code).toBe("LIVE_DEVICE_ABSENT");
    expect(runStudio({ camera: true }).internet).toBe(false);
    expect(runStudio({ modelFile: "data/models/avatars/pusat.glb" }).code).toBe("PUSAT_MODEL_NOT_PERSONA");
    expect(stageCharacter("mira", "data/models/avatars/pusat.glb")).toMatchObject({ code: "PUSAT_MODEL_NOT_PERSONA", copied: false, usesPusatModel: false });
    expect(stageCharacter("amelia").code).toBe("BLOCKED_ASSET");
    const heads = new Set(result.cast.map((persona) => persona.headYaw));
    expect(heads.size).toBe(4);
    expect(result.cast.every((persona) => persona.assetStatus === "BLOCKED_ASSET" && persona.usesPusatModel === false && persona.digitalHuman === false)).toBe(true);
    expect(localSpeech("mira")).toMatchObject({ downloaded: false, paid: false });
    expect(["MODEL_NOT_INSTALLED", "SPEECH_FILE_PRESENT_NOT_LIVE"]).toContain(localSpeech("mira").code);
    expect(localTranscript()).toMatchObject({ code: "MODEL_NOT_INSTALLED", downloaded: false, paid: false, text: null });
    const gaps = scanTranslationGaps({ de: { text: "Bremsbelag", status: "ONAYLANDI" }, en: { status: "ONAYLANDI", text: "Brake pad" } });
    expect(gaps.created.every((gap) => gap.locale !== "de" && gap.locale !== "en")).toBe(true);
    expect(gaps.created.length).toBeLessThanOrEqual(3);
    expect(gaps.catalogWrite).toBe(false);
    const guarded = protectApprovedBatch([{ status: "ONAYLANDI", text: "Bremsbelag", patch: { text: "Brake pad" } }]);
    expect(guarded).toMatchObject({ code: "APPROVED_LOCKED", catalogWrite: false });
    expect(guarded.results[0].text).toBe("Bremsbelag");
  });
});
