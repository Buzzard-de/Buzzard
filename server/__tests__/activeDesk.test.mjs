import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { runActiveDesk } = require("../lib/workforce/activeDesk");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { ARMIES } = require("../lib/comms/centralHub");

const root = path.resolve(import.meta.dirname, "../..");
const livePids = [2113478, 2113730, 2118777];

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error && error.code === "EPERM";
  }
}

describe("active desk at the measured cap", () => {
  it("drains the three existing waves without inventing a fourth", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const filmDir = mkdtempSync(path.join(tmpdir(), "buzzard-slate-"));
    const before = workforce.factory.definedCount();
    const report = runActiveDesk(workforce, { root, waveCap: 4, filmDir });
    expect(report.ok).toBe(true);
    expect(report.code).toBe("DESK_DRAINED");
    expect(report.drained.policyCap).toBe(6);
    expect(report.parallel).toBeGreaterThan(1);
    expect(report.parallel).toBeLessThanOrEqual(4);
    expect(report.counts.active).toBe(0);
    expect(report.counts.defined).toBe(before);
    expect(workforce.factory.definedCount()).toBe(before);
    expect(report.queued).toEqual([]);
    for (const army of ARMIES) {
      expect(report.counts.rows[army]).toMatchObject({ completedTasks: 3, active: 0 });
      expect(report.counts.rows[army].waiting).toBe(report.counts.rows[army].runnable);
    }
    expect(report.counts.rows.translation.completedTasks).toBe(1);
    expect(report.cursor).toMatchObject({ code: "ACCEPTED", networkConnected: false });
    expect(report.chatgpt).toMatchObject({ code: "BLOCKED_EXTERNAL_DEPENDENCY", networkConnected: false, backgroundSession: false });
    expect(report.whatsapp).toMatchObject({ code: "WHATSAPP_SEND_DENIED", sent: false, state: "UNSENT" });
    expect(report.film).toMatchObject({
      code: "LOCAL_SLATE",
      rendered: true,
      charactersComposited: false,
      voiceover: "LOCAL_ESPEAK",
      music: "LOCAL_TONE",
      edit: "LOCAL_FFMPEG",
      spend: false,
    });
    expect(report.film.blocked).toEqual(["amelia", "adrian", "mira", "leon"]);
    expect(report.review).toMatchObject({ qa: "PASS", security: "ESAT_PASS" });
    expect(report.liveRunner).toBe(false);
    expect(filmDir.startsWith(LIVE_HOME)).toBe(false);
    for (const pid of livePids) expect(alive(pid)).toBe(true);
  });
});
