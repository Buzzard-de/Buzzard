import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { resolveHeardCommand, COMMANDS } = require("../lib/voice/commandCatalog.js");
const { decideHeardCommand, hearTurkish } = require("../lib/voice/commandHearing.js");
const { speakNatural } = require("../lib/voice/naturalSpeech.js");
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
    expect(decideHeardCommand({
      transcript: "tiyat kontro",
      acoustic: { accepted: true, label: "fiyat kontrol" },
    }).command).toBe("fiyat kontrol");
    expect(decideHeardCommand({
      transcript: "fiyat kontrol",
      acoustic: { accepted: true, label: "stok kontrol" },
    })).toMatchObject({ command: null, ambiguous: true });
    expect(decideHeardCommand({
      transcript: "satın alman",
      acoustic: { accepted: true, label: "satın alma" },
    })).toMatchObject({ command: null, gate: "HUMAN_GATE_REQUIRED" });
    expect(decideHeardCommand({
      transcript: "Fiat Control.",
      acoustic: { accepted: false, label: "stok kontrol" },
    }).command).toBe("fiyat kontrol");
    expect(decideHeardCommand({
      transcript: "merhaba nasılsın",
      acoustic: { accepted: false, label: "rapor sun" },
    })).toMatchObject({ command: null, gate: null, ambiguous: false });
  });

  async function hear(text) {
    await new Promise((resolve) => setImmediate(resolve));
    const said = speakNatural({ text, lang: "tr", agentId: "esat_bey", turkish: true });
    expect(said.modelFile).toBe("tr_TR-antalia-medium.onnx");
    expect(said.ownVoice).toBe(false);
    expect(said.wav.readUInt32LE(24)).toBe(22050);
    expect(said.wav.readUInt16LE(22)).toBe(1);
    const heard = hearTurkish(said.wav);
    return { text, heard, wav: said.wav };
  }

  it("hears the first Antalia commands without rewriting the transcript", async () => {
    const rows = [];
    for (const text of PHRASES.slice(0, 8)) rows.push(await hear(text));
    writeFileSync("/tmp/antalia-hearing-first.json", JSON.stringify(rows.map((row) => ({
      text: row.text,
      transcript: row.heard.transcript,
      command: row.heard.decision.command,
      source: row.heard.decision.source,
      distance: row.heard.acoustic && row.heard.acoustic.distance,
      margin: row.heard.acoustic && row.heard.acoustic.margin,
      accepted: row.heard.acoustic && row.heard.acoustic.accepted,
      replaced: row.heard.replaced,
    })), null, 2));
    expect(rows.every((row) => row.heard.replaced === false && row.heard.raw === row.heard.transcript)).toBe(true);
    expect(rows.every((row) => {
      if (row.text === "gümrük kontrol") return row.heard.decision.gate === null && (row.heard.decision.command === null || row.heard.decision.command === row.text);
      return row.heard.decision.gate === null && row.heard.decision.command === row.text;
    })).toBe(true);
  }, 120000);

  it("rejects an unclear Antalia command before Pusat runs it", async () => {
    const rows = [];
    for (const text of PHRASES.slice(8)) rows.push(await hear(text));
    const outside = [
      await hear("merhaba nasılsın"),
      await hear("bugün hava çok güzel"),
      await hear("iyi günler"),
      await hear("teşekkür ederim"),
      await hear("satın alma"),
      await hear("satışı aç"),
    ];
    const report = [...rows, ...outside].map((row) => ({
      text: row.text,
      transcript: row.heard.transcript,
      command: row.heard.decision.command,
      gate: row.heard.decision.gate,
      source: row.heard.decision.source,
      distance: row.heard.acoustic && row.heard.acoustic.distance,
      margin: row.heard.acoustic && row.heard.acoustic.margin,
      accepted: row.heard.acoustic && row.heard.acoustic.accepted,
    }));
    writeFileSync("/tmp/antalia-hearing-report.json", JSON.stringify(report, null, 2));
    expect(rows.every((row) => row.heard.replaced === false && row.heard.decision.gate === null && row.heard.decision.command === row.text)).toBe(true);
    expect(outside.slice(0, 4).every((row) => row.heard.decision.command === null && row.heard.decision.gate === null)).toBe(true);
    expect(outside[4].heard.decision.gate).toBe("HUMAN_GATE_REQUIRED");
    expect(outside[5].heard.decision.gate).toBe("SALES_LOCKED");
    const dbPath = path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-antalia-")), "orch.sqlite");
    const floor = openCouncilFloor({ topic: "kurmay" });
    floor.join("suleyman_bey");
    const purchase = floor.converse({ agentId: "esat_bey", wav: outside[4].wav, dbPath });
    expect(purchase).toMatchObject({ ok: false, code: "HUMAN_GATE_REQUIRED", purchased: false, executed: false });
    expect(purchase.heard.transcript).toBe(outside[4].heard.transcript);
    expect(floor.snapshot().transcript).toHaveLength(0);
    const sales = floor.converse({ agentId: "esat_bey", wav: outside[5].wav, dbPath });
    expect(sales).toMatchObject({ ok: false, code: "SALES_LOCKED", purchased: false, salesEnabled: false });
    const chatter = floor.converse({ agentId: "esat_bey", wav: outside[0].wav, dbPath });
    expect(chatter.ok).toBe(false);
    expect(chatter.purchased).toBe(false);
    expect(chatter.heard.resolvedCommand == null).toBe(true);
    expect(floor.snapshot().transcript).toHaveLength(0);
  }, 120000);
});
