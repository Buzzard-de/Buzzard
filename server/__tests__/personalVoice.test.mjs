import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const personal = require("../lib/voice/personalVoice.js");
const { createOrchestrator } = require("../lib/pusat/orchestrator.js");

const REFERENCE_SHA = "62cd01b2e78e7758eb89861712913718959f8f2801d830b615e4bc69cde4a1f0";

function orchDb() {
  return path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-voice-")), "orch.sqlite");
}

describe("Pusat personal voice", () => {
  it("loads Antalia as the only active default", () => {
    const catalog = personal.catalog();
    expect(catalog.defaultProvider).toBe("antalia");
    expect(catalog.antalia).toMatchObject({ active: true, default: true, file: "tr_TR-antalia-medium.onnx", personal: false });
    expect(catalog.personal).toMatchObject({ active: false, default: false, modelCreated: false, tested: false, fallback: "antalia" });
    expect(catalog.technology.paid).toBe(false);
    expect(catalog.technology.externalTransfer).toBe(false);
    expect(catalog.technology.installed).toBe(false);
    expect(catalog.liveConversation).toBe(false);
  });

  it("stays safe when the reference file is absent", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "buzzard-ref-"));
    const ref = personal.inspectReference({ root });
    expect(ref).toMatchObject({
      present: false,
      code: "REFERENCE_MISSING",
      bytes: 0,
      sha256: null,
      audioLogged: false,
      speakingVoice: false,
      referenceMixedIntoTts: false,
    });
    const selected = personal.selectProvider({ provider: "personal", agentId: "pusat", root });
    expect(selected).toMatchObject({
      selected: "antalia",
      requestedProvider: "personal",
      fallback: true,
      personalActive: false,
      modelCreated: false,
      reason: "PERSONAL_VOICE_MODEL_NOT_CREATED",
    });
  });

  it("keeps an untested model file inactive", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "buzzard-model-"));
    const model = path.join(root, personal.MODEL_REL);
    mkdirSync(path.dirname(model), { recursive: true });
    writeFileSync(model, Buffer.alloc(1024 * 1024 + 8, 1));
    writeFileSync(path.join(path.dirname(model), "pusat-personal.json"), JSON.stringify({
      modelCreated: true,
      tested: false,
      license: "UNSTATED",
    }));
    expect(personal.modelRecord({ root })).toMatchObject({ created: false, active: false, code: "PERSONAL_VOICE_MODEL_NOT_CREATED" });
    expect(personal.selectProvider({ provider: "personal", agentId: "pusat", root }).selected).toBe("antalia");
    expect(personal.selectProvider({ provider: "personal", agentId: "sinan_bey", root }).personalActive).toBe(false);
  });

  it("records the approved reference and does not treat it as speech", () => {
    const ref = personal.inspectReference();
    expect(ref.present).toBe(true);
    expect(ref.bytes).toBeGreaterThan(100000);
    expect(ref.sha256).toBe(REFERENCE_SHA);
    expect(ref.durationSeconds).toBeGreaterThan(120);
    expect(ref.sampleRate).toBe(48000);
    expect(ref.channels).toBe(2);
    expect(ref.codec).toBe("aac");
    expect(ref.speakingVoice).toBe(false);
    expect(ref.referenceMixedIntoTts).toBe(false);
    expect(ref.productionData).toBe(false);
    expect(ref.audioLogged).toBe(false);
  });

  it("speaks Turkish with Antalia when the personal model is missing", () => {
    const clip = personal.speakForAgent({
      agentId: "pusat",
      text: "Merhaba. Ben Pusat.",
      provider: "personal",
      lang: "tr",
    });
    expect(clip.ok).toBe(true);
    expect(clip.audio).toBe(true);
    expect(clip.modelFile).toBe("tr_TR-antalia-medium.onnx");
    expect(clip.provider).toBe("antalia");
    expect(clip.requestedProvider).toBe("personal");
    expect(clip.fallback).toBe(true);
    expect(clip.personalActive).toBe(false);
    expect(clip.modelCreated).toBe(false);
    expect(clip.realPersonalAudio).toBe(false);
    expect(clip.ownVoice).toBe(false);
    expect(clip.mock).toBe(false);
    expect(clip.paid).toBe(false);
    expect(clip.wav.length).toBeGreaterThan(44);
    const probe = personal.probePersonal();
    expect(probe).toMatchObject({
      audio: false,
      wav: null,
      realPersonalAudio: false,
      personalActive: false,
      modelCreated: false,
      mock: false,
      code: "PERSONAL_VOICE_MODEL_NOT_CREATED",
      sentence: personal.PROBE_SENTENCE,
    });
    expect(probe.sentence).toBe("Merhaba Süleyman Bey.\nBen Pusat.\nBuzzard'ın çalışmalarını birlikte sürdürüyoruz.");
  }, 60000);

  it("keeps the orchestrator on Antalia", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    const orch = createOrchestrator({ dbPath: orchDb() });
    const personalRequest = orch.handleRequest({
      text: "müşteri kaydı",
      requester: "suleyman_bey",
      voice: true,
      voiceProvider: "personal",
      idempotencyKey: "personal-voice-1",
    });
    expect(personalRequest.ok).toBe(true);
    expect(personalRequest.spoken[0]).toMatchObject({
      agentId: "banu_hanim",
      audio: true,
      provider: "antalia",
      requestedProvider: "personal",
      personalActive: false,
      modelCreated: false,
      realPersonalAudio: false,
      fallback: true,
      voiceModel: "tr_TR-antalia-medium.onnx",
      network: false,
    });
    const def = createOrchestrator({ dbPath: orchDb() }).handleRequest({
      text: "müşteri notu",
      requester: "suleyman_bey",
      voice: true,
      idempotencyKey: "personal-voice-2",
    });
    expect(def.spoken[0]).toMatchObject({
      provider: "antalia",
      requestedProvider: "antalia",
      personalActive: false,
      realPersonalAudio: false,
      fallback: false,
    });
  }, 60000);
});
