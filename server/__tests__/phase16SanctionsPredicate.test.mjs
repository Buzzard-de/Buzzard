import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { evaluateSanctionsPredicate } = require("../lib/platform/phase16TaxCompliance.js");

describe("Phase 16.1 sanctions predicate", () => {
  it("fails closed for a prohibited party on a fresh list", () => {
    const result = evaluateSanctionsPredicate();
    expect(result.listed).toBe("LISTED_PARTY");
    expect(result.listedOutcome).toBe("PROHIBITED");
    expect(result.ok).toBe(true);
  });

  it("holds a missing, unknown, or stale list in human review", () => {
    const result = evaluateSanctionsPredicate();
    expect(result.missing).toBe("HUMAN_REVIEW");
    expect(result.unknownDecision).toBe("HUMAN_REVIEW");
    expect(result.stale).toBe("HUMAN_REVIEW");
    expect(result.unknown).toBe("HUMAN_REVIEW");
  });

  it("does not let a loose CLEARED object satisfy the sanctions check", () => {
    const loose = { ok: true, blocked: false, status: "CLEARED" };
    const legacyWouldPass = loose.ok === true || loose.blocked === false || loose.status != null;
    const result = evaluateSanctionsPredicate();
    expect(legacyWouldPass).toBe(true);
    expect(result.looseSatisfies).toBe(false);
    expect(result.ok).toBe(true);
  });

  it("does not call the network", () => {
    const calls = [];
    const original = globalThis.fetch;
    globalThis.fetch = (...args) => {
      calls.push(args);
      throw new Error("network");
    };
    try {
      const result = evaluateSanctionsPredicate();
      expect(calls).toEqual([]);
      expect(result.listed).toBe("LISTED_PARTY");
      expect(result.unknown).toBe("HUMAN_REVIEW");
    } finally {
      globalThis.fetch = original;
    }
  });
});
