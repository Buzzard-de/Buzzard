/**
 * Short Turkish command hearing.
 * Zipformer writes its own transcript and that string is kept.
 * The Antalia ear only names a catalog phrase when one exemplar is clearly closer
 * than every other phrase. The two answers are combined in decideHeardCommand.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { withHeavyProcess } = require("../buzzardNative/thinking/localProcessLock");
const { COMMANDS, GATES, acceptHeardCommand, resolveHeardCommand } = require("./commandCatalog");

const PHRASES = Object.freeze([...COMMANDS.map((command) => command.text), ...GATES.map((gate) => gate.text)]);
const GATES_BY_TEXT = Object.freeze(Object.fromEntries(GATES.map((gate) => [gate.text, gate.code])));

function speechDir() {
  return path.join(process.cwd(), "data", "models", "speech");
}

function modelDir() {
  return path.join(speechDir(), "stt-tr-zipformer");
}

function earFile() {
  return path.join(speechDir(), "antalia-command-ear", "ear-v2.npz");
}

function scriptFile() {
  return path.join(__dirname, "turkishHearing.py");
}

function decideHeardCommand({ transcript, acoustic } = {}) {
  const text = resolveHeardCommand(transcript);
  const exact = acceptHeardCommand(transcript);
  const acousticLabel = acoustic && acoustic.accepted === true ? acoustic.label : null;
  const acousticGate = GATES_BY_TEXT[acousticLabel] || null;
  const acousticCommand = acousticGate ? null : acousticLabel;
  if (text.gate) return { command: null, gate: text.gate, ambiguous: false, source: "text" };
  if (exact) {
    if (acousticCommand && acousticCommand !== exact) return { command: null, gate: null, ambiguous: true, source: "conflict" };
    return { command: exact, gate: null, ambiguous: false, source: "text" };
  }
  if (text.command) {
    if (acousticCommand && acousticCommand !== text.command) return { command: null, gate: null, ambiguous: true, source: "conflict" };
    return { command: text.command, gate: null, ambiguous: false, source: "text" };
  }
  if (acousticGate) return { command: null, gate: acousticGate, ambiguous: false, source: "acoustic" };
  if (acousticCommand) return { command: acousticCommand, gate: null, ambiguous: false, source: "acoustic" };
  if (text.ambiguous) return { command: null, gate: null, ambiguous: true, source: "text" };
  return { command: null, gate: null, ambiguous: false, source: "none" };
}

function ensureHotwords() {
  const file = path.join(modelDir(), "hotwords.txt");
  const body = `${PHRASES.join("\n")}\n`;
  if (!fs.existsSync(modelDir())) return false;
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== body) fs.writeFileSync(file, body);
  return true;
}

function runHearing(args) {
  return withHeavyProcess(() => spawnSync("python3", [scriptFile(), ...args], {
    encoding: "utf8",
    timeout: 60000,
  }));
}

function ensureEar() {
  if (fs.existsSync(earFile())) return { ok: true, cached: true };
  const { speakNatural } = require("./naturalSpeech");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-ear-"));
  const manifest = [];
  for (const text of PHRASES) {
    for (const noiseScale of [0, 0.2]) {
      const said = speakNatural({ text, lang: "tr", agentId: "esat_bey", turkish: true, noiseScale });
      if (!said.ok || !said.wav) return { ok: false, code: said.code || "TTS_FAILED" };
      const file = path.join(dir, `${manifest.length}.wav`);
      fs.writeFileSync(file, said.wav);
      manifest.push({ text, file });
    }
  }
  const manifestPath = path.join(dir, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  fs.mkdirSync(path.dirname(earFile()), { recursive: true });
  const ran = runHearing(["build", manifestPath, earFile()]);
  if (ran.status !== 0 || !fs.existsSync(earFile())) {
    return { ok: false, code: "EAR_BUILD_FAILED" };
  }
  return { ok: true, cached: false };
}

function hearTurkish(wav) {
  const empty = {
    ok: false,
    transcript: null,
    raw: null,
    replaced: false,
    paid: false,
    hostedProvider: null,
    model: null,
    acoustic: null,
    decision: { command: null, gate: null, ambiguous: false, source: "none" },
  };
  if (!Buffer.isBuffer(wav) || wav.length < 44) return { ...empty, code: "AUDIO_REQUIRED" };
  const ear = ensureEar();
  if (!ear.ok) return { ...empty, code: ear.code };
  ensureHotwords();
  const file = path.join(os.tmpdir(), `buzzard-hear-${process.pid}-${Date.now()}.wav`);
  fs.writeFileSync(file, wav);
  const ran = runHearing(["hear", file, earFile(), modelDir()]);
  fs.unlinkSync(file);
  let body = null;
  try {
    body = JSON.parse(String(ran.stdout || "").trim().split(/\n/).pop());
  } catch {
    body = null;
  }
  if (ran.status !== 0 || !body) return { ...empty, code: "STT_FAILED" };
  const transcript = body.transcript == null ? null : String(body.transcript);
  const decision = decideHeardCommand({ transcript, acoustic: body.acoustic });
  const recognized = Boolean(decision.command || decision.gate);
  return {
    ok: recognized || Boolean(transcript),
    code: body.modelPresent ? "ZIPFORMER_STT" : "STT_MODEL_MISSING",
    transcript,
    raw: transcript,
    replaced: false,
    paid: false,
    hostedProvider: null,
    model: body.model,
    modelPresent: body.modelPresent === true,
    acoustic: body.acoustic,
    decision,
    earCached: ear.cached === true,
  };
}

module.exports = { PHRASES, decideHeardCommand, ensureEar, hearTurkish, modelDir, earFile };
