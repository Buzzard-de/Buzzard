import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { executeSupplierCatalogRead, clearSupplierHttpState, getSupplierHttpAudit } = require("../lib/supplier/supplierHttpIntegration.js");
const { RealSupplierConnector, resolveConfig } = require("../lib/supplier/realSupplierConnector.js");
const { selectSupplierForOrder } = require("../lib/supplier/supplierSelectionEngine.js");
const { XmlSupplierAdapter } = require("../lib/supplier/xmlSupplierAdapter.js");
const { ApiSupplierAdapter } = require("../lib/supplier/apiSupplierAdapter.js");

const SECRET = "super-secret-key";
const SUPPLIER = "REAL-WHOLESALER-001";
const ENDPOINT = "https://api.wholesaler.de/v1/catalog";

const envBackup = { ...process.env };

function productRow() {
  return {
    supplier_sku: "WH-12345",
    name: "Bremsbelag Set Vorderachse",
    ean_gtin: "5901234123457",
    mpn: "P85073",
    brand: "ATE",
    images: ["https://cdn.supplier.de/images/p85073.jpg"],
    stock: 10,
  };
}

function acceptedBody(supplierCode = SUPPLIER) {
  return { supplierCode, products: [productRow()] };
}

function armedConfig(extra = {}) {
  return {
    supplierCode: SUPPLIER,
    apiUrl: ENDPOINT,
    _apiKeyRaw: SECRET,
    authType: "api_key",
    dryRun: false,
    liveImportEnabled: true,
    httpArmed: true,
    allowlist: [SUPPLIER],
    timeoutMs: 30,
    maxRetries: 2,
    retryDelayMs: 0,
    ...extra,
  };
}

function assertNoSecret(value) {
  expect(JSON.stringify(value)).not.toContain(SECRET);
}

afterEach(() => {
  process.env = { ...envBackup };
  clearSupplierHttpState();
});

