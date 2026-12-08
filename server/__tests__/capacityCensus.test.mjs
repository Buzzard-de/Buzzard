import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { survey } = require("../lib/workforce/capacityCensus");
const gate = require("../lib/avatar/realismGate");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "data/vat-rate-status.json",
];

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

describe("workforce capacity and realism gate", () => {
  it("counts runnable agents separately and refuses to name a thousand workers", async () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const beforeDefined = workforce.factory.definedCount();
    const report = await survey(workforce);
    expect(report.ok).toBe(true);
    expect(report.counts).toMatchObject({
      mainArmies: 12,
      lanes: 13,
      defined: beforeDefined,
      runnable: beforeDefined,
      active: 0,
      queued: 0,
      expert: 0,
      policyCap: 6,
      nameCap: 500,
    });
    expect(report.counts.defined).toBeGreaterThan(report.counts.policyCap);
    expect(report.host.raised).toBe(false);
    expect(report.host.safe).toBeLessThanOrEqual(report.host.cpus);
    expect(report.host.safe).toBeLessThanOrEqual(6);
    expect(report.host.gpu).toBe(false);
    expect(report.scale).toMatchObject({ code: "SCALE_REFUSED", wanted: 1000, created: 0, definedAfter: beforeDefined });
    expect(workforce.factory.definedCount()).toBe(beforeDefined);
    expect(report.task).toMatchObject({ agentId: "capacity_profile", qa: "PASS", security: "ESAT_PASS" });
    expect(report.task.ms).toBeGreaterThanOrEqual(0);
    expect(report.task.ended).toBeGreaterThanOrEqual(report.task.started);
  });

  it("keeps Pusat unphotoreal and refuses copied council models", () => {
    const realism = gate.pusatRealism(root);
    expect(realism).toMatchObject({
      code: "PHOTOREAL_NOT_ACHIEVED",
      meshes: 44,
      joints: 42,
      photoreal: false,
      digitalHuman: false,
      scannedBody: false,
    });
    expect(realism.morphs).toHaveLength(7);
    expect(realism.clips).toHaveLength(12);
    expect(realism.features.find((item) => item.id === "photoreal-face").status).toBe("BLOCKED");
    expect(realism.features.find((item) => item.id === "lip-sync").status).toBe("PARTIAL");
    const cast = gate.castSlots(root);
    expect(cast.ok).toBe(true);
    expect(cast.members).toHaveLength(4);
    expect(cast.members.every((member) => member.copied === false && member.face === null)).toBe(true);
    const live = gate.liveLadder();
    expect(live).toMatchObject({ liveCall: false, isolated: "FILE_LOOP_PASS", microphoneTest: "NOT_RUN_DEVICE_ABSENT", cameraTest: "NOT_RUN_DEVICE_ABSENT" });
    expect(gate.filmBridge(root)).toMatchObject({ code: "FILM_STUDIO_ABSENT", independent: true, spend: false, published: false, catalogWrite: false });
    expect(gate.schedule()).toMatchObject({ code: "SCHEDULE_NOT_COMPRESSED", agentMultiplier: false });
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
