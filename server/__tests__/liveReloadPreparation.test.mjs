import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { prepareLiveReload, clearLiveApiReloadState } = require("../lib/security/liveApiReloadGate.js");

describe("live reload preparation", () => {
  it("records a plan and does not touch ports or echo a secret", () => {
    clearLiveApiReloadState();
    const secret = "not-a-real-jwt-value";
    const plan = prepareLiveReload({
      jwtSecret: secret,
      authSecret: "UNSET",
      currentCommit: "aea8a5c0f58c6bd56fdecb6d4c5e5508b2a15561",
      processes: [
        { port: 3001, pid: 1921981, cwd: "/work/server", startedAt: "2026-12-06T11:40:26Z", loadedCommit: "83a28779a9674e24dd73ac75229675e4e1780f03" },
      ],
    });
    expect(plan).toMatchObject({
      code: "RELOAD_PLAN_READY",
      reloadAllowed: false,
      reloadExecuted: false,
      portsTouched: false,
      signalsSent: false,
      processSpawned: false,
      closeOldBeforeHealthy: false,
      stableSigningKey: true,
      jwtSecret: "SET",
      authSecret: "UNSET",
      sessionRisk: "SIGNING_KEY_REUSED",
      codeMatchesHead: false,
    });
    expect(JSON.stringify(plan).includes(secret)).toBe(false);
    const blocked = prepareLiveReload({ jwtSecret: "UNSET", authSecret: "UNSET", processes: [] });
    expect(blocked).toMatchObject({
      code: "RELOAD_BLOCKED_UNSTABLE_SECRET",
      reloadAllowed: false,
      sessionRisk: "SIGNING_KEY_ROTATES_ON_RESTART",
      portsTouched: false,
    });
  });
});
