import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * This file does not import the three modules or server/lib/db.js.
 * Child processes import each module and do not call exports.
 * Catalog immutability is checked on the synthetic catalog.
 */
import { createSyntheticCatalog, productionCatalogPath } from "./support/syntheticCatalog.mjs";

const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const CATALOG = productionCatalogPath();
const BASELINE = path.join(
  REPO,
  "artifacts/buzzard-security-admin-final-sprint-checkpoint-2026-11-18/baseline-hashes.json"
);
const BASELINE_HASH = "282b5bfda892efc7f4a3b184668ad350a8895ad7a9d5567bb0961a47a9a9b9a9";
const synthetic = createSyntheticCatalog();
const NOVEMBER_CATALOG_HASH = "42224f804208319768768672e43b90b3d240284d26e91c713beea554bafa497e";

const CASES = [
  {
    key: "pim",
    file: "./server/plugins/pimCorePlugin.js",
    exports: ["register"],
  },
  {
    key: "operations",
    file: "./server/plugins/operationsPlugin.js",
    exports: ["register"],
  },
  {
    key: "hardening",
    file: "./server/lib/release/finalProductionHardening.js",
    exports: [
      "computeFinalDecision",
      "evaluateEnvironmentSafety",
      "evaluateFinalProductionHardening",
      "evaluatePublicFinalHardeningSummary",
      "gate",
    ],
  },
];

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function snapshot() {
  const baseline = statSync(BASELINE, { bigint: true });
  return {
    hash: synthetic.hashNow(),
    baseline: sha256(BASELINE),
    baselineSize: baseline.size.toString(),
    baselineMtimeNs: baseline.mtimeNs.toString(),
  };
}

function childSource(spec, dbPath) {
  return `
    const fs = require("fs");
    const dbPath = ${JSON.stringify(dbPath)};
    process.env.BUZZARD_DB_PATH = dbPath;
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    const mod = require(${JSON.stringify(spec.file)});
    const cache = Object.keys(require.cache);
    const db = cache.some((key) => key.endsWith("/server/lib/db.js"));
    const audit = cache.some((key) => key.endsWith("/server/lib/operations/operationsAudit.js"));
    const exportsOk = JSON.stringify(Object.keys(mod).sort()) === ${JSON.stringify(JSON.stringify([...spec.exports].sort()))};
    if (audit || !db || fs.existsSync(dbPath) || !exportsOk) {
      console.log(JSON.stringify({ db, audit, created: fs.existsSync(dbPath), exports: Object.keys(mod).sort() }));
      process.exit(2);
    }
    console.log("isolated");
  `;
}

describe("remaining plugin audit import isolation", () => {
  const before = snapshot();

  it("keeps the production catalog and November baseline untouched", () => {
    expect(before.hash).toBe(synthetic.hash);
    expect(synthetic.assertUnchanged()).toBe(true);
    expect(before.baseline).toBe(BASELINE_HASH);
    expect(before.baselineMtimeNs).toBe("1795273930124641262");
    expect(readFileSync(BASELINE, "utf8")).toContain(NOVEMBER_CATALOG_HASH);
    expect(CATALOG.startsWith("/tmp/")).toBe(false);

    const pim = readFileSync(path.join(REPO, "server/plugins/pimCorePlugin.js"), "utf8");
    expect(pim).not.toMatch(/operationsAudit/);
    expect(pim).not.toMatch(/AUDIT_ACTIONS/);
    expect(pim).not.toMatch(/importPipeline/);
    const jobHandlers = readFileSync(path.join(REPO, "server/lib/jobHandlers.js"), "utf8");
    expect(jobHandlers).toMatch(/require\("\.\/pim\/importPipeline"\)/);
  });

  for (const spec of CASES) {
    it(`${spec.key} imports without operationsAudit and does not create a database`, () => {
      const missing = `/tmp/buzzard-plugin-audit-${process.pid}-${Date.now()}-${spec.key}.sqlite`;
      expect(missing.startsWith("/tmp/")).toBe(true);
      expect(missing.includes("buzzard.db")).toBe(false);
      expect(existsSync(missing)).toBe(false);

      const output = execFileSync(process.execPath, ["-e", childSource(spec, missing)], {
        cwd: REPO,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          BUZZARD_SALES_ENABLED: "0",
          REAL_SUPPLIER_LIVE_IMPORT: "0",
          ...(process.env.LD_PRELOAD ? { LD_PRELOAD: process.env.LD_PRELOAD } : {}),
          ...(process.env.NODE_OPTIONS ? { NODE_OPTIONS: process.env.NODE_OPTIONS } : {}),
        },
        encoding: "utf8",
      });
      expect(output.trim()).toBe("isolated");
      expect(existsSync(missing)).toBe(false);
      expect(snapshot()).toEqual(before);
    });
  }
});
