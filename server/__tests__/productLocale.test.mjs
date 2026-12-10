import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translate } from "../../lib/i18n/translations.ts";
import { localizePublicProduct } from "../../lib/products/i18n.ts";
import { displayAttributeKey, displayAttributeValue } from "../../lib/products/attributes.ts";

const product = {
  id: "sample-missing",
  sku: "SKU-1",
  name: "Bremsscheibe Vorderachse",
  brand: "ATE",
  shortDescription: "Deutsche Kurzbeschreibung",
  description: "Deutsche Beschreibung",
  seo: { title: "Deutscher Titel", description: "Deutsche SEO", slug: "sample" },
  url: "/produkt/sample/",
  price: 10,
  stock: 1,
  stockStatus: "in_stock",
  vatRate: 19,
  images: [],
  variants: [],
  attributes: { achse: "Vorderachse", image_key: "bremsen-disc", material: "OEM-kompatibel" },
  documents: [],
};

describe("product locale slots", () => {
  it("does not copy German product text into another locale when no translation exists", () => {
    const english = localizePublicProduct(product, "en");
    expect(english.name).toBe("SKU-1");
    expect(english.shortDescription).toBe("");
    expect(english.description).toBe("");
    expect(english.seo.title).toBe("SKU-1");
    expect(english.brand).toBe("ATE");
    expect(localizePublicProduct(product, "de").name).toBe("Bremsscheibe Vorderachse");
  });

  it("uses the stored translation and keeps technical attribute labels in the selected language", () => {
    const translated = localizePublicProduct({ ...product, id: "bremsscheibe-280" }, "en");
    expect(translated.name).toBe("Front Brake Disc 280mm");
    expect(translated.name).not.toMatch(/Bremsscheibe/);
    expect(displayAttributeKey("achse", "en")).toBe("Axle");
    expect(displayAttributeKey("achse", "tr")).toBe("Aks");
    expect(displayAttributeKey("image_key", "en")).toBeNull();
    expect(displayAttributeValue("Vorderachse", "ar")).toBe("المحور الأمامي");
    expect(displayAttributeValue("OEM-kompatibel", "en")).toBe("OEM compatible");
  });

  it("keeps Arabic product copy free of broken English fragments", () => {
    const catalog = JSON.parse(readFileSync(new URL("../../data/buzzard_product_translations.json", import.meta.url), "utf8"));
    const banned = /\b(fully|synthetic|premium|universal|auxiliar|long-life|Package)\b/i;
    for (const entry of Object.values(catalog)) {
      const blob = JSON.stringify(entry.ar);
      expect(blob).not.toMatch(banned);
      expect(blob).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("resolves the new storefront keys in every locale", () => {
    const keys = [
      "product.shippingCost",
      "product.metaMissing",
      "product.attr.diameter",
      "reviews.title",
      "reviews.empty",
      "fitment.none",
      "productsPage.title",
      "notFound.title",
      "legalNotice.binding",
      "help.orderQ",
      "cart.loading",
    ];
    for (const locale of ["de", "en", "tr", "ar"]) {
      for (const key of keys) {
        const value = translate(locale, key);
        expect(value, `${locale} ${key}`).not.toBe(key);
        if (locale !== "de") expect(value).not.toBe(translate("de", key));
      }
    }
  });
});
