import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-phone-layout-${process.pid}.db`);
const cssPath = path.join(root, "styles/storefront-responsive.css");
const liveDb = path.join(root, "server/data/buzzard.db");

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const cssBefore = stamp(cssPath);
const dbBefore = stamp(liveDb);
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { phoneContract } = require("../lib/workforce/armies/campaign.js");
const { createDepartments } = require("../lib/workforce/departments.js");

const readyCss = "@media (max-width: 480px) { .home-page{} .cart-page{} .checkout-page{} .products-grid{} }";
const gapCss = "@media (max-width: 480px) { .home-page{} .checkout-page{} .products-grid{} }";

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("phone layout contract", () => {
  it("accepts a complete 480px block and rejects a missing cart rule", () => {
    const departments = createDepartments({ languages: { get() { return null; } } });
    expect(phoneContract(gapCss)).toMatchObject({ ok: false, code: "PHONE_LAYOUT_GAP", missing: [".cart-page"], livePublish: false, catalogWrite: false });
    expect(departments.handle("website", { payload: { viewport: "phone", css: gapCss } })).toMatchObject({
      code: "PHONE_LAYOUT_GAP",
      performed: false,
      commercialStarted: false,
    });
    expect(departments.handle("website", { payload: { viewport: "phone", css: readyCss } })).toMatchObject({
      code: "PHONE_LAYOUT_READY",
      performed: true,
      proposal: { livePublish: false, published: false, missing: [] },
    });
    expect(departments.handle("website", { payload: { viewport: "phone", css: readyCss, publish: true } }).code).toBe("WEBSITE_PUBLISH_BLOCKED");
    expect(departments.handle("website", { payload: {} }).code).toBe("WEBSITE_DRAFT");

    const live = fs.readFileSync(cssPath, "utf8");
    expect(phoneContract(live)).toMatchObject({ ok: true, code: "PHONE_LAYOUT_READY", missing: [] });
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    expect(stamp(cssPath)).toEqual(cssBefore);
    expect(stamp(liveDb)).toEqual(dbBefore);
  });
});
