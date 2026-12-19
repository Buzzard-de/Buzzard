/**
 * One digital_body runtime for every council profile.
 * Sessions and voice bindings live here. A missing provider does not speak or draw.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { VOICE_ID, analyzeOfficialVoice } = require("../speech/voiceIdentity");

const LANGUAGES = Object.freeze(["tr", "de", "en", "ar"]);
const VISUAL = Object.freeze([
  "lip_sync",
  "expression",
  "eyes_head",
  "arms",
  "full_body",
  "walk_sit",
  "objects",
  "wardrobe",
]);

const PROFILES = Object.freeze({
  pusat: Object.freeze({
    agentId: "pusat",
    avatar: "/council/pusat-body.png",
    portrait: "/council/pusat.png",
    body: "data/models/avatars/pusat.glb",
    office: "/council/pusat-office/desk.png",
    officeSheet: "/council/pusat-office/sheet.png",
    room: "public/council/pusat-office/room.glb",
    voiceId: "pusat_voice_unassigned",
    personality: "coordinator_neutral",
    behavior: "routes_only",
    duty: "orchestrator",
  }),
  sinan: Object.freeze({
    agentId: "sinan_bey",
    avatar: "/council/sinan-bey.png",
    voiceId: VOICE_ID,
    personality: "serious_calm_professional",
    behavior: "reports_architecture",
    duty: "chief_software_architect",
  }),
  esat: Object.freeze({
    agentId: "esat_bey",
    avatar: "/council/esat-bey.png",
    voiceId: "esat_bey_voice_unassigned",
    personality: "defense_precise",
    behavior: "checks_boundaries",
    duty: "defense",
  }),
  dogu: Object.freeze({
    agentId: "dogu_bey",
    avatar: "/council/dogu-bey.png",
    voiceId: "dogu_bey_voice_unassigned",
    personality: "research_cautious",
    behavior: "marks_unverified",
    duty: "research",
  }),
  mira: Object.freeze({
    agentId: "mira",
    avatar: "/council/mira.png",
    voiceId: "mira_voice_unassigned",
    personality: "social_story_female",
    behavior: "content_planning_only",
    duty: "ai_influencer_female",
  }),
  leon: Object.freeze({
    agentId: "leon",
    avatar: "/council/leon.png",
    voiceId: "leon_voice_unassigned",
    personality: "social_promo_male",
    behavior: "content_planning_only",
    duty: "ai_influencer_male",
  }),
  amelia: Object.freeze({
    agentId: "amelia",
    avatar: "/council/amelia.png",
    voiceId: "amelia_voice_unassigned",
    personality: "brand_welcome_female",
    behavior: "brand_communication_only",
    duty: "brand_ambassador_female",
  }),
  adrian: Object.freeze({
    agentId: "adrian",
    avatar: "/council/adrian.png",
    voiceId: "adrian_voice_unassigned",
    personality: "brand_promo_male",
    behavior: "brand_communication_only",
    duty: "brand_ambassador_male",
  }),
});

function diskPath(rel) {
  if (!rel) return null;
  const clean = String(rel).replace(/^\//, "");
  if (clean.startsWith("council/")) return path.join(process.cwd(), "public", clean);
  return path.join(process.cwd(), clean);
}

function assetState(who) {
  const avatarFile = diskPath(who.avatar);
  const bodyFile = who.body ? diskPath(who.body) : null;
  const avatarPresent = Boolean(avatarFile && fs.existsSync(avatarFile) && fs.statSync(avatarFile).size > 0);
  const bodyPresent = bodyFile ? fs.existsSync(bodyFile) && fs.statSync(bodyFile).size > 0 : false;
  if (who.body && !bodyPresent) {
    return { ok: false, code: "BLOCKED", asset: "ASSET_MISSING", avatarPresent, bodyPresent: false };
  }
  if (!avatarPresent && !bodyPresent) {
    return { ok: false, code: "BLOCKED", asset: "ASSET_MISSING", avatarPresent: false, bodyPresent: false };
  }
  return { ok: true, code: "ASSET_PRESENT", asset: bodyPresent ? "PARTIAL" : "PORTRAIT_ONLY", avatarPresent, bodyPresent };
}

const sessions = new Map();

function profile(key) {
  return PROFILES[key] || null;
}

function voiceStatus(key) {
  const who = profile(key);
  if (!who) return { ok: false, code: "PROFILE_UNKNOWN", ready: false, ttsReady: false };
  if (who.agentId !== "sinan_bey") {
    return { ok: true, ready: false, ttsReady: false, filePresent: false, voiceId: who.voiceId, code: "VOICE_REFERENCE_ABSENT", naturalSpeech: false };
  }
  const analysis = analyzeOfficialVoice({ actorId: "sinan_bey" });
  return {
    ok: true,
    ready: false,
    ttsReady: false,
    naturalSpeech: false,
    voiceId: VOICE_ID,
    filePresent: analysis.code !== "MISSING_REFERENCE_AUDIO",
    code: analysis.code || "VOICE_NOT_READY",
  };
}

function callProvider(capability, fn) {
  if (typeof fn !== "function") {
    return { ok: false, code: "PROVIDER_ABSENT", capability, ran: false, rendered: false, audio: false, bytes: 0, sessionAlive: true, fake: false };
  }
  try {
    const result = fn();
    return { ok: result?.ok === true, code: result?.code || "PROVIDER_RESULT", capability, ran: result?.ran === true, rendered: false, audio: false, bytes: 0, sessionAlive: true, fake: false };
  } catch {
    return { ok: false, code: "PROVIDER_FAULT", capability, ran: false, rendered: false, audio: false, bytes: 0, sessionAlive: true, fake: false };
  }
}

function openSession({ actorId, profileKey, lang = "tr" } = {}) {
  const who = profile(profileKey);
  if (!who) return { ok: false, code: "PROFILE_UNKNOWN", audio: false };
  if (!LANGUAGES.includes(lang)) return { ok: false, code: "LANGUAGE_SLOT_UNKNOWN", audio: false, rendered: false };
  if (actorId !== "pusat" && actorId !== who.agentId) return { ok: false, code: "PROFILE_FORBIDDEN", audio: false };
  const assets = assetState(who);
  if (!assets.ok) {
    return {
      ok: false,
      code: "BLOCKED",
      asset: "ASSET_MISSING",
      agentId: who.agentId,
      voiceId: who.voiceId,
      audio: false,
      rendered: false,
      recorded: false,
    };
  }
  const id = `body_${crypto.randomBytes(6).toString("hex")}`;
  const row = {
    id,
    profileKey,
    agentId: who.agentId,
    avatar: who.avatar,
    portrait: who.portrait || null,
    body: who.body || null,
    office: who.office || null,
    officeSheet: who.officeSheet || null,
    room: who.room || null,
    voiceId: who.voiceId,
    lang,
    state: "open",
    engine: "digital_body",
  };
  sessions.set(id, row);
  let rig = null;
  let room = null;
  if (who.body && who.room) {
    try {
      const { inspectSkinned, inspectRoom } = require("../../voice/skinnedAvatar");
      rig = inspectSkinned(who.body);
      room = inspectRoom(who.room);
    } catch {
      rig = { ok: false, code: "AVATAR_LOAD_FAILED" };
      room = { ok: false, code: "ROOM_LOAD_FAILED" };
    }
  }
  const result = { ok: true, sessionId: id, engine: "digital_body", agentId: who.agentId, voiceId: who.voiceId, avatar: who.avatar, portrait: who.portrait || null, body: who.body || null, office: who.office || null, officeSheet: who.officeSheet || null, room: who.room || null, lang, audio: false, rendered: false, recorded: false, asset: assets.asset };
  if (rig) result.rig = rig;
  if (room) result.roomScene = room;
  return result;
}

function session(id) {
  return sessions.get(id) || null;
}

function speak(sessionId, { text } = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN", audio: false };
  if (row.state === "interrupted") return { ok: false, code: "SESSION_INTERRUPTED", audio: false, voiceId: row.voiceId };
  if (row.state === "error") return { ok: false, code: "SESSION_ERROR", audio: false, voiceId: row.voiceId };
  const said = require("../speech/ttsGate").synthesize({ agentId: row.agentId, voiceId: row.voiceId });
  return { ...said, voiceId: row.voiceId, agentId: row.agentId, lang: row.lang, textAccepted: typeof text === "string", audio: false, bytes: 0 };
}

function hear(sessionId, input = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN", transcript: null };
  if (row.state === "interrupted") return { ok: false, code: "SESSION_INTERRUPTED", transcript: null };
  if (input.record === true && input.consent !== true) {
    return { ok: false, code: "CONSENT_REQUIRED", transcript: null, stored: false, recorded: false, agentId: row.agentId };
  }
  const heard = require("../hearing/sttGate").transcribe({ audio: input.audio, lang: input.lang || row.lang, timeoutMs: input.timeoutMs });
  return { ...heard, transcript: null, lang: input.lang || row.lang, agentId: row.agentId, stored: false, recorded: false };
}

function closeSession(sessionId, { actorId } = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN", closed: false };
  if (actorId && actorId !== "pusat" && actorId !== row.agentId) return { ok: false, code: "PROFILE_FORBIDDEN", closed: false };
  row.state = "closed";
  sessions.delete(sessionId);
  return { ok: true, code: "CLOSED", closed: true, sessionId, audio: false, recorded: false };
}

function interrupt(sessionId, { actorId } = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN" };
  if (actorId !== "pusat" && actorId !== row.agentId) return { ok: false, code: "PROFILE_FORBIDDEN", state: row.state };
  row.state = "interrupted";
  return { ok: true, code: "INTERRUPTED", state: row.state, audio: false };
}

function restart(sessionId, { actorId } = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN" };
  if (actorId !== "pusat" && actorId !== row.agentId) return { ok: false, code: "PROFILE_FORBIDDEN", state: row.state };
  row.state = "open";
  return { ok: true, code: "RESTARTED", state: row.state, audio: false, voiceId: row.voiceId };
}

function changeProfile(sessionId, { actorId, nextKey, confirm = null } = {}) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN", changed: false };
  const before = row.voiceId;
  if (actorId !== "pusat" || confirm !== "PROFILE_CHANGE") {
    return { ok: false, code: "PROFILE_CHANGE_FORBIDDEN", changed: false, voiceId: before };
  }
  const next = profile(nextKey);
  if (!next) return { ok: false, code: "PROFILE_UNKNOWN", changed: false, voiceId: before };
  row.profileKey = nextKey;
  row.agentId = next.agentId;
  row.avatar = next.avatar;
  row.voiceId = next.voiceId;
  return { ok: true, code: "PROFILE_CHANGED", changed: true, agentId: row.agentId, voiceId: row.voiceId, previousVoiceId: before };
}

function animate(sessionId, capability) {
  const row = session(sessionId);
  if (!row) return { ok: false, code: "SESSION_UNKNOWN", rendered: false };
  if (!VISUAL.includes(capability)) return { ok: false, code: "CAPABILITY_UNKNOWN", rendered: false };
  return { ...callProvider(capability, null), agentId: row.agentId, cssIsNotABody: true, rendered: false };
}

function pusatRoute({ actorId, profileKey, lang = "tr", text = "", audio = null } = {}) {
  if (actorId !== "pusat") return { ok: false, code: "ORCHESTRATOR_REQUIRED", spoke: false, routed: false };
  const steps = [{ step: "capture", code: audio == null ? "PROVIDER_ABSENT" : "AUDIO_PRESENT" }];
  const opened = openSession({ actorId, profileKey, lang });
  if (!opened.ok) return { ...opened, spoke: false, routed: false, steps };
  const heard = hear(opened.sessionId, { audio, lang });
  steps.push({ step: "stt", code: heard.code });
  steps.push({ step: "select", agentId: opened.agentId });
  const said = speak(opened.sessionId, { text });
  steps.push({ step: "tts", code: said.code, bytes: said.bytes || 0 });
  const spoke = said.audio === true && Number(said.bytes) > 0;
  return { ok: true, routed: true, spoke, audio: false, sessionId: opened.sessionId, voiceId: said.voiceId, speech: said.code, steps };
}

function clearSessions() {
  sessions.clear();
}

module.exports = {
  LANGUAGES,
  VISUAL,
  PROFILES,
  profile,
  voiceStatus,
  callProvider,
  openSession,
  session,
  speak,
  hear,
  closeSession,
  interrupt,
  restart,
  changeProfile,
  animate,
  pusatRoute,
  clearSessions,
};
