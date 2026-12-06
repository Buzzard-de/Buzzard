import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  openLocalVoiceSession,
  hearLocalUtterance,
  interruptLocalSession,
  handoffLocalSession,
  failLocalSession,
  closeLocalSession,
  clearVoiceState,
} = require("../lib/voice/liveVoiceGate.js");

afterEach(() => clearVoiceState());

describe("local voice session", () => {
  it("keeps a German loopback session without a call or audio", () => {
    const session = openLocalVoiceSession({ locale: "de", actorId: "pusat" });
    expect(session.ok).toBe(true);
    expect(session.state).toBe("LISTENING");
    expect(session.callPlaced).toBe(false);
    expect(session.providerCalled).toBe(false);
    expect(session.stt.code).toBe("STT_NOT_CONFIGURED");
    expect(session.tts.audio).toBeNull();
    expect(session.signal).toMatchObject({ ok: true, liveMedia: false });
    expect(session.recording.storedAudio).toBe(false);

    const heard = hearLocalUtterance(session.sessionId, "Siparis durumu");
    expect(heard).toMatchObject({
      code: "UTTERANCE_SIMULATED",
      transcript: "Siparis durumu",
      audio: null,
      tts: "TTS_NOT_CONFIGURED",
      assigneeId: "customer_ai",
      callPlaced: false,
    });
    expect(interruptLocalSession(session.sessionId)).toMatchObject({ code: "INTERRUPTED", state: "LISTENING" });
    expect(handoffLocalSession(session.sessionId)).toMatchObject({ code: "HANDOFF_WAITING", connected: false, callPlaced: false });
    const closed = closeLocalSession(session.sessionId);
    expect(closed).toMatchObject({ code: "CLOSED", storedAudio: false });
    expect(closed.turns).toBe(3);
    expect(hearLocalUtterance(session.sessionId, "tekrar").code).toBe("SESSION_CLOSED");
  });

  it("refuses a live call, an unknown language, and a dropped room", () => {
    expect(openLocalVoiceSession({ locale: "de", taskKind: "voice_call" }).code).toBe("live_voice_not_verified");
    expect(openLocalVoiceSession({ locale: "fr" }).code).toBe("LOCALE_UNSUPPORTED");
    const session = openLocalVoiceSession({ locale: "ar" });
    expect(session.locale).toBe("ar");
    expect(failLocalSession(session.sessionId)).toMatchObject({ code: "DISCONNECTED", state: "FAILED", callPlaced: false });
    expect(closeLocalSession("missing").code).toBe("SESSION_NOT_FOUND");
  });
});
