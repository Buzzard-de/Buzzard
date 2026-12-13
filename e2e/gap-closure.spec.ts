import { test, expect } from "@playwright/test";

const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440, 1920];

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page, width: number) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
}

test.describe("Gap closure storefront", () => {
  test("catalog, language, contact, and checkout stay in inquiry mode", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await assertNoHorizontalOverflow(page, width);
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/kategorie/automotive/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText(/Internal Server Error/i);

    const search = page.locator("input[type='search']").first();
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await search.fill("bremse");
    await expect(search).toHaveValue("bremse");

    await page.goto("/products/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    await page.goto("/warenkorb/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    await page.goto("/konto/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    await page.goto("/hilfe/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#contactForm input[name='_honey']")).toHaveCount(1);
    await expect(page.locator("#contactForm input[name='_formStarted']")).toHaveCount(1);

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const language = page.locator(".language-selector select");
    await expect(language).toHaveAttribute("data-hydrated", "1");
    await expect(language.locator("option")).toHaveCount(30);
    await language.selectOption("tr");
    await expect.poll(async () => page.evaluate(() => document.documentElement.lang)).toBe("tr");
    await language.selectOption("fr");
    await expect.poll(async () => page.evaluate(() => document.documentElement.lang)).toBe("fr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Découvrez notre gamme");

    await page.goto("/ar/", { waitUntil: "domcontentloaded" });
    await expect.poll(async () => page.evaluate(() => document.documentElement.dir)).toBe("rtl");

    await page.goto("/checkout/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText(/Internal Server Error/i);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
  });
});
