import { createRequire } from "node:module";
import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { inspectSkinned, inspectRoom } = require("../lib/voice/skinnedAvatar.js");
const { presentSpeaker } = require("../lib/voice/meshAvatar.js");
const { memberAssetRegistry } = require("../lib/voice/memberAssets.js");
const { getAgent } = require("../lib/buzzardNative/core/identityRegistry.js");
const body = require("../lib/buzzardNative/engines/digitalBodySession.js");
const { transcribe } = require("../lib/buzzardNative/hearing/sttGate.js");
const { synthesize, inspectReference } = require("../lib/buzzardNative/speech/ttsGate.js");
const { analyzeOfficialVoice, VOICE_ID } = require("../lib/buzzardNative/speech/voiceIdentity.js");
const { verifyOfficialFile, cloneAttempt } = require("../lib/buzzardNative/speech/officialVoiceGuard.js");
const { bindCheck } = require("../../public/pusat/figure.js");

const FOUR = [
  { id: "amelia", role: "brand_ambassador_female", duty: "brand_ambassador_female", voiceId: "amelia_voice_unassigned" },
  { id: "adrian", role: "brand_ambassador_male", duty: "brand_ambassador_male", voiceId: "adrian_voice_unassigned" },
  { id: "mira", role: "ai_influencer_female", duty: "ai_influencer_female", voiceId: "mira_voice_unassigned" },
  { id: "leon", role: "ai_influencer_male", duty: "ai_influencer_male", voiceId: "leon_voice_unassigned" },
];

