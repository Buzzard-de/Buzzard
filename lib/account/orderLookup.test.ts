import { describe, expect, it } from "vitest";
import { orderLookupView } from "./orderLookup";

describe("account order lookup", () => {
  it("stops showing a spinner after a failed lookup", () => {
    expect(orderLookupView("", "loading", null)).toBe("missing-number");
    expect(orderLookupView("B-1", "loading", null)).toBe("loading");
    expect(orderLookupView("B-1", "missing", null)).toBe("not-found");
    expect(orderLookupView("B-1", "ready", null)).toBe("not-found");
    expect(orderLookupView("B-1", "ready", { orderNumber: "B-1" })).toBe("ready");
  });
});
