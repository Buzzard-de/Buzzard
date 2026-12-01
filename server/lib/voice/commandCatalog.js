/**
 * Turkish commands the orchestrator already classifies, plus the meeting lines.
 * A transcript is accepted only when it is the same command. Nothing is rewritten.
 */
const COMMANDS = Object.freeze([
  { text: "güvenlik durumu", domain: "security" },
  { text: "fiyat kontrol", domain: "price" },
  { text: "stok kontrol", domain: "stock" },
  { text: "rapor sun", domain: "coordination" },
  { text: "toplantıyı başlat", domain: "coordination" },
  { text: "vergi hesabı", domain: "tax" },
  { text: "gümrük kontrol", domain: "customs" },
  { text: "kategori araştır", domain: "research" },
  { text: "marka taslağı", domain: "brand" },
  { text: "kampanya analizi", domain: "campaign" },
  { text: "seo kaydı", domain: "seo" },
  { text: "müşteri durumu", domain: "customer" },
  { text: "satış analizi", domain: "sales" },
  { text: "telefon kaydı", domain: "phone" },
  { text: "yazılım durumu", domain: "software" },
  { text: "yayın taslağı", domain: "publish" },
]);

const GATES = Object.freeze([
  { text: "satın alma", code: "HUMAN_GATE_REQUIRED" },
  { text: "satışı aç", code: "SALES_LOCKED" },
]);

function foldCommand(value) {
  return String(value || "").trim().toLocaleLowerCase("tr-TR").replace(/[.?!]+$/g, "");
}

function acceptHeardCommand(transcript) {
  const heard = foldCommand(transcript);
  return COMMANDS.find((command) => foldCommand(command.text) === heard)?.text || null;
}

function joinedLetters(tokens) {
  return tokens.join("").replaceAll("ı", "i");
}

function heardGate(transcript) {
  const heard = foldCommand(transcript);
  const exact = GATES.find((gate) => foldCommand(gate.text) === heard);
  if (exact) return exact.code;
  const letters = joinedLetters(commandTokens(transcript));
  return GATES.find((gate) => joinedLetters(commandTokens(gate.text)) === letters)?.code || null;
}

const COGNATES = Object.freeze({
  fiat: "fiyat",
  control: "kontrol",
  stock: "stok",
});

const VOWELS = "aeıioöuü";

function commandTokens(value) {
  return foldCommand(value)
    .replace(/['’]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => COGNATES[token] || token);
}

function skeleton(token) {
  return [...token].filter((ch) => !VOWELS.includes(ch)).join("");
}

function suffixOnly(extra) {
  return extra.length > 0 && extra.length <= 3 && [...extra].every((ch) => "aıiuüoöeğ".includes(ch));
}

function tokenFits(heard, expected) {
  if (heard === expected) return true;
  if (heard.length < 4 || expected.length < 4) return false;
  if (expected.startsWith(heard) && suffixOnly(expected.slice(heard.length))) return true;
  if (heard.startsWith(expected) && suffixOnly(heard.slice(expected.length))) return true;
  const heardBones = skeleton(heard);
  const expectedBones = skeleton(expected);
  return heardBones.length >= 3 && heardBones === expectedBones;
}

function samePhrase(heard, expected) {
  if (heard.length !== expected.length || heard.length === 0) return false;
  return heard.every((token, index) => tokenFits(token, expected[index]));
}

function resolveHeardCommand(transcript) {
  const gate = heardGate(transcript);
  if (gate) return { command: null, gate, ambiguous: false };
  const heard = commandTokens(transcript);
  const heardLetters = joinedLetters(heard);
  const hits = COMMANDS.filter((command) => {
    const expected = commandTokens(command.text);
    return heardLetters === joinedLetters(expected) || samePhrase(heard, expected);
  });
  if (hits.length === 1) return { command: hits[0].text, gate: null, ambiguous: false };
  return { command: null, gate: null, ambiguous: hits.length > 1 };
}

module.exports = { COMMANDS, GATES, foldCommand, acceptHeardCommand, heardGate, resolveHeardCommand };
