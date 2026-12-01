import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { openCouncilFloor } = require("../lib/voice/councilFloor.js");

describe("meeting commands", () => {
  it("starts the existing floor from the exact command and then reads the recorded report", () => {
    const dbPath = path.join(mkdtempSync(path.join(os.tmpdir(), "buzzard-meet-")), "orch.sqlite");
    const floor = openCouncilFloor({ topic: "kurmay" });
    expect(floor.join("suleyman_bey").joined).toBe(true);
    const early = floor.converse({ agentId: "pusat", text: "rapor sun", dbPath });
    expect(early).toMatchObject({ ok: false, code: "MEETING_REQUIRED", audio: false, purchased: false });
    expect(floor.snapshot().transcript).toHaveLength(0);

    const started = floor.converse({ agentId: "pusat", text: "toplantıyı başlat", dbPath });
    expect(started).toMatchObject({
      ok: true,
      code: "MEETING_STARTED",
      audio: true,
      purchased: false,
      channel: "meeting",
      digitalHuman: false,
      carrier: false,
      internet: false,
    });
    expect(started.turns).toBe(17);
    const view = floor.snapshot();
    expect(view.transcript.length).toBeGreaterThan(0);
    expect(view.seats.filter((seat) => seat.speech !== true).every((seat) => seat.pose === "idle" && seat.peakJaw === 0)).toBe(true);

    const again = floor.converse({ agentId: "pusat", text: "toplantıyı başlat", dbPath });
    expect(again).toMatchObject({ ok: false, code: "ALREADY_RUN", audio: false });

    const before = floor.snapshot().transcript.length;
    const report = floor.converse({ agentId: "pusat", text: "rapor sun", dbPath });
    expect(report).toMatchObject({
      ok: true,
      code: "REPORT_READ",
      agentId: "pusat",
      audio: true,
      ownVoice: false,
      sharedVoice: true,
      purchased: false,
      digitalHuman: false,
      meetingUntouched: true,
    });
    expect(report.sentence).toContain(String(before));
    expect(floor.snapshot().transcript).toHaveLength(before);
  }, 120000);
});
