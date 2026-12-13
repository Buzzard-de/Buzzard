import { test, expect } from "@playwright/test";

const WIDTHS = [360, 375, 390, 414, 430, 480, 768, 1024, 1280, 1440, 1920];

const RESPONSIVE_PAGES: Array<[string, string]> = [
  ["home", "/"],
  ["category", "/kategorie/automotive/"],
  ["product-list", "/products/"],
  ["cart", "/warenkorb/"],
  ["account", "/konto/"],
  ["help", "/hilfe/"],
  ["arabic", "/ar/"],
];

async function measureViewport(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const unusable: string[] = [];
    const scrollable: string[] = [];
    const clipped: string[] = [];
    const covered: string[] = [];
    const labelOf = (el: Element) => (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 42);
    const parked = (el: Element) => {
      if (el.closest(".skip-link")) return true;
      const sidebar = el.closest(".home-sidebar");
      if (sidebar && !sidebar.classList.contains("open")) return true;
      let node: Element | null = el;
      while (node && node !== document.body) {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return true;
        if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("hidden")) return true;
        node = node.parentElement;
      }
      return false;
    };
    const inScroller = (el: Element) => {
      let node = el.parentElement;
      while (node && node !== document.body) {
        const overflow = getComputedStyle(node).overflowX;
        if (overflow === "auto" || overflow === "scroll") return true;
        node = node.parentElement;
      }
      return false;
    };
    for (const el of document.querySelectorAll("button, input[type='submit'], a")) {
      if (parked(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      const intersects = rect.right > 1 && rect.left < window.innerWidth - 1 && rect.bottom > 1 && rect.top < window.innerHeight - 1;
      const center = rect.left + rect.width / 2;
      if (intersects && (center < -1 || center > window.innerWidth + 1)) {
        const bucket = inScroller(el) ? scrollable : unusable;
        if (bucket.length < 6) bucket.push(labelOf(el));
      }
      if (covered.length < 6 && center > 1 && center < window.innerWidth - 1 && rect.top > 1 && rect.bottom < window.innerHeight - 1) {
        const hit = document.elementFromPoint(center, rect.top + rect.height / 2);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          const hitStyle = getComputedStyle(hit);
          if (hitStyle.position === "fixed" || hitStyle.position === "sticky") covered.push(`${labelOf(el)} < ${labelOf(hit)}`);
        }
      }
    }
    for (const el of document.querySelectorAll("a, button, h1, h2, p, label")) {
      if (clipped.length >= 6 || parked(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 8 || rect.left >= window.innerWidth || rect.right <= 0) continue;
      const style = getComputedStyle(el);
      if (style.overflowX !== "hidden" && style.overflowX !== "clip" && style.textOverflow !== "ellipsis") continue;
      if (el.scrollWidth > el.clientWidth + 8 && (el.textContent || "").trim().length > 2) clipped.push(labelOf(el));
    }
    const offenders: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      if (offenders.length >= 4 || parked(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8 || rect.right < 0) continue;
      if (rect.right <= window.innerWidth + 2 || rect.left >= window.innerWidth - 1) continue;
      if (inScroller(el)) continue;
      let clippedByParent = false;
      let node = el.parentElement;
      while (node && node !== document.body) {
        const style = getComputedStyle(node);
        const ox = style.overflowX;
        if ((ox === "hidden" || ox === "clip" || ox === "auto" || ox === "scroll") && node.getBoundingClientRect().right <= window.innerWidth + 2) {
          clippedByParent = true;
          break;
        }
        node = node.parentElement;
      }
      if (!clippedByParent) offenders.push(labelOf(el) || el.tagName);
    }
    return {
      path: location.pathname,
      dir: doc.dir,
      overflow: offenders.length > 0,
      offenders,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      accountApp: Boolean(document.querySelector(".account-app")),
      contactForm: Boolean(document.querySelector("#contactForm")),
      unusable,
      scrollable,
      clipped,
      covered,
    };
  });
}

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page, width: number) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
}

