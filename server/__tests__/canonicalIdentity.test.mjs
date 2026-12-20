import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const registry = require("../lib/identity/canonicalRegistry.js");

describe("canonical AI identity registry", () => {
  it("lists exactly 31 named systems", () => {
    expect(registry.CANONICAL_IDS).toHaveLength(31);
    expect(new Set(registry.CANONICAL_IDS).size).toBe(31);
  });

  it("resolves aliases without merging preserved council extras", () => {
    expect(registry.resolveCanonical("price_ai")).toMatchObject({
      ok: true,
      canonicalId: "pricing_ai",
      alias: true,
      identitiesMerged: false,
    });
    expect(registry.resolveCanonical("customs_ai").canonicalId).toBe("tuncay_bey");
    expect(registry.resolveCanonical("finance_ai")).toMatchObject({
      ok: true,
      canonicalId: "finance_ai",
      preservedExtra: true,
    });
    expect(registry.resolveCanonical("nedim_bey").canonicalId).toBe("nedim_bey");
  });

  it("keeps Python Council-18 and Council-19 identities", () => {
    expect(registry.PYTHON_COUNCIL_18).toHaveLength(18);
    expect(registry.resolveCanonical("customs_bureaucracy_ai").preservedExtra).toBe(true);
    expect(registry.isAiIdentity("chief_strategy_ai")).toBe(true);
  });

  it("blocks one AI from acting as another", () => {
    expect(registry.canActAs("pricing_ai", "stock_ai").code).toBe("CROSS_AI_ACTION_DENIED");
    expect(registry.canActAs("price_ai", "pricing_ai").ok).toBe(true);
  });
});
