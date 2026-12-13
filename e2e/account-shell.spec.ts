import { test, expect, type Page } from "@playwright/test";

const WIDTHS = [360, 375, 390, 414, 430, 480, 768, 1024, 1280, 1440, 1920];
const FIXTURE_TOKEN = "fixture-session-not-a-credential";
const FIXTURE_EMAIL = "fixture.account.shell@example.test";

const FIXTURE_ME = {
  success: true,
  user: {
    id: "cust-fixture-account",
    email: FIXTURE_EMAIL,
    firstName: "Fixture",
    lastName: "Account",
    country: "DE",
    phone: "",
    emailVerified: true,
  },
  preferences: { language: "de", marketing: false, transactional: true },
  addressCount: 1,
  wishlistCount: 0,
};

const FIXTURE_ORDERS = {
  success: true,
  orders: [
    {
      orderNumber: "FX-LOCAL-1001",
      status: "pending",
      paymentStatus: "unpaid",
      total: 0,
      currency: "EUR",
      createdAt: "2026-12-13T15:00:00.000Z",
    },
  ],
};

async function installFixtureSession(page: Page) {
  await page.addInitScript((token) => {
    const current = (globalThis as unknown as { process?: { env?: Record<string, string> } }).process;
    const env = {
      ...(current?.env || {}),
      NEXT_PUBLIC_BUZZARD_API_URL: location.origin,
      NEXT_PUBLIC_SALES_ENABLED: "0",
      NEXT_PUBLIC_SQLITE_STORE: "0",
    };
    (globalThis as unknown as { process: { env: Record<string, string>; nextTick: (fn: () => void) => void; browser: boolean } }).process = {
      ...(current || {}),
      env,
      nextTick: (fn) => queueMicrotask(fn),
      browser: true,
    };
    sessionStorage.setItem("buzzard_account_token", token);
    localStorage.setItem(
      "buzzard_consent_v1",
      JSON.stringify({ necessary: true, analytics: false, marketing: false, updatedAt: "2026-12-13T00:00:00.000Z" })
    );
  }, FIXTURE_TOKEN);

  await page.route("**/api/account/**", async (route) => {
    const request = route.request();
    const header = request.headers().authorization || "";
    if (header !== `Bearer ${FIXTURE_TOKEN}`) {
      await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ success: false, errorKey: "account.auth.required" }) });
      return;
    }
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/api/account/me")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE_ME) });
      return;
    }
    if (path.endsWith("/api/account/orders")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE_ORDERS) });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, orders: [], addresses: [], productIds: [] }) });
  });
}

async function measureAccount(page: Page) {
  return page.evaluate(() => {
    const unusable: string[] = [];
    const clipped: string[] = [];
    const covered: string[] = [];
    const labelOf = (el: Element) => (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 48);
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
    for (const el of document.querySelectorAll(".account-app button, .account-app a")) {
      if (parked(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      const center = rect.left + rect.width / 2;
      const intersects = rect.right > 1 && rect.left < window.innerWidth - 1;
      if (intersects && (center < -1 || center > window.innerWidth + 1) && !inScroller(el) && unusable.length < 6) {
        unusable.push(labelOf(el));
      }
      if (covered.length < 6 && center > 1 && center < window.innerWidth - 1 && rect.top > 1 && rect.bottom < window.innerHeight - 1) {
        const hit = document.elementFromPoint(center, rect.top + rect.height / 2);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          const hitStyle = getComputedStyle(hit);
          if (hitStyle.position === "fixed" || hitStyle.position === "sticky") covered.push(`${labelOf(el)} < ${labelOf(hit)}`);
        }
      }
    }
    for (const el of document.querySelectorAll(".account-app a, .account-app button, .account-app h1, .account-app p, .account-app small, .account-app strong")) {
      if (clipped.length >= 6 || parked(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 8 || rect.left >= window.innerWidth || rect.right <= 0) continue;
      const style = getComputedStyle(el);
      if (style.overflowX !== "hidden" && style.overflowX !== "clip" && style.textOverflow !== "ellipsis") continue;
      if (el.scrollWidth > el.clientWidth + 8) clipped.push(labelOf(el));
    }
    return {
      path: location.pathname,
      dir: document.documentElement.dir,
      accountApp: Boolean(document.querySelector(".account-app")),
      overflow: offenders.length > 0,
      offenders,
      unusable,
      clipped,
      covered,
    };
  });
}

test.describe("signed-in account shell", () => {
  test("fixture session keeps .account-app inside every required width", async ({ page }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });
    await installFixtureSession(page);

    const hard: string[] = [];
    const notes: string[] = [];

    async function sweep(label: string) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/konto/", { waitUntil: "domcontentloaded" });
        await expect(page.locator(".account-app")).toBeVisible();
        await expect(page.locator(".account-welcome")).toContainText(FIXTURE_EMAIL);
        await expect(page.locator(".account-app button")).toContainText(/.+/);
        const measured = await measureAccount(page);
        expect(measured.path.startsWith("/konto"), `${label} ${width}px path ${measured.path}`).toBe(true);
        expect(measured.accountApp).toBe(true);
        if (label === "rtl") expect(measured.dir, `rtl dir at ${width}px`).toBe("rtl");
        if (label === "ltr") expect(measured.dir, `ltr dir at ${width}px`).toBe("ltr");
        if (measured.overflow) hard.push(`${label} ${width}px overflow ${measured.offenders.join(" | ")}`);
        if (measured.unusable.length) hard.push(`${label} ${width}px unusable ${measured.unusable.join(" | ")}`);
        if (measured.clipped.length) notes.push(`${label} ${width}px clipped ${measured.clipped.join(" | ")}`);
        if (measured.covered.length) notes.push(`${label} ${width}px covered ${measured.covered.join(" | ")}`);
      }
    }

    await sweep("ltr");
    await page.evaluate(() => {
      localStorage.setItem("buzzard_locale", "ar");
      localStorage.setItem("buzzard_locale_manual", "1");
    });
    await sweep("rtl");

    await page.evaluate(() => {
      sessionStorage.removeItem("buzzard_account_token");
      localStorage.removeItem("buzzard_locale");
      localStorage.removeItem("buzzard_locale_manual");
      localStorage.removeItem("buzzard_consent_v1");
    });

    if (notes.length || hard.length) {
      console.log(`[account-shell-notes]\n${notes.join("\n")}\n[account-shell-hard]\n${hard.join("\n")}`);
    }
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(hard, hard.join("\n")).toEqual([]);
  });
});
