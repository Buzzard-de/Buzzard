import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { resolveHeardCommand, COMMANDS } = require("../lib/voice/commandCatalog.js");
const { speakNatural, recognizeNatural } = require("../lib/voice/naturalSpeech.js");
const { openCouncilFloor } = require("../lib/voice/councilFloor.js");

const PHRASES = COMMANDS.map((command) => command.text);

function resolved(text) {
  return resolveHeardCommand(text).command;
}

describe("turkish command understanding", () => {
  it("keeps the raw text and accepts only one unambiguous command", () => {
    expect(resolved("Toplantıyı başlat.")).toBe("toplantıyı başlat");
    expect(resolved("Yayın tasla.")).toBe("yayın taslağı");
    expect(resolved("Fiat Control.")).toBe("fiyat kontrol");
    expect(resolved("Stock Control")).toBe("stok kontrol");
    expect(resolved("Vargi hesabı")).toBe("vergi hesabı");
    expect(resolved("Seokay'dı")).toBe("seo kaydı");
    expect(resolved("güvenlik bu mu?")).toBeNull();
    expect(resolved("Fakat kontrol.")).toBeNull();
    expect(resolved("Gümmülük Kontrol")).toBeNull();
    expect(resolved("Market Aslar'ı")).toBeNull();
    expect(resolved("Telefondaydı.")).toBeNull();
    expect(resolved("Sağ ol.")).toBeNull();
    expect(resolved("karga hesabı")).toBeNull();
    expect(resolved("market fiyatları")).toBeNull();
    expect(resolveHeardCommand("satın alma")).toMatchObject({ command: null, gate: "HUMAN_GATE_REQUIRED" });
    expect(resolveHeardCommand("Satin Alma.")).toMatchObject({ command: null, gate: "HUMAN_GATE_REQUIRED" });
    expect(resolveHeardCommand("satışı aç")).toMatchObject({ command: null, gate: "SALES_LOCKED" });
    expect(resolveHeardCommand("Güvenlik buyurumu.").command).toBeNull();
  });

  async function hear(text) {
    await new Promise((resolve) => setImmediate(resolve));
    const said = speakNatural({ text, lang: "tr", agentId: "esat_bey", turkish: true });
    expect(said.modelFile).toBe("tr_TR-antalia-medium.onnx");
    expect(said.ownVoice).toBe(false);
    expect(said.wav.readUInt32LE(24)).toBe(22050);
    expect(said.wav.readUInt16LE(22)).toBe(1);
    const heard = recognizeNatural({ wav: said.wav, lang: "tr", prompt: "" });
    const decision = resolveHeardCommand(heard.transcript);
    return { text, transcript: heard.transcript, raw: heard.raw, replaced: heard.replaced, decision, wav: said.wav };
  }

  it("hears the first Antalia commands without rewriting the transcript", async () => {
    const rows = [];
    for (const text of PHRASES.slice(0, 8)) rows.push(await hear(text));
    expect(rows.every((row) => row.replaced === false && row.raw === row.transcript)).toBe(true);
    expect(rows.every((row) => row.decision.gate === null && (row.decision.command === null || row.decision.command === row.text))).toBe(true);
    const start = rows.find((row) => row.text === "toplantıyı başlat");
    expect(start.decision.command).toBe("toplantıyı başlat");
    expect(start.transcript.toLocaleLowerCase("tr-TR")).toContain("toplantı");
  }, 90000);

  it("rejects an unclear Antalia command before Pusat runs it", async () => {
    const rows = [];
    for (const text of PHRASES.slice(8)) rows.push(await hear(text));
    expect(rows.every((row) => row.replaced === false && row.decision.gate === null && (row.decision.command === null || row.decision.command === row.text))).toBe(true);
    const missed = rows.find((row) => row.decision.command === null);
    expect(missed).toBeTruthy();
    const dbPath = path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-antalia-")), "orch.sqlite");
    const floor = openCouncilFloor({ topic: "kurmay" });
    floor.join("suleyman_bey");
    const refused = floor.converse({ agentId: "esat_bey", wav: missed.wav, dbPath });
    expect(refused.ok).toBe(false);
    expect(refused.purchased).toBe(false);
    expect(refused.heard.transcript).toBe(missed.transcript);
    expect(refused.heard.resolvedCommand == null).toBe(true);
    expect(floor.snapshot().transcript).toHaveLength(0);
  }, 90000);
});