describe("T-4.2 supplier HTTP read", () => {
  it("keeps the default path network-blocked when credentials exist", async () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    process.env.REAL_SUPPLIER_LIVE_IMPORT = "0";
    delete process.env.SUPPLIER_HTTP_ARMED;
    let called = false;
    const connector = new RealSupplierConnector({
      supplierCode: SUPPLIER,
      apiUrl: ENDPOINT,
      apiKey: SECRET,
    });
    const result = await connector.fetchCatalog({
      transport() {
        called = true;
        return { status: 200, body: acceptedBody() };
      },
    });
    expect(called).toBe(false);
    expect(result.live).toBe(false);
    expect(result.records).toEqual([]);
    expect(connector.getStatus().liveConnectionVerified).toBe(false);
    expect(connector.getStatus().canConnectLive).toBe(false);
    assertNoSecret(result);
    assertNoSecret(connector.getStatus());
  });

  it("fails closed when credentials are missing", async () => {
    let called = false;
    const result = await executeSupplierCatalogRead(armedConfig({ _apiKeyRaw: "" }), {
      transport() {
        called = true;
        return { status: 200, body: acceptedBody() };
      },
    });
    expect(called).toBe(false);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("credentials_not_configured");
    expect(result.networkAttempted).toBe(false);
    expect(result.records).toEqual([]);
  });

  it("fails closed when the supplier rejects the credentials", async () => {
    let calls = 0;
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport() {
        calls += 1;
        return { status: 401, body: { error: SECRET } };
      },
    });
    expect(calls).toBe(1);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("authenticationFailed");
    expect(result.purchased).toBe(false);
    expect(result.orderSubmitted).toBe(false);
    assertNoSecret(result);
    assertNoSecret(getSupplierHttpAudit());
  });

  it("blocks network access when the arming flag is missing", async () => {
    let called = false;
    const result = await executeSupplierCatalogRead(armedConfig({ httpArmed: false }), {
      transport() {
        called = true;
        return { status: 200, body: acceptedBody() };
      },
    });
    expect(called).toBe(false);
    expect(result.code).toBe("http_not_armed");
    expect(result.networkAttempted).toBe(false);
  });

  it("blocks network access when live import is disabled", async () => {
    let called = false;
    const result = await executeSupplierCatalogRead(armedConfig({ liveImportEnabled: false }), {
      transport() {
        called = true;
        return { status: 200, body: acceptedBody() };
      },
    });
    expect(called).toBe(false);
    expect(result.code).toBe("live_import_disabled");
    expect(result.networkAttempted).toBe(false);
  });

  it("rejects a supplier that is not on the allowlist", async () => {
    let called = false;
    const result = await executeSupplierCatalogRead(armedConfig({
      supplierCode: "UNKNOWN-SUPPLIER",
      allowlist: [SUPPLIER],
    }), {
      transport() {
        called = true;
        return { status: 200, body: acceptedBody("UNKNOWN-SUPPLIER") };
      },
    });
    expect(called).toBe(false);
    expect(result.code).toBe("supplier_not_allowlisted");
  });

  it("rejects a response for a different supplier", async () => {
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport() {
        return { status: 200, body: acceptedBody("OTHER-SUPPLIER") };
      },
    });
    expect(result.ok).toBe(false);
    expect(result.code).toBe("supplier_identity_mismatch");
    expect(result.records).toEqual([]);
    expect(result.published).toBe(false);
    expect(result.pricesChanged).toBe(false);
  });

  it("rejects an invalid stock payload", async () => {
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport() {
        return { status: 200, body: { supplierCode: SUPPLIER, products: [{ ...productRow(), stock: -1 }] } };
      },
    });
    expect(result.ok).toBe(false);
    expect(result.code).toBe("feedInvalid");
    expect(result.records).toEqual([]);
  });

  it("handles timeouts without a second operation", async () => {
    let calls = 0;
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport({ signal }) {
        calls += 1;
        return new Promise((_, reject) => {
          signal.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        });
      },
    });
    expect(result.ok).toBe(false);
    expect(result.code).toBe("timeout");
    expect(result.attempts).toBe(2);
    expect(calls).toBe(2);
    expect(result.orderSubmitted).toBe(false);
  });

  it("handles connection failures and retries the same read", async () => {
    let calls = 0;
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport() {
        calls += 1;
        const error = new Error("connect ECONNREFUSED");
        error.code = "ECONNREFUSED";
        throw error;
      },
    });
    expect(result.ok).toBe(false);
    expect(result.code).toBe("supplierUnavailable");
    expect(calls).toBe(2);
    expect(result.purchased).toBe(false);
  });

  it("accepts one validated read and does not repeat it", async () => {
    let calls = 0;
    const transport = async () => {
      calls += 1;
      if (calls === 1) return { status: 503, body: { error: "busy" } };
      return { status: 200, body: acceptedBody() };
    };
    const config = armedConfig();
    const first = await executeSupplierCatalogRead(config, { transport });
    const second = await executeSupplierCatalogRead(config, { transport });
    expect(first.ok).toBe(true);
    expect(first.liveConnectionVerified).toBe(false);
    expect(first.records).toHaveLength(1);
    expect(first.records[0].stock).toBe(10);
    expect(first.records[0].supplierSku).toBe("WH-12345");
    expect(first.purchased).toBe(false);
    expect(first.published).toBe(false);
    expect(second.duplicateOperation).toBe(true);
    expect(second.networkAttempted).toBe(false);
    expect(calls).toBe(2);
    assertNoSecret(first);
    assertNoSecret(getSupplierHttpAudit());
  });

  it("shares one in-flight read across concurrent callers", async () => {
    let calls = 0;
    const config = armedConfig();
    const transport = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { status: 200, body: acceptedBody() };
    };
    const [first, second] = await Promise.all([
      executeSupplierCatalogRead(config, { transport }),
      executeSupplierCatalogRead(config, { transport }),
    ]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(calls).toBe(1);
  });

  it("does not send the credentialed request while egress stays closed", async () => {
    const result = await executeSupplierCatalogRead(armedConfig({
      apiUrl: "https://catalog.supplier-http.invalid/v1/products",
      timeoutMs: 1000,
    }));
    expect(result.ok).toBe(false);
    expect(result.code).toBe("supplier_egress_denied");
    expect(result.networkAttempted).toBe(false);
    expect(result.liveConnectionVerified).toBe(false);
  });

  it("keeps sales locked from opening the HTTP path", async () => {
    process.env.BUZZARD_SALES_ENABLED = "1";
    let called = false;
    const result = await executeSupplierCatalogRead(armedConfig(), {
      transport() {
        called = true;
        return { status: 200, body: acceptedBody() };
      },
    });
    expect(called).toBe(false);
    expect(result.code).toBe("production_safety_blocked");
  });

  it("loads a credential from the environment without returning it", () => {
    process.env.REAL_SUPPLIER_CODE = SUPPLIER;
    process.env.REAL_SUPPLIER_API_URL = ENDPOINT;
    process.env.REAL_SUPPLIER_API_KEY = SECRET;
    process.env.SUPPLIER_HTTP_ARMED = "0";
    const config = resolveConfig();
    expect(config.apiKey).toBe("[REDACTED]");
    expect(config.httpArmed).toBe(false);
    expect(JSON.stringify({ ...config, _apiKeyRaw: "[REDACTED]" })).not.toContain(SECRET);
  });

  it("keeps XML fallback and the dry API adapter unchanged", () => {
    const picked = selectSupplierForOrder({
      lineItems: [{ sku: "DRY-SKU-001", quantity: 1 }],
      offersBySku: {
        "DRY-SKU-001": [
          { supplierId: "api-supplier-dry", unitCost: 40, stock: 8 },
          { supplierId: "xml-supplier-dry", unitCost: 42, stock: 3 },
        ],
      },
    });
    expect(picked.ok).toBe(true);
    expect(picked.lines[0].fallback.supplierId).toBe("xml-supplier-dry");
    expect(new XmlSupplierAdapter().networkBlocked).toBe(true);
    expect(new ApiSupplierAdapter().networkBlocked).toBe(true);
    expect(new ApiSupplierAdapter().validateConfiguration().dryRun).toBe(true);
  });
});
