import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const catalogPath = path.resolve(import.meta.dirname, "../data/buzzard.db");
const dbModule = require.resolve("../lib/db.js");
const goLiveModule = require.resolve("../lib/commerce/goLiveApproval.js");

function catalogHash() {
  return createHash("sha256").update(readFileSync(catalogPath)).digest("hex");
}

function withFetchGuard(run) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = (...args) => {
    calls.push(args);
    throw new Error("network");
  };
  try {
    return { calls, value: run() };
  } finally {
    globalThis.fetch = original;
  }
}

describe("Phase 17.1 catalog refusal before database open", () => {
  it("returns REFUSED_PRODUCTION_DB before db.js or goLiveApproval load", () => {
    const before = catalogHash();
    expect(require.cache[dbModule]).toBeUndefined();
    expect(require.cache[goLiveModule]).toBeUndefined();
    const previous = process.env.BUZZARD_DB_PATH;
    process.env.BUZZARD_DB_PATH = catalogPath;
    try {
      const guarded = withFetchGuard(() => {
        const { evaluatePhase17Security } = require("../lib/platform/phase17Security.js");
        return evaluatePhase17Security();
      });
      const result = guarded.value;
      const restart = result.checks.find((check) => check.id === "SEC_LIVE_RESTART");
      expect(result.code).toBe("REFUSED_PRODUCTION_DB");
      expect(result.evidence.code).toBe("REFUSED_PRODUCTION_DB");
      expect(result.ok).toBe(false);
      expect(result.completeClaim).toBe(false);
      expect(result.live).toBe(false);
      expect(restart.ok).toBe(false);
      expect(restart.status).toBe("BLOCKED_EXTERNAL");
      expect(result.blockedExternal).toContain("SEC_LIVE_RESTART");
      expect(require.cache[dbModule]).toBeUndefined();
      expect(require.cache[goLiveModule]).toBeUndefined();
      expect(guarded.calls).toEqual([]);
    } finally {
      if (previous == null) delete process.env.BUZZARD_DB_PATH;
      else process.env.BUZZARD_DB_PATH = previous;
    }
    expect(catalogHash()).toBe(before);
  });

  it("keeps the five egress denials and does not call the network", () => {
    const before = catalogHash();
    const { evaluateEgress } = require("../lib/security/egressPolicy.js");
    const guarded = withFetchGuard(() => ({
      ai: evaluateEgress({ destinationUrl: "https://api.openai.com/v1/chat", payload: { orderId: "SYN" } }),
      payment: evaluateEgress({ destinationUrl: "https://api.stripe.com/v1/charges", payload: { card: "4111" } }),
      loopback: evaluateEgress({ destinationUrl: "https://127.0.0.1/admin" }),
      plain: evaluateEgress({ destinationUrl: "http://example.com/hook" }),
      userinfo: evaluateEgress({ destinationUrl: "https://user:pass@example.com/hook" }),
    }));
    expect(guarded.value.ai.code).toBe("EXTERNAL_AI_EGRESS_DENIED");
    expect(guarded.value.ai.allowed).toBe(false);
    expect(guarded.value.payment.code).toBe("PAYMENT_EGRESS_LOCKED");
    expect(guarded.value.payment.allowed).toBe(false);
    expect(guarded.value.loopback.code).toBe("PRIVATE_OR_IP_DENIED");
    expect(guarded.value.loopback.allowed).toBe(false);
    expect(guarded.value.plain.code).toBe("HTTPS_REQUIRED");
    expect(guarded.value.plain.allowed).toBe(false);
    expect(guarded.value.userinfo.code).toBe("URL_USERINFO_DENIED");
    expect(guarded.value.userinfo.allowed).toBe(false);
    expect(guarded.calls).toEqual([]);
    expect(catalogHash()).toBe(before);
  });
});
