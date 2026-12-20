/**
 * G10 final-wave dry-run tests.
 * Isolated persistence only. No network. No catalog database.
 */

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const CREDENTIAL_KEYS = [
  "PAYPAL_CLIENT_ID",
  "PAYPAL_CLIENT_SECRET",
  "PAYPAL_WEBHOOK_ID",
  "DEUTSCHE_BANK_CLIENT_ID",
  "DEUTSCHE_BANK_CLIENT_SECRET",
  "SEPA_CREDITOR_ID",
  "BANK_ACCOUNT_IBAN",
  "DHL_API_KEY",
  "DPD_API_KEY",
  "GLS_API_KEY",
  "HERMES_API_KEY",
  "UPS_CLIENT_ID",
  "UPS_CLIENT_SECRET",
  "AMAZON_LOGISTICS_API_KEY",
  "BUZZARD_SALES_ENABLED",
  "BUZZARD_LIVE_PAYMENTS",
  "G10_PAYLOG_STORE_PATH",
];

const savedEnv = {};
let storePath;

function clearCredentials() {
  for (const key of CREDENTIAL_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  process.env.BUZZARD_SALES_ENABLED = "0";
}

function restoreCredentials() {
  for (const key of CREDENTIAL_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
}

function assertDryRun(result) {
  assert.equal(result.live, false);
  assert.equal(result.dryRun, true);
  assert.equal(result.realMoneyMovement, false);
}

const isolated = require("./paylogIsolatedStore");
const facade = require("./paymentLogisticsFacade");
const paymentStatus = require("./paymentStatus");
const paymentVerification = require("./paymentVerification");
const refundIntegration = require("./refundIntegration");
const paymentAudit = require("./paymentAudit");
const paypalAdapter = require("./paypalAdapter");
const carrierOperations = require("../../logistics/carrierOperations");
const amazonLogisticsAdapter = require("../../logistics/amazonLogisticsAdapter");
const orderTracking = require("../../logistics/orderTracking");
const returnShipping = require("../../logistics/returnShipping");

describe("G10 final-wave payment and logistics dry-run", () => {
  beforeEach(() => {
    clearCredentials();
    storePath = path.join(os.tmpdir(), `g10-paylog-test-${process.pid}-${Date.now()}.sqlite`);
    process.env.G10_PAYLOG_STORE_PATH = storePath;
    isolated.reopen(storePath);
    facade.resetAll();
  });

  afterEach(() => {
    facade.resetAll();
    isolated.closeStore();
    restoreCredentials();
    for (const suffix of ["", "-wal", "-shm"]) {
      try {
        fs.unlinkSync(storePath + suffix);
      } catch {
        /* absent */
      }
    }
  });

  it("does not mention catalog databases or live HTTP helpers in new modules", () => {
    const files = [
      path.join(__dirname, "paylogIsolatedStore.js"),
      path.join(__dirname, "paymentAudit.js"),
      path.join(__dirname, "paymentVerification.js"),
      path.join(__dirname, "refundIntegration.js"),
      path.join(__dirname, "../../logistics/orderTracking.js"),
      path.join(__dirname, "../../logistics/amazonLogisticsAdapter.js"),
      path.join(__dirname, "../../../plugins/finalWaveG10PaymentLogistics.js"),
    ];
    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      assert.equal(source.includes("buzzard.db"), false, file);
      assert.equal(/\bfetch\s*\(/.test(source), false, file);
      assert.equal(source.includes("https.request"), false, file);
    }
  });

  it("persists local payment status in the isolated store", async () => {
    const created = await paypalAdapter.createOrder(
      { orderId: "ord-persist-1", amount: 21, currency: "EUR", idempotencyKey: "persist-1" },
      {}
    );
    assertDryRun(created);
    assert.equal(created.paid, false);
    const paymentId = created.payment.paymentId;

    isolated.closeStore();
    isolated.reopen(storePath);
    const loaded = paymentStatus.getPaymentStatus({ paymentId });
    assert.equal(loaded.ok, true);
    assert.equal(loaded.payment.orderId, "ord-persist-1");
    assert.equal(loaded.paid, false);
    assert.equal(loaded.persisted, true);
    assert.equal(loaded.storePath, storePath);
  });

  it("refuses protected catalog paths for isolated persistence", () => {
    isolated.closeStore();
    assert.throws(() => isolated.reopen("/workspace/server/data/buzzard.db"), /PROTECTED_PATH_REFUSED|ISOLATED_PATH_REQUIRED/);
    isolated.reopen(storePath);
  });

  it("payment verification keeps client paid non-authoritative and missing credentials external", async () => {
    const created = await paypalAdapter.createOrder({ orderId: "ord-verify-1", amount: 11, currency: "EUR" }, {});
    const local = paymentVerification.verifyLocal({
      paymentId: created.payment.paymentId,
      clientStatus: "paid",
      expectedAmount: 11,
    });
    assertDryRun(local);
    assert.equal(local.ok, true);
    assert.equal(local.verified, false);
    assert.equal(local.paid, false);
    assert.equal(local.clientAccepted, false);

    const mismatch = paymentVerification.verifyLocal({
      paymentId: created.payment.paymentId,
      expectedAmount: 99,
    });
    assert.equal(mismatch.ok, false);
    assert.equal(mismatch.code, "AMOUNT_MISMATCH");

    const provider = paymentVerification.verifyProvider({
      provider: "paypal",
      paymentId: created.payment.paymentId,
    });
    assert.equal(provider.ok, false);
    assert.equal(provider.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(provider.verified, false);
    assert.equal(provider.paid, false);
  });

  it("refund integration records locally and never moves money", async () => {
    const created = await paypalAdapter.createOrder({ orderId: "ord-refund-1", amount: 18, currency: "EUR" }, {});
    const recorded = refundIntegration.recordRefund({ paymentId: created.payment.paymentId, amount: 18 });
    assertDryRun(recorded);
    assert.equal(recorded.ok, true);
    assert.equal(recorded.realRefund, false);
    assert.equal(recorded.refund.realRefund, false);

    const issued = refundIntegration.issueRefund({ paymentId: created.payment.paymentId });
    assert.equal(issued.ok, false);
    assert.equal(issued.realRefund, false);
    assert.equal(issued.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(issued.realMoneyMovement, false);
  });

  it("payment audit persists dry-run events", async () => {
    const created = await paypalAdapter.createOrder({ orderId: "ord-audit-1", amount: 9, currency: "EUR" }, {});
    const listed = paymentAudit.list({ paymentId: created.payment.paymentId });
    assertDryRun(listed);
    assert.equal(listed.ok, true);
    assert.ok(listed.count >= 1);
    assert.equal(listed.events[0].paymentId, created.payment.paymentId);
    assert.equal(listed.persisted, true);
  });

  it("Amazon Logistics quotes, dry-run ships, tracks locally, and refuses labels", () => {
    const listed = carrierOperations.listSupportedCarriers();
    assert.ok(listed.carriers.some((row) => row.id === "amazon"));
    const wave1 = carrierOperations.listCarriers();
    assert.deepEqual(
      wave1.carriers.map((row) => row.id),
      ["dhl", "dpd", "gls", "hermes", "ups"]
    );

    const quoted = amazonLogisticsAdapter.quote({ country: "DE", weightKg: 1 });
    assertDryRun(quoted);
    assert.equal(quoted.ok, true);
    assert.equal(quoted.labelPurchased, false);

    const shipped = amazonLogisticsAdapter.createShipmentDryRun({
      orderId: "ord-amz-1",
      recipient: "Ada Lovelace",
      postalCode: "10115",
    });
    assert.equal(shipped.ok, true);
    assert.equal(shipped.labelPurchased, false);
    assert.equal(shipped.shipmentCreated, false);
    assert.equal(shipped.externalAccessRequired, true);

    const tracked = amazonLogisticsAdapter.track({ trackingNumber: shipped.trackingNumber });
    assert.equal(tracked.ok, true);
    assert.equal(tracked.source, "LOCAL_DRY_RUN");
    assert.equal(tracked.liveTracking, false);

    const unknown = amazonLogisticsAdapter.track({ trackingNumber: "AMZUNKNOWN999" });
    assert.equal(unknown.ok, false);
    assert.equal(unknown.code, "EXTERNAL_ACCESS_REQUIRED");

    const label = amazonLogisticsAdapter.generateLabel();
    assert.equal(label.ok, false);
    assert.equal(label.labelPurchased, false);
    assert.equal(label.code, "EXTERNAL_ACCESS_REQUIRED");
  });

  it("order tracking combines local payment, shipment, and return records", async () => {
    await paypalAdapter.createOrder({ orderId: "ord-track-all", amount: 14, currency: "EUR" }, {});
    const shipped = carrierOperations.createShipmentDryRun({
      carrierId: "dhl",
      orderId: "ord-track-all",
      recipient: "Ada Lovelace",
      postalCode: "10115",
    });
    carrierOperations.recordLocalScan({ trackingNumber: shipped.trackingNumber, status: "IN_TRANSIT" });
    const returned = returnShipping.createReturnShipment({
      orderId: "ord-track-all",
      carrierId: "hermes",
      recipient: "Buzzard Returns",
      postalCode: "80331",
    });
    assert.equal(returned.ok, true);

    const tracked = orderTracking.trackOrder({ orderId: "ord-track-all" });
    assertDryRun(tracked);
    assert.equal(tracked.ok, true);
    assert.equal(tracked.paid, false);
    assert.equal(tracked.shipments.length >= 1, true);
    assert.equal(tracked.returns.length, 1);
    assert.equal(tracked.liveTracking, false);
    assert.equal(tracked.labelPurchased, false);

    const missing = orderTracking.trackOrder({ orderId: "ord-missing" });
    assert.equal(missing.ok, false);
    assert.equal(missing.code, "ORDER_TRACKING_NOT_FOUND");
  });

  it("HTTP plugin exposes dry-run payment and logistics routes", async () => {
    const plugin = require("../../../plugins/finalWaveG10PaymentLogistics");
    const routes = { GET: {}, POST: {} };
    plugin.register({
      get(route, handler) {
        routes.GET[route] = handler;
      },
      post(route, handler) {
        routes.POST[route] = handler;
      },
    });

    function mockRes() {
      return {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(body) {
          this.body = body;
          return this;
        },
      };
    }

    const statusRes = mockRes();
    routes.GET["/api/final-wave/payment-logistics"]({}, statusRes);
    assert.equal(statusRes.body.live, false);
    assert.equal(statusRes.body.dryRun, true);
    assert.equal(statusRes.body.salesEnabled, false);
    assert.equal(statusRes.body.realMoneyMovement, false);
    assert.equal(statusRes.body.labelPurchased, false);

    const createdRes = mockRes();
    await routes.POST["/api/final-wave/payment-logistics/paypal/create"](
      { body: { orderId: "ord-http-1", amount: 7, currency: "EUR" }, query: {}, params: {} },
      createdRes
    );
    assert.equal(createdRes.body.live, false);
    assert.equal(createdRes.body.paid, false);
    assert.equal(createdRes.body.realMoneyMovement, false);

    const labelRes = mockRes();
    routes.POST["/api/final-wave/payment-logistics/labels"](
      { body: { carrierId: "dhl" }, query: {}, params: {} },
      labelRes
    );
    assert.equal(labelRes.body.ok, false);
    assert.equal(labelRes.body.labelPurchased, false);

    const carriersRes = mockRes();
    routes.GET["/api/final-wave/payment-logistics/carriers"]({}, carriersRes);
    assert.equal(carriersRes.body.carriers.some((row) => row.id === "amazon"), true);
  });

  it("credentials present still block live verification, refunds, and Amazon labels", async () => {
    process.env.PAYPAL_CLIENT_ID = "paypal-test-id";
    process.env.PAYPAL_CLIENT_SECRET = "paypal-test-secret";
    process.env.AMAZON_LOGISTICS_API_KEY = "amz-test";
    const created = await paypalAdapter.createOrder({ orderId: "ord-live-block", amount: 10, currency: "EUR" }, {});
    const verified = paymentVerification.verifyProvider({
      provider: "paypal",
      paymentId: created.payment.paymentId,
    });
    assert.equal(verified.ok, false);
    assert.equal(verified.code, "LIVE_HTTP_BLOCKED");
    assert.equal(verified.paid, false);

    const refunded = refundIntegration.issueRefund({ paymentId: created.payment.paymentId });
    assert.equal(refunded.ok, false);
    assert.equal(refunded.code, "REFUND_BLOCKED");
    assert.equal(refunded.realRefund, false);

    const label = amazonLogisticsAdapter.generateLabel();
    assert.equal(label.code, "REAL_LABEL_REFUSED");
    assert.equal(label.labelPurchased, false);
  });
});
