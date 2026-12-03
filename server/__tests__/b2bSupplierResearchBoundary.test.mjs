import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const registryPath = path.resolve(
  "docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json"
);
const decisionPath = path.resolve(
  "docs/catalog-expansion/b2b-supplier-research/LIBRI_APPROVAL_DECISION.md"
);

describe("research registry stays outside the live supplier registry", () => {
  const previousSales = process.env.BUZZARD_SALES_ENABLED;

  beforeEach(() => {
    process.env.BUZZARD_SALES_ENABLED = "0";
  });

  afterEach(() => {
    if (previousSales === undefined) delete process.env.BUZZARD_SALES_ENABLED;
    else process.env.BUZZARD_SALES_ENABLED = previousSales;
  });

  it("keeps research candidates partially verified and unconnected", () => {
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    const ids = registry.suppliers.map((supplier) => supplier.id);
    expect(registry.status).toBe("RESEARCH_NOT_CONNECTED");
    expect(ids).toHaveLength(74);
    expect(new Set(ids).size).toBe(74);
    expect(ids[0]).toBe("sup-001");
    expect(ids.at(-1)).toBe("sup-074");
    expect(registry.suppliers.every((supplier) => supplier.verificationStatus === "PARTIALLY_VERIFIED")).toBe(true);
  });

  it("does not register a research candidate as a code adapter", () => {
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    const supplierRegistry = require("../lib/supplier/supplierRegistry.js");
    const researchIds = new Set(registry.suppliers.map((supplier) => supplier.id));
    const coded = supplierRegistry.listSuppliers();
    expect(coded.length).toBeGreaterThan(0);
    for (const supplier of coded) {
      expect(researchIds.has(supplier.id)).toBe(false);
      expect(supplier.canGoLive).toBe(false);
      expect(supplier.ordersEnabled).toBe(false);
    }
  });

  it("keeps the safety snapshot from connecting or ordering", () => {
    const { getSafetySnapshot } = require("../lib/supplier/supplierSafetyGate.js");
    const snapshot = getSafetySnapshot("sup-041");
    expect(snapshot.canConnectLive).toBe(false);
    expect(snapshot.supplierOrdersBlocked).toBe(true);
    expect(snapshot.salesEnabled).not.toBe(true);
  });

  it("refuses a base-adapter order", async () => {
    const { BaseSupplierAdapter } = require("../lib/supplier/baseAdapter.js");
    const adapter = new BaseSupplierAdapter({ id: "sup-041", name: "Libri research" });
    await expect(adapter.submitOrder()).rejects.toThrow(/BUZZARD_SALES_ENABLED=0/);
  });

  it("leaves the Libri decision pending", () => {
    const decision = readFileSync(decisionPath, "utf8");
    expect(decision).toContain("PENDING HUMAN APPROVAL");
    expect(decision).not.toMatch(/^Decision: \*\*APPROVED\*\*/m);
    expect(decision).not.toMatch(/^Decision: \*\*REJECTED\*\*/m);
  });
});
