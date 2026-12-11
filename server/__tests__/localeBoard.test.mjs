import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { reviewLocaleBoard, meaningTeam, qualityTeam } = require("../lib/workforce/translation/localeBoard");
const { createRunner } = require("../lib/workforce/runtime/runner");
const { createWorkforce } = require("../lib/workforce/index");
const { moduleView, backlogSource } = require("../lib/workforce/runtime/codeGap");
const { classifySeries } = require("../lib/workforce/runtime/killInquiry");
const { LIVE_HOME } = require("../lib/workforce/runtime/autonomyBridge");
const { review } = require("../lib/workforce/autonomy/qa");
const { esatReview } = require("../lib/workforce/departments/securityReview");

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

describe("translation board and runner backlog", () => {
  it("reviews all 30 locales without approving machine text", () => {
    const board = reviewLocaleBoard({
      de: { text: "Ölfilter", status: "ONAYLANDI", patch: { text: "Oil filter" } },
      en: { text: "Oil filter" },
      ar: { text: "فلتر الزيت", rtl: true },
      el: { text: "Oil filter", source: "Ölfilter" },
      lb: { text: "Uelegfilter", autoPass: true },
    });
    expect(board).toMatchObject({ code: "LOCALE_BOARD", locales: 30, model: "MODEL_NOT_INSTALLED", catalogWrite: false, c01Write: false });
    expect(board.findings.find((item) => item.locale === "de")).toMatchObject({ grammar: "APPROVED_UNCHANGED", category: "APPROVED_LOCKED", applied: false });
    expect(board.findings.find((item) => item.locale === "ar").grammar).toBe("SCRIPT_OK");
    expect(board.findings.find((item) => item.locale === "el")).toMatchObject({
      grammar: "GREEK_SCRIPT_REQUIRED",
      meaning: "MODEL_NOT_INSTALLED",
      quality: "MEANING_UNVERIFIED",
      draft: { code: "GREEK_DRAFT", text: "Φίλτρο λαδιού", status: "DRAFT", approved: false, catalogWrite: false },
    });
    expect(meaningTeam().approved).toBe(false);
    expect(qualityTeam({ meaning: "MODEL_NOT_INSTALLED" }).approved).toBe(false);
    expect(board.findings.find((item) => item.locale === "lb").local).toBe("WEAK_LOCALE_NO_AUTO_PASS");
    expect(board.findings.find((item) => item.locale === "tr").grammar).toBe("TRANSLATION_MISSING");
    expect(board.findings.every((item) => item.autoApproved === false)).toBe(true);
    const qa = review({
      producerId: "translator_1",
      reviewerId: "qa_independent",
      result: { tests: [{ name: "unit:locale-board", passed: board.ok === true }], catalogWrite: false },
    });
    const security = esatReview({
      producerId: "translator_1",
      proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false },
    });
    expect(qa.status).toBe("PASS");
    expect(security.code).toBe("ESAT_PASS");
    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });

  it("takes a static backlog task after the plan without touching the live home", () => {
    const home = mkdtempSync(path.join(tmpdir(), "buzzard-backlog-"));
    expect(home.startsWith(LIVE_HOME)).toBe(false);
    writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
      maxConcurrent: 6,
      tasks: [{ planId: "classify", department: "category", dependsOn: [], payload: { categoryId: "cat-05-02", sourceText: "Ölfilter", active: true } }],
    }, null, 2)}\n`);
    writeFileSync(path.join(home, "backlog.json"), `${JSON.stringify({
      tasks: [{
        planId: "locale-board",
        department: "translation",
        dependsOn: [],
        payload: { mode: "script-board", slots: { de: { text: "Ölfilter", status: "ONAYLANDI" }, ar: { text: "فلتر", rtl: true } } },
      }],
    }, null, 2)}\n`);
    const first = createRunner({ home, idlePolls: 1, idlePollMs: 0 }).run();
    expect(first.code).toBe("PLAN_DONE");
    const board = first.items.find((item) => item.planId === "locale-board");
    expect(board.state).toBe("COMPLETED");
    expect(board.code).toBe("LOCALE_BOARD");
    const second = createRunner({ home, idlePolls: 0, idlePollMs: 0 }).run();
    expect(second.code).toBe("PLAN_DONE");
    expect(second.events.filter((event) => event.event === "TASK_STARTED" && event.planId === "locale-board")).toHaveLength(0);
  });

  it("keeps a failed model task from blocking the script board", () => {
    const workforce = createWorkforce();
    workforce.command.submit(workforce.human, {
      department: "translation",
      payload: {
        text: "Ölfilter",
        sourceLocale: "de",
        targetLocale: "en",
        slots: {
          de: { text: "Ölfilter", status: "ONAYLANDI" },
          el: { text: "Oil filter", source: "Ölfilter" },
        },
      },
    });
    const worked = workforce.command.work(workforce.factory.pick("translation"));
    expect(worked.result).toMatchObject({ code: "MODEL_NOT_INSTALLED", performed: false });
    expect(worked.result.proposal.meaningApproved).toBe(false);
    expect(worked.result.proposal.scriptBoard.catalogWrite).toBe(false);
    const greek = worked.result.proposal.scriptBoard.findings.find((item) => item.locale === "el");
    expect(greek.draft).toMatchObject({ status: "DRAFT", approved: false });
    expect(worked.result.proposal.scriptBoard.findings.find((item) => item.locale === "de").grammar).toBe("APPROVED_UNCHANGED");

    const home = mkdtempSync(path.join(tmpdir(), "buzzard-sibling-"));
    writeFileSync(path.join(home, "plan.json"), `${JSON.stringify({
      maxConcurrent: 6,
      tasks: [
        { planId: "model", department: "translation", dependsOn: [], payload: { text: "Ölfilter", sourceLocale: "de", targetLocale: "en" } },
        { planId: "board", department: "translation", dependsOn: [], payload: { mode: "script-board", slots: { ar: { text: "فلتر", rtl: true } } } },
      ],
    })}\n`);
    const run = createRunner({ home, idlePolls: 0 }).run();
    expect(run).toMatchObject({ ok: false, code: "PLAN_SETTLED", failed: ["model"] });
    expect(run.items.find((item) => item.planId === "model")).toMatchObject({ state: "FAILED", code: "MODEL_NOT_INSTALLED" });
    expect(run.items.find((item) => item.planId === "board")).toMatchObject({ state: "COMPLETED", code: "LOCALE_BOARD" });
    expect(path.resolve(home)).not.toBe(LIVE_HOME);
  });

  it("records that a newer file is not inside the running process", () => {
    const started = Date.parse("2026-12-09T06:18:13Z");
    expect(moduleView({ startedAtMs: started, mtimeMs: Date.parse("2026-12-09T06:24:59Z") }).view).toBe("ON_DISK_NOT_IN_PROCESS");
    expect(moduleView({ startedAtMs: started, mtimeMs: Date.parse("2026-12-08T07:02:25Z") }).view).toBe("NOT_EDITED_AFTER_START");
    expect(backlogSource(LIVE_HOME, LIVE_HOME)).toMatchObject({ plan: "plan.json", backlog: "IGNORED_ON_LIVE_HOME", processTouched: false });
    expect(backlogSource("/tmp/buzzard-isolated", LIVE_HOME).backlog).toBe("backlog.json");
  });

  it("does not call the fifth SIGKILL a watchdog stale timeout", () => {
    const series = classifySeries([
      { id: 1, startedAt: "2026-12-07T20:03:36.937Z", killedAt: "2026-12-07T20:03:56.338Z" },
      { id: 5, startedAt: "2026-12-08T19:31:05.938Z", killedAt: "2026-12-09T06:17:58.169Z" },
    ]);
    expect(series.classified[0]).toMatchObject({ code: "SENDER_UNKNOWN", watchdogStalePossible: false, kernel: "NO_KERNEL_LINE", oomEvidenced: false, processTouched: false });
    expect(series.classified[1]).toMatchObject({ code: "SIGKILL_UNPROVEN", watchdogStalePossible: true, oomEvidenced: false, kernel: "NO_KERNEL_LINE" });
    const balloon = classifySeries([{
      startedAt: "2026-12-09T05:37:00.000Z",
      killedAt: "2026-12-09T05:37:42.000Z",
      kernelLines: ["[Wed Dec  9 05:37:42 2026] virtio_balloon virtio0: Out of puff! Can't get 1 pages"],
    }]);
    expect(balloon.classified[0]).toMatchObject({ code: "SENDER_UNKNOWN", kernel: "BALLOON_PRESSURE", oomEvidenced: false });
    const fifth = classifySeries([{
      id: 5,
      startedAt: "2026-12-08T19:31:05.938Z",
      killedAt: "2026-12-09T06:17:58.169Z",
      kernelLines: ["[Wed Dec  9 06:17:54 2026] random: crng reseeded due to virtual machine fork"],
    }]);
    expect(fifth.classified[0]).toMatchObject({ code: "HOST_FORK_NEAR", oomEvidenced: false, watchdogStalePossible: false });
    const oom = classifySeries([{
      startedAt: "2026-12-09T00:00:00.000Z",
      killedAt: "2026-12-09T00:00:30.000Z",
      kernelLines: ["[Wed Dec  9 00:00:30 2026] Out of memory: Killed process 9 (node)"],
    }]);
    expect(oom.classified[0].code).toBe("OOM_KILL");
  });
});