test.describe("Gap closure storefront", () => {
  test("catalog, language, contact, and checkout stay in inquiry mode", async ({ page }) => {
    test.setTimeout(180_000);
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

    const narrowNav = [360, 375, 390, 414, 430, 480];
    const navLabels: Array<[string, string, string]> = [
      ["de", "MARKEN", "HILFE & KONTAKT"],
      ["en", "BRANDS", "HELP & CONTACT"],
      ["tr", "MARKALAR", "YARDIM VE İLETİŞİM"],
      ["ar", "العلامات", "المساعدة والتواصل"],
    ];
    for (const [code, brandsName, helpName] of navLabels) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await language.selectOption(code);
      await expect.poll(async () => page.evaluate(() => document.documentElement.lang)).toBe(code);
      if (code === "ar") {
        await expect.poll(async () => page.evaluate(() => document.documentElement.dir)).toBe("rtl");
      }
      for (const width of narrowNav) {
        await page.setViewportSize({ width, height: 900 });
        const brandLink = page.locator(".main-nav-links").getByRole("link", { name: brandsName, exact: true });
        const helpLink = page.locator(".main-nav-links").getByRole("link", { name: helpName, exact: true });
        await expect(brandLink, `${code} brands at ${width}px`).toBeVisible();
        await expect(helpLink, `${code} help at ${width}px`).toBeVisible();
        for (const link of [brandLink, helpLink]) {
          const box = await link.boundingBox();
          expect(box, `${code} nav box at ${width}px`).toBeTruthy();
          expect(box!.x, `${code} nav left at ${width}px`).toBeGreaterThanOrEqual(-1);
          expect(box!.x + box!.width, `${code} nav right at ${width}px`).toBeLessThanOrEqual(width + 1);
          expect(await link.evaluate((el) => getComputedStyle(el).display)).not.toBe("none");
        }
        if (code === "ar") {
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowX)).toBe("clip");
        } else {
          await assertNoHorizontalOverflow(page, width);
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await language.selectOption("de");
    const desktopTops = await page.locator(".main-nav-links a").evaluateAll((links) =>
      links.map((link) => link.getBoundingClientRect().top)
    );
    expect(desktopTops.length).toBe(5);
    expect(Math.max(...desktopTops) - Math.min(...desktopTops)).toBeLessThanOrEqual(2);

    await page.goto("/ar/", { waitUntil: "domcontentloaded" });
    await expect.poll(async () => page.evaluate(() => document.documentElement.dir)).toBe("rtl");

    await page.goto("/checkout/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText(/Internal Server Error/i);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
  });

  test("required widths keep catalog pages inside the viewport", async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript(() => {
      if (!location.search.includes("consent-check=1")) {
        localStorage.setItem(
          "buzzard_consent_v1",
          JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-13T00:00:00.000Z" })
        );
      }
      if (!location.pathname.startsWith("/ar")) {
        localStorage.removeItem("buzzard_locale");
        localStorage.removeItem("buzzard_locale_manual");
      }
    });
    for (const width of [360, 480]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/?consent-check=1", { waitUntil: "domcontentloaded" });
      await page.evaluate(() => localStorage.removeItem("buzzard_consent_v1"));
      await page.reload({ waitUntil: "domcontentloaded" });
      const action = page.locator(".consent-banner .consent-actions button").last();
      await expect(action).toBeVisible();
      const box = await action.boundingBox();
      expect(box, `consent action at ${width}px`).toBeTruthy();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      await page.evaluate(() => {
        localStorage.setItem(
          "buzzard_consent_v1",
          JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-13T00:00:00.000Z" })
        );
      });
    }
    const accountPaths = new Set<string>();
    const notes: string[] = [];
    const hard: string[] = [];
    let productUrl = "";

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/products/", { waitUntil: "domcontentloaded" });
    const card = page.locator("a.product-card-name").first();
    try {
      await card.waitFor({ state: "visible", timeout: 8000 });
      productUrl = (await card.getAttribute("href")) || "";
    } catch {
      productUrl = "";
    }
    if (!productUrl) {
      const probe = await page.goto("/products/motoroel-5w30/", { waitUntil: "domcontentloaded" });
      const missing = /404|nicht gefunden|not found/i.test(await page.locator("h1").innerText().catch(() => ""));
      if (probe && probe.status() < 400 && !missing) productUrl = "/products/motoroel-5w30/";
    }

    const pages: Array<[string, string]> = productUrl
      ? [...RESPONSIVE_PAGES.slice(0, 3), ["product-detail", productUrl], ...RESPONSIVE_PAGES.slice(3)]
      : RESPONSIVE_PAGES;

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const [name, url] of pages) {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        if (name === "account") await page.waitForTimeout(500);
        const measured = await measureViewport(page);
        if (measured.overflow) hard.push(`${width}px ${name} overflow ${measured.offenders.join(" | ")}`);
        if (measured.unusable.length) hard.push(`${width}px ${name} unusable ${measured.unusable.join(" | ")}`);
        if (measured.scrollable.length) notes.push(`${width}px ${name} scrollable ${measured.scrollable.join(" | ")}`);
        if (measured.clipped.length) notes.push(`${width}px ${name} clipped ${measured.clipped.join(" | ")}`);
        if (measured.covered.length) notes.push(`${width}px ${name} covered ${measured.covered.join(" | ")}`);
        if (name === "arabic") expect(measured.dir, `arabic dir at ${width}px`).toBe("rtl");
        if (name === "help") {
          expect(measured.contactForm, `contact form at ${width}px`).toBe(true);
          expect(await page.locator("#contactForm input[name='_honey']").count()).toBe(1);
        }
        if (name === "account") {
          expect(measured.accountApp, `authenticated account shell at ${width}px`).toBe(false);
          accountPaths.add(measured.path);
        }
      }
    }

    if (notes.length || hard.length || !productUrl) {
      console.log(`[responsive-notes]\n${notes.join("\n")}\n[responsive-hard]\n${hard.join("\n")}\n[product] ${productUrl || "NOT_OPENED"}\n[account] ${[...accountPaths].join(",")}`);
    }
    expect(hard, hard.join("\n")).toEqual([]);
    expect(productUrl, "product detail route").not.toBe("");
    expect([...accountPaths].every((path) => path.startsWith("/konto"))).toBe(true);
  });
});