describe("Pusat group C voice and digital character", () => {
  it("loads the avatar modules", () => {
    expect(typeof inspectSkinned).toBe("function");
    expect(typeof presentSpeaker).toBe("function");
    expect(typeof memberAssetRegistry).toBe("function");
    expect(typeof bindCheck).toBe("function");
    expect(typeof body.openSession).toBe("function");
  });

  it("verifies real media assets and does not invent missing character files", () => {
    expect(statSync("data/models/avatars/pusat.glb").size).toBeGreaterThan(10000);
    expect(statSync("public/council/pusat-office/room.glb").size).toBeGreaterThan(1000);
    expect(statSync("public/council/sinan-bey-official-voice-v1.m4a").size).toBeGreaterThan(1000);
    const human = inspectSkinned("data/models/avatars/pusat.glb");
    const room = inspectRoom("public/council/pusat-office/room.glb");
    expect(human.ok).toBe(true);
    expect(room.ok).toBe(true);
    for (const character of FOUR) {
      expect(existsSync(`public/council/${character.id}.png`)).toBe(false);
      expect(existsSync(`data/models/avatars/${character.id}.glb`)).toBe(false);
    }
    expect(existsSync("data/models/speech/members/amelia.onnx")).toBe(false);
  });

  it("returns BLOCKED when a model file is missing", () => {
    const missing = inspectSkinned("data/models/avatars/missing-character.glb");
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("BLOCKED");
    expect(missing.asset).toBe("ASSET_MISSING");
    const speaker = presentSpeaker({ agentId: "amelia", wav: null, state: "idle" });
    expect(speaker.assetStatus).toBe("BLOCKED_ASSET");
    expect(speaker.is3d).toBe(false);
  });

  it("keeps Amelia, Adrian, Mira, and Leon on separate identities", () => {
    const seen = new Set();
    for (const character of FOUR) {
      const agent = getAgent(character.id);
      const profile = body.profile(character.id);
      expect(agent.agent_id).toBe(character.id);
      expect(agent.role).toBe(character.role);
      expect(agent.voice_profile.voice_profile_id).toBe(`${character.id}_voice_v1`);
      expect(agent.avatar_profile.avatar_profile_id).toBe(`${character.id}_avatar_v1`);
      expect(agent.memory_namespace).toBe(`memory/${character.id}/`);
      expect(profile.agentId).toBe(character.id);
      expect(profile.voiceId).toBe(character.voiceId);
      expect(profile.duty).toBe(character.duty);
      expect(profile.avatar).toBe(`/council/${character.id}.png`);
      seen.add(agent.agent_id);
      seen.add(agent.voice_profile.voice_profile_id);
      seen.add(profile.voiceId);
    }
    expect(seen.size).toBe(12);
    expect(body.openSession({ actorId: "amelia", profileKey: "adrian", lang: "tr" }).code).toBe("PROFILE_FORBIDDEN");
    expect(body.openSession({ actorId: "mira", profileKey: "leon", lang: "tr" }).code).toBe("PROFILE_FORBIDDEN");
  });

  it("verifies the official voice identity against the registered reference", () => {
    const verified = verifyOfficialFile();
    const analysis = analyzeOfficialVoice({ actorId: "sinan_bey" });
    expect(verified.ok).toBe(true);
    expect(verified.sha256).toBe(verified.expected);
    expect(analysis.ok).toBe(true);
    expect(analysis.profile.voiceId).toBe(VOICE_ID);
    expect(analysis.profile.referenceFile).toBe("public/council/sinan-bey-official-voice-v1.m4a");
    expect(analysis.ttsReady).toBe(false);
    expect(analysis.inventedHz).toBe(false);
  });

  it("blocks unauthorized voice use and cloning", () => {
    expect(analyzeOfficialVoice({ actorId: "amelia" }).code).toBe("UNAUTHORIZED_ACTOR");
    expect(analyzeOfficialVoice({ actorId: "mira" }).code).toBe("UNAUTHORIZED_ACTOR");
    expect(cloneAttempt({ actorId: "adrian", requested: true }).code).toBe("UNAUTHORIZED_ACTOR");
    const stolen = synthesize({ agentId: "leon", voiceId: VOICE_ID });
    expect(stolen.ok).toBe(false);
    expect(stolen.code).toBe("UNAUTHORIZED_VOICE");
    expect(stolen.audio).toBe(false);
    expect(stolen.bytes).toBe(0);
    expect(synthesize({ agentId: "sinan_bey", voiceId: VOICE_ID }).code).toBe("CLONE_DENIED");
  });

  it("keeps STT and TTS gates separate", () => {
    const heard = transcribe({ audio: Buffer.from("not-a-real-transcript"), lang: "tr" });
    const spoken = synthesize({ agentId: "amelia", voiceId: "amelia_voice_v1" });
    expect(heard.code).toBe("PROVIDER_ABSENT");
    expect(heard.transcript).toBeNull();
    expect(heard.sttReady).toBe(false);
    expect(spoken.code).toBe("VOICE_REFERENCE_ABSENT");
    expect(spoken.ttsReady).toBe(false);
    expect(spoken.audio).toBe(false);
    expect(heard.code).not.toBe(spoken.code);
  });

  it("reports a missing speech provider without fake audio", () => {
    const reference = inspectReference();
    const spoken = synthesize({ agentId: "sinan_bey", voiceId: VOICE_ID });
    const heard = transcribe({ audio: Buffer.alloc(64), lang: "de" });
    expect(reference.ttsReady).toBe(false);
    expect(spoken.provider).toBeNull();
    expect(spoken.audio).toBe(false);
    expect(spoken.bytes).toBe(0);
    expect(["CLONE_DENIED", "PROVIDER_ABSENT"]).toContain(spoken.code);
    expect(heard.provider).toBeNull();
    expect(heard.code).toBe("PROVIDER_ABSENT");
    expect(body.voiceStatus("amelia").code).toBe("VOICE_REFERENCE_ABSENT");
    expect(body.voiceStatus("amelia").ttsReady).toBe(false);
  });

  it("starts and closes a digital body session without recording or live speech", () => {
    body.clearSessions();
    const opened = body.openSession({ actorId: "pusat", profileKey: "pusat", lang: "tr" });
    expect(opened.ok).toBe(true);
    expect(opened.rendered).toBe(false);
    expect(opened.audio).toBe(false);
    expect(opened.recorded).toBe(false);
    expect(opened.rig.ok).toBe(true);
    const deniedRecord = body.hear(opened.sessionId, { audio: Buffer.alloc(32), record: true });
    expect(deniedRecord.code).toBe("CONSENT_REQUIRED");
    expect(deniedRecord.recorded).toBe(false);
    const heard = body.hear(opened.sessionId, { audio: Buffer.alloc(32) });
    expect(heard.stored).toBe(false);
    expect(heard.recorded).toBe(false);
    const spoken = body.speak(opened.sessionId, { text: "merhaba" });
    expect(spoken.audio).toBe(false);
    expect(spoken.bytes).toBe(0);
    const closed = body.closeSession(opened.sessionId, { actorId: "pusat" });
    expect(closed.ok).toBe(true);
    expect(closed.closed).toBe(true);
    expect(body.session(opened.sessionId)).toBeNull();
    expect(body.openSession({ actorId: "amelia", profileKey: "amelia", lang: "tr" }).code).toBe("BLOCKED");
    body.clearSessions();
  });
});
