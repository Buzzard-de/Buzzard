import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-phone-commerce-${process.pid}.db`);
const cssPath = path.join(root, "styles/storefront-responsive.css");
const files = {
  "components/CartView.tsx": fs.readFileSync(path.join(root, "components/CartView.tsx"), "utf8"),
  "components/CheckoutForm.tsx": fs.readFileSync(path.join(root, "components/CheckoutForm.tsx"), "utf8"),
};
const watched = [cssPath, ...Object.keys(files).map((name) => path.join(root, name))];

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const before = new Map(watched.map((file) => [file, stamp(file)]));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { phoneCommerceContract } = require("../lib/workforce/armies/continue.js");
const { createDepartments } = require("../lib/workforce/departments.js");
const css = fs.readFileSync(cssPath, "utf8");

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("phone cart and checkout contract", () => {
  it("measures the live cart and checkout phone rules without a visual pass", () => {
    const result = phoneCommerceContract({ files, css });
    expect(result).toMatchObject({
      ok: true,
      code: "PHONE_COMMERCE_READY",
      missing: [],
      livePublish: false,
      visualComplete: false,
      orderSent: false,
      paymentStarted: false,
      catalogWrite: false,
      commercialStarted: false,
      chargeable: false,
    });
    expect(result.pages.map((page) => page.id)).toEqual(["cart", "checkout"]);
  });

  it("reports a gap when the checkout phone rule is absent and blocks a live order", () => {
    const broken = css.replace(".checkout-form,", ".checkout-form-removed,");
    const gap = phoneCommerceContract({ files, css: broken });
    expect(gap).toMatchObject({ ok: false, code: "PHONE_COMMERCE_GAP", visualComplete: false, orderSent: false });
    expect(gap.missing).toContain("checkout");
    const ordered = phoneCommerceContract({ files, css, order: true, pay: true });
    expect(ordered.orderSent).toBe(false);
    expect(ordered.paymentStarted).toBe(false);
    expect(ordered.purchaseStarted).toBe(false);
  });

  it("returns the measurement through the website department without publishing", () => {
    const departments = createDepartments({ languages: { get() { return null; } } });
    const handled = departments.handle("website", { payload: { surface: "phone-commerce", pages: files, css } });
    expect(handled).toMatchObject({
      code: "PHONE_COMMERCE_READY",
      performed: true,
      commercialStarted: false,
      proposal: { livePublish: false, published: false, visualComplete: false, orderSent: false, paymentStarted: false },
    });
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const [file, seen] of before) expect(stamp(file)).toEqual(seen);
  });
});
