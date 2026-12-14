/**
 * Part 23 — XML feed supplier adapter (dry-run, network blocked).
 */
const { XMLParser } = require("fast-xml-parser");
const { DryRunSupplierAdapter } = require("./dryRunSupplierAdapter");
const { SUPPLIER_ADAPTER_FORMAT, SUPPLIER_CAPABILITY } = require("../../core/supplierIntegrationConstants");

const XML_CAPABILITIES = [
  SUPPLIER_CAPABILITY.CATALOG,
  SUPPLIER_CAPABILITY.PRICE,
  SUPPLIER_CAPABILITY.STOCK,
  SUPPLIER_CAPABILITY.GTIN,
  SUPPLIER_CAPABILITY.MPN,
  SUPPLIER_CAPABILITY.BRAND,
  SUPPLIER_CAPABILITY.IMAGES,
  SUPPLIER_CAPABILITY.CATEGORIES,
  SUPPLIER_CAPABILITY.XML,
];

class XmlSupplierAdapter extends DryRunSupplierAdapter {
  constructor({ id = "xml-supplier-dry", name = "XML Feed Supplier (Dry-Run)", credentialsConfigured = false } = {}) {
    super({
      id,
      name,
      format: SUPPLIER_ADAPTER_FORMAT.XML,
      capabilities: XML_CAPABILITIES,
      credentialsConfigured,
      config: { transport: "XML", networkBlocked: true },
    });
  }

  validateConfiguration() {
    const base = super.validateConfiguration();
    return {
      ...base,
      transport: "xml",
      feedType: "XML",
    };
  }

  parseLocalFeed(xmlText) {
    const inspected = this.inspectLocalPayload(xmlText);
    if (inspected.ok !== true) return inspected;
    let parsed;
    try {
      parsed = new XMLParser({ ignoreAttributes: false }).parse(inspected.body);
    } catch {
      return this.sealLocalFeed({ ok: false, code: "malformed_feed", format: "xml", records: [], rejected: [] });
    }
    const list = parsed?.products?.product ?? parsed?.catalog?.product ?? parsed?.feed?.item;
    const rows = Array.isArray(list) ? list : list && typeof list === "object" ? [list] : [];
    const records = [];
    const rejected = [];
    rows.forEach((row, index) => {
      const sku = String(row.sku || row.supplier_sku || "").trim();
      if (!sku) {
        rejected.push({ index, code: "sku_required" });
        return;
      }
      const amount = Number(row.price ?? row.supplier_price?.amount);
      this.keepIntake(this.normalizeProduct({
        supplier_sku: sku,
        name: row.name || row.title || "",
        ean_gtin: row.gtin || row.ean || row.ean_gtin ? String(row.gtin || row.ean || row.ean_gtin) : null,
        mpn: row.mpn || null,
        brand: row.brand || null,
        supplier_category: row.category || row.supplier_category || null,
        supplier_price: { amount: Number.isFinite(amount) ? amount : null, currency: row.currency || "EUR" },
        stock: row.stock,
        images: row.images ? [].concat(row.images) : [],
      }), index, records, rejected);
    });
    if (records.length === 0) {
      return this.sealLocalFeed({ ok: false, code: "no_valid_rows", format: "xml", records: [], rejected });
    }
    return this.sealLocalFeed({ ok: true, code: "parsed", format: "xml", records, rejected });
  }
}

module.exports = { XmlSupplierAdapter };
