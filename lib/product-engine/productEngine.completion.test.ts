import { beforeEach, describe, expect, it } from "vitest";
import type { ProductEngineProduct } from "./types";
import {
  archiveProductSafe,
  assignProductCategorySafe,
  canTransitionStatus,
  createProduct,
  createProductSafe,
  getProduct,
  getProductAttributesSafe,
  getProductEngineSafetyStatus,
  getProductSafe,
  isolateProductRegistryForTests,
  listProductsSafe,
  removeProductSafe,
  sanitizeClientProductUpdate,
  setProductAttributesSafe,
  setProductStatus,
  setProductStatusSafe,
  updateProduct,
  updateProductSafe,
  validateProduct,
  validateProductAttributes,
  validateProductCategoryAssignment,
  validateProductSafe,
} from "./index";
import { clearProductEvents } from "./events";

function buildProduct(overrides: Partial<ProductEngineProduct> = {}): ProductEngineProduct {
  const now = "2026-12-20T00:00:00.000Z";
  return {
    productId: "g01-prod-001",
    sku: "BUZ-G01-000001",
    ean: "4006633001236",
    gtin: "4006633001236",
    brand: "Buzzard Test",
    categoryId: "cat-05-01",
    subcategoryId: "cat-05",
    productType: "automotive",
    status: "DRAFT",
    images: [{ url: "/images/g01-oil.png", alt: "Oil", sortOrder: 0, type: "MAIN" }],
    technicalData: { viscosity: "5W-30", capacity: "5L", acea: "C3", api: "SN" },
    compatibility: [],
    translations: [{ locale: "de-DE", name: "Motoröl 5W-30 Test" }],
    supplierOffers: [
      {
        supplierId: "sup-local",
        supplierSku: "SUP-G01-1",
        supplierPrice: 12.5,
        currency: "EUR",
        stock: 8,
        lastUpdated: now,
        source: "local-fixture",
        sourceType: "MANUAL",
      },
    ],
    pricing: {
      supplierCost: 12.5,
      shippingCost: 0,
      marketplaceFee: 0,
      paymentFee: 0,
      vat: 0.19,
      margin: 0.11,
      customerPrice: 19.9,
      currency: "EUR",
    },
    stock: { quantity: 8, availability: "IN_STOCK", lastUpdated: now },
    availability: [],
    seo: [{ locale: "de-DE", slug: "motoroel-g01-test" }],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Product Engine completion — safety envelope", () => {
  it("keeps live false and blocks sales and stock buy", () => {
    const safety = getProductEngineSafetyStatus();
    expect(safety.ok).toBe(true);
    expect(safety.live).toBe(false);
    expect(safety.dryRun).toBe(true);
    expect(safety.data?.salesEnabled).toBe(false);
    expect(safety.data?.stockBuy).toBe("BLOCKED");
    expect(safety.data?.realMoneyMovement).toBe(false);
  });
});

describe("Product Engine completion — validation", () => {
  it("accepts a complete local product", () => {
    const result = validateProduct(buildProduct());
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects missing sku, brand, and category", () => {
    const result = validateProduct(buildProduct({ sku: "", brand: "", categoryId: "" }));
    expect(result.valid).toBe(false);
    expect(result.status).toBe("PENDING_REVIEW");
    expect(result.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining(["SKU_MISSING", "BRAND_MISSING", "CATEGORY_MISSING"])
    );
  });

  it("rejects invalid sku, ean format, price, stock, and supplier offer", () => {
    const result = validateProduct(
      buildProduct({
        sku: "??",
        ean: "ABC",
        pricing: {
          supplierCost: 1,
          shippingCost: 0,
          marketplaceFee: 0,
          paymentFee: 0,
          vat: 0.19,
          margin: 0.1,
          customerPrice: 0,
          currency: "EUR",
        },
        stock: { quantity: -1, availability: "UNKNOWN", lastUpdated: "2026-12-20T00:00:00.000Z" },
        supplierOffers: [
          {
            supplierId: "",
            supplierSku: "",
            supplierPrice: -4,
            currency: "",
            stock: -2,
            lastUpdated: "2026-12-20T00:00:00.000Z",
            source: "bad",
            sourceType: "MANUAL",
          },
        ],
      })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining([
        "SKU_INVALID",
        "EAN_INVALID",
        "PRICE_INVALID",
        "STOCK_INVALID",
        "SUPPLIER_OFFER_INVALID",
      ])
    );
  });

  it("warns on catalog EAN checksum mismatch without failing closed fixtures", () => {
    const result = validateProduct(buildProduct({ ean: "4006633001234", gtin: "4006633001234" }));
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.code === "EAN_CHECKSUM")).toBe(true);
  });

  it("returns a contract envelope from validateProductSafe", () => {
    const ok = validateProductSafe(buildProduct());
    expect(ok.ok).toBe(true);
    expect(ok.live).toBe(false);
    expect(ok.dryRun).toBe(true);

    const failed = validateProductSafe(buildProduct({ sku: "" }));
    expect(failed.ok).toBe(false);
    expect(failed.code).toBe("VALIDATION_FAILED");
    expect(failed.live).toBe(false);
  });
});

