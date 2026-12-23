const TEST_ONLY_SUPPLIER_IDS = new Set(["SUP-DEMO-001", "SUP-DEMO", "DEMO-SUP", "MOCK", "MOCK-001", "MOCK-002"]);

export function isDemoOrTestCatalogProduct(product: {
  sku?: string;
  id?: string;
  name?: string;
  title?: string;
  brand?: string;
  supplier_id?: string;
  supplier_sku?: string;
}): boolean {
  const sku = String(product.sku || "").toUpperCase();
  const id = String(product.id || "").toLowerCase();
  const title = String(product.title || product.name || "").toLowerCase();
  const brand = String(product.brand || "").toLowerCase();
  const supplierId = String(product.supplier_id || "").toUpperCase();
  const supplierSku = String(product.supplier_sku || "").toUpperCase();

  if (sku.includes("DEMO") || id.includes("demo")) return true;
  if (/^BUZ-AUTO-\d+$/.test(sku)) return true;
  if (supplierSku.startsWith("SUP-BUZ-AUTO-")) return true;
  if (TEST_ONLY_SUPPLIER_IDS.has(supplierId) || supplierId.includes("DEMO") || supplierId.startsWith("MOCK")) return true;
  if (/\bdemo\b/.test(title) || /\btestprodukt\b/.test(title)) return true;
  if (brand.includes("demo") || brand === "buzzard demo") return true;
  return false;
}
