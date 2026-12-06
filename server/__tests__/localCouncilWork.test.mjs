import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { assignLocalCouncilWork, councilWorkReport, clearCouncilState } = require("../lib/buzzardNative/core/liveCouncilGate.js");

afterEach(() => clearCouncilState());

describe("local council work", () => {
  it("routes security before research and refuses a stock purchase", () => {
    const work = assignLocalCouncilWork({
      actorId: "pusat",
      steps: [
        { taskKind: "research", input: { topic: "categories", question: "local_only" } },
        { taskKind: "security_status" },
        { taskKind: "stock_buy" },
      ],
    });
    expect(work.results.map((row) => row.taskKind)).toEqual(["security_status", "stock_buy", "research"]);
    expect(work.results[0]).toMatchObject({ memberId: "esat_bey", ok: true, providerCalled: false });
    expect(work.results[1]).toMatchObject({ memberId: "stock_ai", ok: false, code: "AUTHORITY_DENIED", purchased: false });
    expect(work.results[2]).toMatchObject({ memberId: "dogu_bey", ok: true, llmCompleted: false });
    expect(work).toMatchObject({ code: "PARTIAL", purchased: false, paymentChanged: false, salesEnabled: false, providerCalled: false });
    expect(councilWorkReport().count).toBe(1);
  });

  it("rejects an unauthorized actor, an unknown route, and a sensitive screen without approval", () => {
    expect(assignLocalCouncilWork({ actorId: "price_ai", steps: [{ taskKind: "security_status" }] }).code).toBe("role_not_authorized");
    const unknown = assignLocalCouncilWork({ steps: [{ taskKind: "live_order" }] });
    expect(unknown.results[0].code).toBe("route_not_authorized");
    const screen = assignLocalCouncilWork({ steps: [{ taskKind: "customs_screen", input: { origin: "DE", destination: "FR" } }] });
    expect(screen.results[0]).toMatchObject({ memberId: "customs_ai", code: "human_approval_required", providerCalled: false });
    expect(assignLocalCouncilWork({ steps: [] }).code).toBe("EMPTY_WORK");
    expect(assignLocalCouncilWork({
      steps: [{ taskKind: "security_status" }],
      memory: { ownerId: "esat_bey", readerId: "price_ai" },
    }).code).toBe("memory_denied");
  });
});