describe("Product Engine completion — categories and attributes", () => {
  it("accepts catalog lineage used by existing category_ids parent links", () => {
    const result = validateProductCategoryAssignment("cat-05-01", "cat-05");
    expect(result.valid).toBe(true);
  });

  it("rejects a subcategory from another catalog branch", () => {
    const result = validateProductCategoryAssignment("cat-05-01", "cat-05-03");
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === "CATEGORY_LINEAGE_MISMATCH")).toBe(true);
  });

  it("warns when recommended category attributes are missing", () => {
    const result = validateProductAttributes(buildProduct({ technicalData: { viscosity: "5W-30" } }));
    expect(result.valid).toBe(true);
    expect(result.warnings.some((w) => w.code === "ATTRIBUTE_MISSING")).toBe(true);
  });

  it("rejects invalid attribute keys and negative diameters", () => {
    const result = validateProductAttributes(
      buildProduct({ technicalData: { "bad key": "x", diameter: -280 } })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining(["ATTRIBUTE_KEY_INVALID", "ATTRIBUTE_NEGATIVE"])
    );
  });
});

describe("Product Engine completion — lifecycle", () => {
  it("allows the documented review and stock transitions", () => {
    expect(canTransitionStatus("DRAFT", "PENDING_REVIEW")).toBe(true);
    expect(canTransitionStatus("PENDING_REVIEW", "ACTIVE")).toBe(true);
    expect(canTransitionStatus("ACTIVE", "OUT_OF_STOCK")).toBe(true);
    expect(canTransitionStatus("OUT_OF_STOCK", "PAUSED")).toBe(true);
    expect(canTransitionStatus("PAUSED", "OUT_OF_STOCK")).toBe(true);
    expect(canTransitionStatus("DISCONTINUED", "PENDING_REVIEW")).toBe(true);
    expect(canTransitionStatus("ARCHIVED", "ACTIVE")).toBe(false);
    expect(canTransitionStatus("DRAFT", "ACTIVE")).toBe(false);
  });
});

