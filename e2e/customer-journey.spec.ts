import { test, expect } from "@playwright/test";
import { VIEWPORTS } from "../playwright.config";

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBe(false);
}

test.describe("Part 10 — Customer journey (commerce dry-run)", () => {
  test("homepage loads", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test("warenkorb page loads", async ({ page }) => {
    await page.goto("/warenkorb/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test("product → cart → checkout → READINESS_TEST success", async ({ page }) => {
    await page.goto("/produkt/bremsscheibe-vorderachse-280mm/", { waitUntil: "networkidle" });
    const add = page.getByRole("button", { name: /add to cart|in den warenkorb|sepete ekle/i });
    await expect(add).toBeVisible({ timeout: 20_000 });
    await add.click();
    await expect
      .poll(async () => page.evaluate(() => localStorage.getItem("buzzard_cart") || ""), { timeout: 10_000 })
      .toContain("BUZ-AUTO-000002");

    await page.goto("/warenkorb/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText(/Bremsscheibe|Brake Disc|BUZ-AUTO-000002/i, {
      timeout: 20_000,
    });
    await assertNoHorizontalOverflow(page);

    await page.goto("/checkout/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText(/Internal Server Error/i);
    const inquiry = page.getByRole("heading", { name: /product inquiry|produktanfrage|ürün sorgusu|استفسار/i });
    await expect(inquiry).toBeVisible();
    await expect(page.locator("body")).toContainText(/Bremsscheibe|Brake Disc|BUZ-AUTO-000002/i);
    await expect(page.getByRole("button", { name: /place order|zahlungspflichtig|pay now/i })).toHaveCount(0);
  });
});

test.describe("Part 10 — Mobile layout checks", () => {
  test.describe.configure({ mode: "serial" });

  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    test(`no horizontal overflow — ${label}`, async ({ page }, testInfo) => {
      if (testInfo.project.name !== "chromium-desktop" && label.startsWith("desktop")) {
        test.skip();
      }
      if (label === "mobile320") {
        // Part 12 — 320px overflow fix re-enabled
      }
      await page.setViewportSize(viewport);
      for (const path of ["/", "/warenkorb/", "/checkout/"]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await assertNoHorizontalOverflow(page);
      }
    });
  }
});
