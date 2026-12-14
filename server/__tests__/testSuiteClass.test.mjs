import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { classifyDirectory, classifySource } from "../lib/testing/testSuiteClass.js";
import { assertIsolatedEnv } from "../lib/testing/isolatedTestEnv.js";

describe("package 7 test classification", () => {
  it("keeps live and lock-opening files out of the runnable set", () => {
    const report = classifyDirectory(path.join(process.cwd(), "server/__tests__"));
    expect(report.files).toBeGreaterThan(300);
    const sum = Object.values(report.counts).reduce((total, count) => total + count, 0);
    expect(sum).toBe(report.files);
    expect(report.rows.find((row) => row.file === "liveCutover.test.mjs").group).toBe("LIVE_ENVIRONMENT_TESTS");
    expect(report.rows.find((row) => row.file === "runnerSupervisor.test.mjs").group).toBe("LIVE_ENVIRONMENT_TESTS");
    expect(report.rows.find((row) => row.file === "phase33SalesSafety.test.mjs").group).toBe("SECURITY_AND_LOCK_TESTS");
    expect(report.rows.every((row) => row.group !== "READ_ONLY_TESTS" || row.safeRun === "allowlist-only")).toBe(true);
    expect(report.rows.filter((row) => row.group === "LIVE_ENVIRONMENT_TESTS").every((row) => row.safeRun === "do-not-run")).toBe(true);
  });

  it("refuses a sales opening and a database outside the temp directory", () => {
    expect(assertIsolatedEnv({ BUZZARD_SALES_ENABLED: "0", BUZZARD_DB_PATH: path.join(os.tmpdir(), "buzzard-p7.sqlite") }).catalogWrite).toBe(false);
    expect(() => assertIsolatedEnv({ BUZZARD_SALES_ENABLED: "1" })).toThrow(/SALES_LOCK_REFUSED/);
    expect(() => assertIsolatedEnv({ BUZZARD_DB_PATH: path.join(process.cwd(), "data", "live.sqlite") })).toThrow(/DB_NOT_TEMP/);
    expect(classifySource("example.test.mjs", "it('reads')").group).toBe("READ_ONLY_TESTS");
  });
});