describe("Product Engine completion — data management", () => {
  beforeEach(() => {
    isolateProductRegistryForTests();
    clearProductEvents();
  });

  it("creates, reads, updates, and lists a local product without a database", () => {
    const created = createProductSafe(buildProduct());
    expect(created.ok).toBe(true);
    expect(created.live).toBe(false);
    expect(created.data?.productId).toBe("g01-prod-001");

    const fetched = getProductSafe("g01-prod-001");
    expect(fetched.ok).toBe(true);
    expect(fetched.data?.sku).toBe("BUZ-G01-000001");

    const updated = updateProductSafe("g01-prod-001", {
      translations: [{ locale: "de-DE", name: "Motoröl 5W-30 aktualisiert" }],
    });
    expect(updated.ok).toBe(true);
    expect(updated.data?.translations[0]?.name).toContain("aktualisiert");

    const listed = listProductsSafe();
    expect(listed.data).toHaveLength(1);
  });

  it("rejects duplicate sku and missing products with structured errors", () => {
    expect(createProductSafe(buildProduct()).ok).toBe(true);
    const duplicate = createProductSafe(buildProduct({ productId: "g01-prod-002" }));
    expect(duplicate.ok).toBe(false);
    expect(duplicate.code).toBe("DUPLICATE_SKU");
    expect(duplicate.live).toBe(false);

    const missing = getProductSafe("does-not-exist");
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("PRODUCT_NOT_FOUND");
  });

  it("assigns a valid category and stores attributes", () => {
    createProduct(buildProduct());
    const assigned = assignProductCategorySafe("g01-prod-001", "cat-05-03", "cat-05");
    expect(assigned.ok).toBe(true);
    expect(assigned.data?.categoryId).toBe("cat-05-03");

    const attrs = setProductAttributesSafe("g01-prod-001", { diameter: 280, axlePosition: "front" });
    expect(attrs.ok).toBe(true);
    const read = getProductAttributesSafe("g01-prod-001");
    expect(read.data?.diameter).toBe(280);
  });

  it("blocks invalid category assignment and invalid attributes", () => {
    createProduct(buildProduct());
    const badCategory = assignProductCategorySafe("g01-prod-001", "cat-05-01", "cat-05-03");
    expect(badCategory.ok).toBe(false);
    expect(badCategory.code).toBe("CATEGORY_INVALID");
    expect(getProduct("g01-prod-001")?.categoryId).toBe("cat-05-01");

    const badAttr = setProductAttributesSafe("g01-prod-001", { "bad key": "nope" });
    expect(badAttr.ok).toBe(false);
    expect(badAttr.code).toBe("ATTRIBUTE_INVALID");
  });

  it("enforces lifecycle transitions and activation validation", () => {
    createProduct(buildProduct({ status: "DRAFT" }));
    const skipReview = setProductStatusSafe("g01-prod-001", "ACTIVE");
    expect(skipReview.ok).toBe(false);
    expect(skipReview.code).toBe("INVALID_TRANSITION");

    expect(setProductStatusSafe("g01-prod-001", "PENDING_REVIEW").ok).toBe(true);
    expect(setProductStatusSafe("g01-prod-001", "ACTIVE").ok).toBe(true);
    expect(getProduct("g01-prod-001")?.status).toBe("ACTIVE");

    const invalid = createProduct(
      buildProduct({ productId: "g01-prod-bad", sku: "BUZ-G01-000099", ean: "4006633001243", gtin: "4006633001243", status: "PENDING_REVIEW", brand: "" })
    );
    expect(invalid.status).toBe("PENDING_REVIEW");
    const blocked = setProductStatusSafe("g01-prod-bad", "ACTIVE");
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe("ACTIVATION_BLOCKED");
    expect(setProductStatus("g01-prod-bad", "ACTIVE")?.status).toBe("PENDING_REVIEW");
  });

  it("archives then removes only draft or archived local records", () => {
    createProduct(buildProduct({ status: "DRAFT" }));
    expect(removeProductSafe("g01-prod-001").ok).toBe(true);

    createProduct(buildProduct({ productId: "g01-prod-arch", sku: "BUZ-G01-000002", ean: "4006633001243", gtin: "4006633001243" }));
    setProductStatus("g01-prod-arch", "PENDING_REVIEW");
    setProductStatus("g01-prod-arch", "ACTIVE");
    expect(removeProductSafe("g01-prod-arch").ok).toBe(false);
    expect(archiveProductSafe("g01-prod-arch").ok).toBe(true);
    expect(removeProductSafe("g01-prod-arch").ok).toBe(true);
  });

  it("does not let a client patch status, price, or stock", () => {
    const existing = createProduct(buildProduct({ status: "DRAFT" }));
    const sanitized = sanitizeClientProductUpdate(existing, {
      status: "ACTIVE",
      pricing: { ...existing.pricing, customerPrice: 1 },
      stock: { ...existing.stock, quantity: 999 },
      brand: "Client Brand",
    });
    expect(sanitized.status).toBe("DRAFT");
    expect(sanitized.pricing?.customerPrice).toBe(19.9);
    expect(sanitized.stock?.quantity).toBe(8);
    expect(sanitized.brand).toBe("Client Brand");

    const updated = updateProduct(existing.productId, {
      status: "ACTIVE",
      pricing: { ...existing.pricing, customerPrice: 1 },
    });
    expect(updated?.status).toBe("DRAFT");
    expect(updated?.pricing.customerPrice).toBe(19.9);
  });
});
