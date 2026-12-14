import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const { census } = require("../lib/taxonomy/sourceCensus.js");
const { getTaxonomyMeta } = require("../lib/taxonomyCanonical.js");

const watched = [
  "data/buzzard_categories.json",
  "data/taxonomy/buzzard_master_48_main_categories_de.json",
  "data/taxonomy/buzzard_master_48_main_categories_tr.json",
  "data/taxonomy/buzzard_master_50_main_categories.json",
].map((rel) => path.join(root, rel));

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const before = new Map(watched.map((file) => [file, stamp(file)]));

describe("taxonomy source census", () => {
  it("names the shop, 48, and 50 lists without collapsing them", () => {
    const result = census({ root });
    expect(result).toMatchObject({
      ok: true,
      code: "TAXONOMY_SOURCES_NAMED",
      collapsedToOneCount: false,
      catalogWrite: false,
      salesEnabled: false,
      shopRules: { masterTaxonomyL1: 48, shopL1: 53 },
    });
    expect(result.sources.map((source) => [source.id, source.declared, source.length])).toEqual([
      ["shop-l1", 53, 53],
      ["master-48-de", 48, 48],
      ["master-48-tr", 48, 48],
      ["master-50", 50, 50],
    ]);
    expect(result.difference).toEqual({
      onlyOn48: ["bz.20", "bz.25", "bz.26"],
      onlyOn50: ["bz.49", "bz.50", "bz.51", "bz.52", "bz.53"],
      retiredOn50: ["bz.20", "bz.25", "bz.26"],
      retiredInside50Rows: [],
    });
    expect(process.env.BUZZARD_SALES_ENABLED === "1").toBe(false);
    for (const [file, seen] of before) expect(stamp(file)).toEqual(seen);
  });

  it("adds the census to taxonomy meta without merging the lists", () => {
    const meta = getTaxonomyMeta();
    expect(meta.canonical).toMatchObject({ count: 53, authoritative: true, source: "data/buzzard_categories.json" });
    expect(meta.legacy48).toMatchObject({ count: 48, status: "COMPATIBILITY" });
    expect(meta.sourceCensus).toMatchObject({
      ok: true,
      code: "TAXONOMY_SOURCES_NAMED",
      readOnly: true,
      collapsedToOneCount: false,
      catalogWrite: false,
      salesEnabled: false,
      shopRules: { masterTaxonomyL1: 48, shopL1: 53 },
    });
    expect(meta.sourceCensus.sources.map((source) => [source.id, source.declared])).toEqual([
      ["shop-l1", 53],
      ["master-48-de", 48],
      ["master-48-tr", 48],
      ["master-50", 50],
    ]);
    expect(meta.sourceCensus.difference.onlyOn48).toEqual(["bz.20", "bz.25", "bz.26"]);
    expect(meta.sourceCensus.difference.onlyOn50).toEqual(["bz.49", "bz.50", "bz.51", "bz.52", "bz.53"]);
  });
});
