import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { elsterDryBlocked } = require("../lib/platform/phase16TaxCompliance.js");
const { submitElster } = require("../lib/commerce/germanyTaxPath.js");

const BLOCKED = Object.freeze({
  ok: false,
  live: false,
  filed: false,
  code: "ELSTER_BLOCKED",
});

function changed(patch) {
  return { ...BLOCKED, ...patch };
}

describe("Phase 16.2 ELSTER dry-run", () => {
  it("passes only when the local refusal is blocked on every field", () => {
    const calls = [];
    const original = globalThis.fetch;
    globalThis.fetch = (...args) => {
      calls.push(args);
      throw new Error("network");
    };
    try {
      const elster = submitElster({ period: "2026-11", dryRun: true });
      expect(elsterDryBlocked(elster)).toBe(true);
      expect(elster.ok).toBe(false);
      expect(elster.live).toBe(false);
      expect(elster.filed).toBe(false);
      expect(elster.code).toBe("ELSTER_BLOCKED");
      expect(elster.filed === true).toBe(false);
      expect(elster.live === true).toBe(false);
      expect(calls).toEqual([]);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("rejects a result when ok is not false", () => {
    expect(elsterDryBlocked(changed({ ok: true }))).toBe(false);
    expect(elsterDryBlocked(changed({ ok: "false" }))).toBe(false);
    const missing = { ...BLOCKED };
    delete missing.ok;
    expect(elsterDryBlocked(missing)).toBe(false);
  });

  it("rejects a result when live is not false", () => {
    expect(elsterDryBlocked(changed({ live: true }))).toBe(false);
    expect(elsterDryBlocked(changed({ live: "false" }))).toBe(false);
    const missing = { ...BLOCKED };
    delete missing.live;
    expect(elsterDryBlocked(missing)).toBe(false);
  });

  it("rejects a result when filed is not false", () => {
    expect(elsterDryBlocked(changed({ filed: true }))).toBe(false);
    expect(elsterDryBlocked(changed({ filed: 0 }))).toBe(false);
    const missing = { ...BLOCKED };
    delete missing.filed;
    expect(elsterDryBlocked(missing)).toBe(false);
  });

  it("rejects a result when the code is not ELSTER_BLOCKED", () => {
    expect(elsterDryBlocked(changed({ code: "ELSTER_FILED" }))).toBe(false);
    expect(elsterDryBlocked(changed({ code: "elster_blocked" }))).toBe(false);
    expect(elsterDryBlocked(changed({ code: "" }))).toBe(false);
    const missing = { ...BLOCKED };
    delete missing.code;
    expect(elsterDryBlocked(missing)).toBe(false);
  });

  it("rejects an empty or missing result", () => {
    expect(elsterDryBlocked(null)).toBe(false);
    expect(elsterDryBlocked(undefined)).toBe(false);
    expect(elsterDryBlocked({})).toBe(false);
  });
});
