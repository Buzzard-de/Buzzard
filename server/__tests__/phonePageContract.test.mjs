import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-phone-page-${process.pid}.db`);
const liveDb = path.join(root, "server/data/buzzard.db");
const cssPath = path.join(root, "styles/storefront-responsive.css");
const sources = {
  "components/HomePageContent.tsx": fs.readFileSync(path.join(root, "components/HomePageContent.tsx"), "utf8"),
  "components/home/HomeCategoryDiscovery.tsx": fs.readFileSync(path.join(root, "components/home/HomeCategoryDiscovery.tsx"), "utf8"),
  "components/ProductList.tsx": fs.readFileSync(path.join(root, "components/ProductList.tsx"), "utf8"),
  "app/products/page.tsx": fs.readFileSync(path.join(root, "app/products/page.tsx"), "utf8"),
  "app/kategorie/[...slug]/page.tsx": fs.readFileSync(path.join(root, "app/kategorie/[...slug]/page.tsx"), "utf8"),
  "components/category/CategoryChildrenGrid.tsx": fs.readFileSync(path.join(root, "components/category/CategoryChildrenGrid.tsx"), "utf8"),
};
const watched = [liveDb, ...Object.keys(sources).map((name) => path.join(root, name))];

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const before = new Map(watched.map((file) => [file, stamp(file)]));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { phonePageContract } = require("../lib/workforce/armies/continue.js");
const { createDepartments } = require("../lib/workforce/departments.js");
const css = fs.readFileSync(cssPath, "utf8");

function pageResult(id) {
  return phonePageContract({ files: sources, css }).pages.find((page) => page.id === id);
}

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("phone page layout", () => {
  it("measures the homepage without treating the check as a visual pass", () => {
    expect(pageResult("home")).toMatchObject({ id: "home", ok: true, code: "PHONE_PAGE_READY", visualComplete: false, missing: [] });
  });

  it("measures ProductList on its own grid and card rules", () => {
    expect(pageResult("product-list")).toMatchObject({ id: "product-list", ok: true, code: "PHONE_PAGE_READY", visualComplete: false, missing: [] });
  });

  it("measures the products page as a single column", () => {
    expect(pageResult("products")).toMatchObject({ id: "products", ok: true, code: "PHONE_PAGE_READY", visualComplete: false, missing: [] });
  });

  it("measures the category page grid without a 200px minimum", () => {
    expect(pageResult("category")).toMatchObject({ id: "category", ok: true, code: "PHONE_PAGE_READY", visualComplete: false, missing: [] });
    const broken = css.replace(
      ".category-children-grid {\n    grid-template-columns: minmax(0, 1fr);\n  }",
      ".category-children-grid {\n    grid-template-columns: minmax(200px, 1fr);\n  }",
    );
    const category = phonePageContract({ files: sources, css: broken }).pages.find((page) => page.id === "category");
    expect(category).toMatchObject({ code: "PHONE_PAGE_GAP", visualComplete: false });
    expect(category.missing).toContain(".category-children-grid");
  });

  it("keeps the structural result separate from visual completion and the live catalog", () => {
    const departments = createDepartments({ languages: { get() { return null; } } });
    const handled = departments.handle("website", { payload: { viewport: "phone", pages: sources, css } });
    expect(handled.code).toBe("PHONE_PAGE_READY");
    expect(handled.proposal.visualComplete).toBe(false);
    expect(handled.proposal.published).toBe(false);
    expect(handled.proposal.pages.map((page) => page.code)).toEqual(["PHONE_PAGE_READY", "PHONE_PAGE_READY", "PHONE_PAGE_READY", "PHONE_PAGE_READY"]);
    expect(sources["components/ProductList.tsx"].includes("layout-phone-safe")).toBe(false);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const [file, seen] of before) expect(stamp(file)).toEqual(seen);
  });
});
