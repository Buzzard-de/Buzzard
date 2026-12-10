import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogs, translate } from "../../lib/i18n/translations.ts";
import { categoryLabelsAr } from "../../lib/categories/translations/ar.generated.ts";
import { categoryLabelsDe } from "../../lib/categories/translations/de.generated.ts";
import { categoryLabelsEn } from "../../lib/categories/translations/en.generated.ts";
import { categoryLabelsTr } from "../../lib/categories/translations/tr.generated.ts";
import { countryDisplayName } from "../../lib/market/country-names.ts";

const locales = ["de", "en", "tr", "ar"];
const keys = [
  "topBar.catalogCategories",
  "topBar.aria",
  "footer.help",
  "footer.terms",
  "consent.acceptAll",
  "consent.text",
  "header.tagline",
  "header.homeAria",
  "nav.home",
  "nav.offers",
  "nav.brands",
  "home.categoryDiscovery",
  "home.allCategories",
  "home.campaigns",
  "home.highlights",
  "home.catalogNotice",
  "home.catalogStatus",
  "home.trustCatalog",
  "home.camp1Title",
  "home.camp2Title",
  "service.customer",
  "service.help",
  "category.notFound",
  "category.breadcrumb",
  "category.subAvailable",
  "category.kfzSubCount",
  "category.kfzGroups",
  "category.kfzSummary",
  "category.kfzOpen",
  "category.kfzCompetitorCount",
  "category.liveCatalog",
  "category.tecdocFilter",
  "category.sort",
  "category.results",
  "search.sortDefault",
  "search.sortBestseller",
];

describe("homepage and category locale slots", () => {
  it("resolves every new key inside its own locale", () => {
    for (const locale of locales) {
      for (const key of keys) {
        const value = translate(locale, key);
        expect(value, `${locale} ${key}`).not.toBe(key);
        if (locale !== "de") {
          expect(value, `${locale} ${key} falls through to German`).not.toBe(translate("de", key));
        }
      }
    }
  });

  it("keeps every interface key inside its own locale", () => {
    function leafKeys(tree, prefix = "") {
      const out = [];
      for (const [key, value] of Object.entries(tree)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === "string") out.push(path);
        else out.push(...leafKeys(value, path));
      }
      return out;
    }
    const german = new Set(leafKeys(catalogs.de));
    for (const locale of locales) {
      const own = new Set(leafKeys(catalogs[locale]));
      const missing = [...german].filter((key) => !own.has(key));
      expect(missing, `${locale} missing ${missing.slice(0, 12).join(", ")}`).toEqual([]);
      for (const key of own) {
        expect(translate(locale, key), key).not.toBe(key);
      }
    }
  });

  it("keeps category names in their own language slot", () => {
    const ids = Object.keys(categoryLabelsDe);
    expect(Object.keys(categoryLabelsEn)).toEqual(ids);
    expect(Object.keys(categoryLabelsTr)).toEqual(ids);
    expect(Object.keys(categoryLabelsAr)).toEqual(ids);
    expect(categoryLabelsTr["cat-01-01"]).toBe("Kadın Giyim");
    expect(categoryLabelsDe["cat-01-01"]).toBe("Damenbekleidung");
    expect(categoryLabelsEn["cat-01-01"]).toBe("Women's Clothing");
    expect(categoryLabelsAr["cat-01-01"]).toMatch(/[\u0600-\u06FF]/);
    expect(categoryLabelsEn["cat-05-01"]).toBe("Engine Oils & Fluids");
    expect(categoryLabelsDe["cat-01-01-01"]).toBe("Kleid");
    expect(categoryLabelsEn["cat-02-03-07"]).toBe("Eyeshadow");
    for (const id of ids) {
      expect(categoryLabelsDe[id]).not.toMatch(/[ğĞşŞıİçÇ]/);
      expect(categoryLabelsEn[id]).not.toMatch(/[ğĞşŞıİçÇ]/);
    }
  });

  it("shows country names in the selected language", () => {
    expect(countryDisplayName("DE", "de")).toBe("Deutschland");
    expect(countryDisplayName("DE", "en")).toBe("Germany");
    expect(countryDisplayName("DE", "tr")).toBe("Almanya");
    expect(countryDisplayName("IE", "tr")).toBe("İrlanda");
    expect(countryDisplayName("FR", "ar")).toMatch(/[\u0600-\u06FF]/);
  });

  it("keeps hardcoded German chrome out of the homepage sections", () => {
    const files = [
      "components/home/HomeCategoryDiscovery.tsx",
      "components/home/HomeCampaigns.tsx",
      "components/home/HomeTrustReviews.tsx",
      "components/ServiceBar.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/Kategorien entdecken|Aktionen &|Shop-Status|KUNDENSERVICE/);
    }
  });
});
