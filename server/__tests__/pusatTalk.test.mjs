import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { classifyRequest } = require("../lib/pusat/orchestrator.js");
const { speakForAgent } = require("../lib/voice/personalVoice.js");
const { normalizeBrandHearing } = require("../lib/voice/naturalSpeech.js");
const { talkTurn, TALK_DB } = require("../lib/pusat/talk.js");

const SENTENCE = "Pusat, merhaba. Buzzard'ın mevcut durumunu bana anlat.";

describe("Pusat push-to-talk", () => {
  it("sends a status greeting to Pusat through the real classifier", () => {
    expect(classifyRequest(SENTENCE)).toMatchObject({ ok: true, domain: "coordination" });
    expect(classifyRequest("buzzard fiyatı ne").domain).toBe("price");
    expect(classifyRequest("satın al buzzard").code).toBe("HUMAN_GATE_REQUIRED");
    expect(classifyRequest("satış kilidini aç")).toMatchObject({ code: "SALES_LOCKED" });
  });

  it("restores the Buzzard brand when Turkish speech drops one z", () => {
    const heard = normalizeBrandHearing("Pusat merhaba. Buzardın ne vücutluğumunu bana anlat.");
    expect(heard.normalized).toBe(true);
    expect(heard.text).toMatch(/buzzard/i);
    expect(heard.text).toContain("ne vücutluğumunu");
    expect(heard.original).toBe("Pusat merhaba. Buzardın ne vücutluğumunu bana anlat.");
    expect(normalizeBrandHearing("Pusat, merhaba. Buzzard'ın mevcut durumunu bana anlat.").normalized).toBe(false);
    expect(normalizeBrandHearing("alışveriş listesi").text).toBe("alışveriş listesi");
  });

  it("normalizes a split Buzzard hearing and keeps the following word", () => {
    const heard = normalizeBrandHearing("Bu Zardın Geriçut durumunu bana anlat.");
    expect(heard.normalized).toBe(true);
    expect(heard.text).toBe("Buzzardın Geriçut durumunu bana anlat.");
    expect(heard.text).toMatch(/buzzard/i);
    expect(heard.text).toContain("Geriçut");
    expect(normalizeBrandHearing("Büzardın durumu").text).toBe("Buzzardın durumu");
    expect(normalizeBrandHearing("buzard fiyat").text).toBe("buzzard fiyat");
    expect(normalizeBrandHearing("Bu Zard'ın kaydı").text).toBe("Buzzard'ın kaydı");
  });

  it("does not rewrite ordinary Turkish or an unrelated word into Buzzard", () => {
    const sentences = [
      "Geriçut durumunu bana anlat.",
      "alışveriş listesi",
      "Bu zarif kumaş",
      "Pazar durumunu anlat",
      "buz dolabı soğuk",
      "Bu zarda kalan iz",
    ];
    for (const sentence of sentences) {
      const heard = normalizeBrandHearing(sentence);
      expect(heard.normalized, sentence).toBe(false);
      expect(heard.text, sentence).toBe(sentence);
      expect(heard.text, sentence).not.toMatch(/buzzard/i);
    }
  });

  it("refuses a turn that has no microphone audio", () => {
    const result = talkTurn({ wav: Buffer.from("not-audio") });
    expect(result).toMatchObject({ ok: false, code: "AUDIO_REQUIRED", transcript: null, audio: false, paid: false });
  });

  it("hears Antalia speech, asks Pusat, and speaks the answer with Antalia", () => {
    const prompt = speakForAgent({ text: SENTENCE, agentId: "pusat", provider: "antalia", lang: "tr" });
    expect(prompt.ok).toBe(true);
    expect(prompt.modelFile).toBe("tr_TR-antalia-medium.onnx");
    const turn = talkTurn({ wav: prompt.wav });
    expect(turn.transcript, "whisper transcript").toMatch(/buzzard/i);
    expect(turn.domain).toBe("coordination");
    expect(turn.orchestratorOk).toBe(true);
    expect(turn.from).toBe("pusat");
    expect(turn.answer).toMatch(/Satış kilidi kapalı/);
    expect(turn.answer).toMatch(/tamamlanan/);
    expect(turn.ok).toBe(true);
    expect(turn.audio).toBe(true);
    expect(turn.bytes).toBeGreaterThan(44);
    expect(turn.wav.length).toBeGreaterThan(44);
    expect(turn.voiceModel).toBe("tr_TR-antalia-medium.onnx");
    expect(turn.provider).toBe("antalia");
    expect(turn.personalActive).toBe(false);
    expect(turn.realPersonalAudio).toBe(false);
    expect(turn.paid).toBe(false);
    expect(turn.externalTransfer).toBe(false);
    expect(turn.dbPath).not.toContain("buzzard.db");
    expect(turn.dbPath).toBe(TALK_DB);
  }, 90000);
});
