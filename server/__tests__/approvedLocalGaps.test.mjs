import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";

const liveDb = path.resolve("server/data/buzzard.db");
const isolatedDir = mkdtempSync(path.join(tmpdir(), "buzzard-local-gap-"));
process.env.BUZZARD_DB_PATH = path.join(isolatedDir, "isolated.db");
process.env.BUZZARD_SALES_ENABLED = "0";
delete process.env.BUZZARD_SALES_GATE_BYPASS;

const require = createRequire(import.meta.url);
const { runPipeline } = require("../lib/pim/importPipeline.js");
const { screen } = require("../lib/compliance/sanctionsAdapter.js");
const { decidePublish } = require("../lib/marketplace/marketplaceConnectorRegistry.js");
const { isSalesEnabled } = require("../lib/salesMode.js");

function liveCounts() {
  const db = new DatabaseSync(liveDb, { readOnly: true });
  try {
    return {
      pim: db.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n,
      legacy: db.prepare("SELECT COUNT(*) AS n FROM products").get().n,
      stages: db.prepare("SELECT COUNT(*) AS n FROM pim_core_import_stages").get().n,
    };
  } finally {
    db.close();
  }
}

describe("approved local gaps", () => {
  it("keeps a dry-run import out of the catalog stage log", async () => {
    const before = liveCounts();
    const isolated = require("../lib/db.js").db;
    const stagesBefore = isolated.prepare("SELECT COUNT(*) AS n FROM pim_core_import_stages").get().n;
    const productsBefore = isolated.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n;
    const result = await runPipeline(
      { sku: "DRY-GAP-1", title: "Dry gap", ean: "4006381333934" },
      { dryRun: true, supplierId: "local-gap" }
    );
    const stagesAfter = isolated.prepare("SELECT COUNT(*) AS n FROM pim_core_import_stages").get().n;
    const productsAfter = isolated.prepare("SELECT COUNT(*) AS n FROM pim_core_products").get().n;
    expect(result).toMatchObject({
      dryRun: true,
      catalogWrite: false,
      product: null,
    });
    expect(result.stageRowsWritten).toBe(false);
    expect(result.stages.some((stage) => stage.stage === "validation" && stage.written === false)).toBe(true);
    expect(stagesAfter).toBe(stagesBefore);
    expect(productsAfter).toBe(productsBefore);
    expect(liveCounts()).toEqual(before);
    expect(isSalesEnabled()).toBe(false);
  });

  it("blocks a listed party and does not clear an unknown party", () => {
    const listed = screen({
      origin: "DE",
      destination: "DE",
      product: "filter",
      endUser: "listed-party-fixture",
    });
    expect(listed).toMatchObject({
      decision: "BLOCKED",
      code: "LISTED_PARTY",
      clear: false,
      hold: true,
      dataReleased: false,
      liveLists: false,
    });
    const unknown = screen({
      origin: "DE",
      destination: "DE",
      product: "filter",
      endUser: "ordinary workshop",
    });
    expect(unknown.decision).toBe("UNKNOWN");
    expect(unknown.clear).toBe(false);
    expect(unknown.decision).not.toBe("CLEAR");
    expect(screen({}).decision).toBe("UNKNOWN");
    expect(screen({}).clear).toBe(false);
  });

  it("rejects a marketplace listing with an invalid GTIN and does not publish", () => {
    const channel = { id: "amazon" };
    const invalid = decidePublish(channel, { sku: "BZ-1", title: "Filter", gtin: "123" });
    expect(invalid).toMatchObject({
      ok: false,
      code: "LISTING_GTIN_INVALID",
      published: false,
      live: false,
    });
    const held = decidePublish(channel, { sku: "BZ-1", title: "Filter", gtin: "4006381333937" });
    expect(held).toMatchObject({
      ok: false,
      code: "HUMAN_APPROVAL_REQUIRED",
      published: false,
      live: false,
    });
  });
});
