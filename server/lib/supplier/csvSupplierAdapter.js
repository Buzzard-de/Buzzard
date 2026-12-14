/**
 * Part 23 — CSV feed supplier adapter (dry-run, network blocked).
 */
const { DryRunSupplierAdapter } = require("./dryRunSupplierAdapter");
const { SUPPLIER_ADAPTER_FORMAT, SUPPLIER_CAPABILITY } = require("../../core/supplierIntegrationConstants");

const CSV_CAPABILITIES = [
  SUPPLIER_CAPABILITY.CATALOG,
  SUPPLIER_CAPABILITY.PRICE,
  SUPPLIER_CAPABILITY.STOCK,
  SUPPLIER_CAPABILITY.GTIN,
  SUPPLIER_CAPABILITY.MPN,
  SUPPLIER_CAPABILITY.BRAND,
  SUPPLIER_CAPABILITY.CATEGORIES,
  SUPPLIER_CAPABILITY.CSV,
];

class CsvSupplierAdapter extends DryRunSupplierAdapter {
  constructor({ id = "csv-supplier-dry", name = "CSV Feed Supplier (Dry-Run)", credentialsConfigured = false } = {}) {
    super({
      id,
      name,
      format: SUPPLIER_ADAPTER_FORMAT.CSV,
      capabilities: CSV_CAPABILITIES,
      credentialsConfigured,
      config: { transport: "CSV", networkBlocked: true },
    });
  }

  validateConfiguration() {
    const base = super.validateConfiguration();
    return {
      ...base,
      transport: "csv",
      feedType: "CSV",
    };
  }

  parseLocalFeed(csvText) {
    const inspected = this.inspectLocalPayload(csvText);
    if (inspected.ok !== true) return inspected;
    const lines = inspected.body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const header = lines[0]?.split(",").map((cell) => cell.trim().toLowerCase()) || [];
    if (!header.includes("sku") && !header.includes("supplier_sku")) {
      return this.sealLocalFeed({ ok: false, code: "malformed_feed", format: "csv", records: [], rejected: [] });
    }
    const records = [];
    const rejected = [];
    lines.slice(1).forEach((line, index) => {
      const cells = line.split(",").map((cell) => cell.trim());
      if (cells.length !== header.length) {
        rejected.push({ index, code: "column_mismatch" });
        return;
      }
      const row = Object.fromEntries(header.map((name, cell) => [name, cells[cell]]));
      const sku = String(row.sku || row.supplier_sku || "").trim();
      if (!sku) {
        rejected.push({ index, code: "sku_required" });
        return;
      }
      const amount = Number(row.price);
      this.keepIntake(this.normalizeProduct({
        supplier_sku: sku,
        name: row.name || row.title || "",
        ean_gtin: row.gtin || row.ean ? String(row.gtin || row.ean) : null,
        mpn: row.mpn || null,
        brand: row.brand || null,
        supplier_category: row.category || null,
        supplier_price: { amount: Number.isFinite(amount) ? amount : null, currency: row.currency || "EUR" },
        stock: row.stock,
        images: row.images ? String(row.images).split("|").filter(Boolean) : [],
      }), index, records, rejected);
    });
    if (records.length === 0) {
      return this.sealLocalFeed({ ok: false, code: "no_valid_rows", format: "csv", records: [], rejected });
    }
    return this.sealLocalFeed({ ok: true, code: "parsed", format: "csv", records, rejected });
  }
}

module.exports = { CsvSupplierAdapter };
