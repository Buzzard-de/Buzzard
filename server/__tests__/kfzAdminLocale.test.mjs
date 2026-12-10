import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import bridge from "../../data/taxonomy/kfz_shop_bridge.json";
import { kfzLabel } from "../../lib/categories/kfz-labels.ts";
import { kfzLabels } from "../../lib/categories/kfz-labels.generated.ts";
import { translate } from "../../lib/i18n/translations.ts";
import { localizePublicProduct } from "../../lib/products/i18n.ts";

const TECHNICAL_AR = new Set(["Common Rail", "G12evo", "AdBlue", "Matrix LED", "Bluetooth"]);

describe("KFZ, search and admin language slots", () => {
  it("translates every stored KFZ name without copying Turkish letters into German or English", () => {
    expect(kfzLabel("Motor", "en")).toBe("Engine");
    expect(kfzLabel("Motor", "ar")).toMatch(/[\u0600-\u06FF]/);
    expect(kfzLabel("Yağ pompası", "tr")).toBe("Yağ pompası");
    expect(kfzLabel("Yağ pompası", "en")).toBe("Oil Pump");
    expect(kfzLabel("Yağ pompası", "de")).toBe("Öl Pumpe");
    expect(kfzLabel("not-a-real-kfz-name", "en")).toBe("");

    for (const main of bridge.mains) {
      for (const locale of ["de", "en", "tr", "ar"]) {
        const label = kfzLabel(main.name_de, locale);
        expect(label.length, main.name_de).toBeGreaterThan(0);
        if (locale === "de" || locale === "en") {
          expect(label, main.name_de).not.toMatch(/[ğĞşŞıİçÇ]/);
        }
      }
      expect(kfzLabel(main.name_de, "ar"), main.name_de).toMatch(/[\u0600-\u06FF]/);
    }

    for (const [name, row] of Object.entries(kfzLabels)) {
      expect(row.complete, name).toBe(true);
      expect(row.de, name).not.toMatch(/[ğĞşŞıİçÇ]/);
      expect(row.en, name).not.toMatch(/[ğĞşŞıİçÇ]/);
      if (!TECHNICAL_AR.has(row.ar) && /[A-Za-z\u0600-\u06FF]/.test(row.ar)) {
        expect(row.ar, name).toMatch(/[\u0600-\u06FF]|^(?:[A-Z0-9][A-Z0-9 .&/+()-]*)$/);
      }
    }
  });

  it("localizes a catalog search hit and keeps the brand", () => {
    const english = localizePublicProduct(
      {
        id: "bremsscheibe-280",
        sku: "ATE-280",
        name: "Bremsscheibe Vorderachse 280mm",
        brand: "ATE",
        shortDescription: "Deutsch",
        description: "Deutsch",
        seo: { title: "Deutsch", description: "Deutsch", slug: "bremsscheibe" },
        url: "/produkt/bremsscheibe-vorderachse-280mm/",
        price: 1,
        stock: 1,
        stockStatus: "in_stock",
        vatRate: 19,
        images: [],
        variants: [],
        attributes: {},
        documents: [],
      },
      "en"
    );
    expect(english.name).toBe("Front Brake Disc 280mm");
    expect(english.brand).toBe("ATE");
    expect(readFileSync(new URL("../../components/SearchAutocomplete.tsx", import.meta.url), "utf8")).toContain(
      "localizePublicProduct"
    );
  });

  it("resolves admin chrome in each locale without changing nav slugs", () => {
    const keys = ["admin.logout", "admin.itemProducts", "admin.itemOrders", "admin.loginSubtitle", "admin.signIn"];
    for (const key of keys) {
      for (const locale of ["en", "tr", "ar"]) {
        const value = translate(locale, key);
        expect(value).not.toBe(key);
        expect(value).not.toBe(translate("de", key));
      }
    }
    const nav = readFileSync(new URL("../../lib/admin/nav.config.mjs", import.meta.url), "utf8");
    expect(nav).toContain('slug: "products"');
    expect(nav).toContain('slug: "orders"');
    expect(nav).toContain("label: \"Produkte\"");
    expect(translate("en", "store.add")).toBe("Add to cart");
    expect(translate("tr", "store.inactiveTitle")).toBe("Mağaza aktif değil");
    expect(translate("ar", "store.signInToOrder")).toMatch(/[\u0600-\u06FF]/);
    expect(translate("de", "store.hero")).toContain("SQLite");
  });
});
