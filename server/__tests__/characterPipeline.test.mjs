import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { inspectHost } = require("../lib/avatar/hostProbe");
const pipeline = require("../lib/avatar/characterPipeline");

describe("local character pipeline", () => {
  it("keeps four personas blocked until their own assets exist", () => {
    const lines = pipeline.CAST.map((id) => pipeline.assetLine(id));
    expect(lines.map((line) => line.id)).toEqual(["amelia", "adrian", "mira", "leon"]);
    expect(lines.every((line) => line.code === "BLOCKED_ASSET" && line.usesPusatModel === false && line.photoreal === false && line.digitalHuman === false && line.downloaded === false)).toBe(true);
    expect(pipeline.assetLine("pusat").code).toBe("UNKNOWN_PERSONA");
    const emotions = ["smile", "surprise", "think", "listen"].map((emotion) => pipeline.emotionFrame("amelia", emotion));
    expect(new Set(emotions.map((frame) => frame.jaw)).size).toBeGreaterThan(1);
    expect(emotions.every((frame) => frame.photoreal === false && frame.code === "EMOTION_PREVIEW")).toBe(true);
    expect(pipeline.motionPreview("leon", "walk")).toMatchObject({ code: "MOTION_CLIP_ABSENT", photoreal: false, downloaded: false });
    const dialogue = pipeline.dialogueRound([
      { speaker: "amelia", locale: "de", text: "Bremsbelag", emotion: "smile", index: 0 },
      { speaker: "adrian", locale: "en", text: "Brake pad", emotion: "think", index: 1 },
      { speaker: "mira", locale: "ar", text: "وسادة الفرامل", emotion: "surprise", index: 2 },
      { speaker: "leon", locale: "tr", text: "Fren balatası", emotion: "listen", index: 3 },
    ]);
    expect(dialogue.code).toBe("DIALOGUE_PREVIEW");
    expect(dialogue.live).toBe(false);
    expect(dialogue.frames[0].listeners).toHaveLength(3);
    expect(dialogue.frames.every((frame) => frame.listeners.every((listener) => listener.state === "listening"))).toBe(true);
    expect(pipeline.dialogueRound([{ speaker: "amelia", index: 0 }, { speaker: "adrian", index: 0 }]).code).toBe("OVERLAP_FORBIDDEN");
    expect(pipeline.dialogueRound([{ speaker: "mira", locale: "ar", text: "latin", index: 0 }]).code).toBe("ARABIC_SCRIPT_REQUIRED");
    const host = inspectHost();
    expect(pipeline.mediaPlan(host)).toMatchObject({ code: "LIVE_DEVICE_ABSENT", webrtc: "NOT_STARTED", sessionOpened: false, internet: false, paid: false });
    const stack = pipeline.localCapabilities();
    expect(stack.reference).toEqual({ name: "Tavus Griffin", used: false, paidApi: false });
    expect(stack.downloaded).toBe(false);
    expect(stack.parity.every((item) => item.achieved === false)).toBe(true);
    expect(stack.pusatRejected).toBe("PUSAT_MODEL_NOT_PERSONA");
    expect(["MODEL_NOT_INSTALLED", "STT_FILE_PRESENT_NOT_LIVE"]).toContain(stack.stt.code);
  });
});
