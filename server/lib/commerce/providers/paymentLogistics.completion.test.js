/**
 * G10 payment and logistics completion tests.
 * No network. No buzzard.db. Live flags stay false.
 */

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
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
  "BUZZARD_SALES_ENABLED",
  "BUZZARD_LIVE_PAYMENTS",
];

const savedEnv = {};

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
  assert.notEqual(result.live, true);
}

const facade = require("./paymentLogisticsFacade");
const paypalAdapter = require("./paypalAdapter");
const deutscheBankAdapter = require("./deutscheBankAdapter");
const sepaAdapter = require("./sepaAdapter");
const paymentStatus = require("./paymentStatus");
const carrierOperations = require("../../logistics/carrierOperations");
const returnShipping = require("../../logistics/returnShipping");
const shippingConnectorRegistry = require("../../logistics/shippingConnectorRegistry");
const carrierAdapter = require("../../logistics/carrierAdapter");

describe("G10 payment and logistics dry-run completion", () => {
  beforeEach(() => {
    clearCredentials();
    facade.resetAll();
  });

  afterEach(() => {
    restoreCredentials();
    facade.resetAll();
  });

  it("does not open buzzard.db from the completion modules", () => {
    const files = [
      path.join(__dirname, "paypalAdapter.js"),
      path.join(__dirname, "deutscheBankAdapter.js"),
      path.join(__dirname, "sepaAdapter.js"),
      path.join(__dirname, "paymentStatus.js"),
      path.join(__dirname, "../../logistics/carrierOperations.js"),
      path.join(__dirname, "../../logistics/returnShipping.js"),
    ];
    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      assert.equal(source.includes("buzzard.db"), false, file);
      assert.equal(/\bfetch\s*\(/.test(source), false, file);
      assert.equal(source.includes("https.request"), false, file);
    }
  });

  it("PayPal dry-run create stays unpaid and missing credentials are EXTERNAL_ACCESS_REQUIRED", async () => {
    const created = await paypalAdapter.createOrder(
      { orderId: "ord-pp-1", amount: 19.9, currency: "EUR", idempotencyKey: "pp-1" },
      {}
    );
    assertDryRun(created);
    assert.equal(created.executed, false);
    assert.equal(created.captured, false);
    assert.equal(created.paid, false);
    assert.equal(created.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(created.externalAccessRequired, true);
    assert.equal(created.realMoneyMovement, false);

    const liveStatus = paypalAdapter.retrieveLiveStatus({ paymentId: created.payment.paymentId });
    assertDryRun(liveStatus);
    assert.equal(liveStatus.ok, false);
    assert.equal(liveStatus.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(liveStatus.paid, false);

    const capture = paypalAdapter.captureOrder({ paymentId: created.payment.paymentId });
    assertDryRun(capture);
    assert.equal(capture.ok, false);
    assert.equal(capture.captured, false);
    assert.equal(capture.code, "CAPTURE_BLOCKED");

    const refund = paypalAdapter.refund({ paymentId: created.payment.paymentId });
    assert.equal(refund.ok, false);
    assert.equal(refund.realRefund, false);
    assert.equal(refund.realMoneyMovement, false);
  });

  it("PayPal approval is not capture and amount tampering is refused", async () => {
    const tampered = await paypalAdapter.createOrder(
      { orderId: "ord-pp-2", clientAmount: 1, expectedAmount: 20, amount: 20 },
      {}
    );
    assert.equal(tampered.ok, false);
    assert.equal(tampered.reason, "AMOUNT_TAMPERING");
    assert.equal(tampered.realMoneyMovement, false);

    const approved = paypalAdapter.normalizeProviderStatus({
      event_type: "CHECKOUT.ORDER.APPROVED",
      resource: { id: "PAYPAL-ORDER-1", amount: { value: "20.00", currency_code: "EUR" } },
    });
    assert.equal(approved.captured, false);
    assert.equal(approved.targetState, "PAYMENT_AUTHORIZED");
  });

  it("Deutsche Bank transfer stays local and missing credentials are not fake success", () => {
    const status = deutscheBankAdapter.operationalStatus();
    assertDryRun(status);
    assert.equal(status.externalAccessRequired, true);
    assert.equal(status.code, "EXTERNAL_ACCESS_REQUIRED");

    const local = deutscheBankAdapter.initiateTransfer({
      orderId: "ord-db-1",
      creditorIban: "DE89370400440532013000",
      amount: 12.5,
      currency: "EUR",
      idempotencyKey: "db-1",
    });
    assertDryRun(local);
    assert.equal(local.ok, true);
    assert.equal(local.submitted, false);
    assert.equal(local.transferIssued, false);
    assert.equal(local.paid, false);
    assert.equal(local.externalAccessRequired, true);

    const submitted = deutscheBankAdapter.submitTransfer({
      orderId: "ord-db-2",
      creditorIban: "DE89370400440532013000",
      amount: 12.5,
    });
    assert.equal(submitted.ok, false);
    assert.equal(submitted.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(submitted.transferIssued, false);

    const bankStatus = deutscheBankAdapter.retrieveAccountStatus({ paymentId: local.payment.paymentId });
    assert.equal(bankStatus.ok, false);
    assert.equal(bankStatus.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(bankStatus.authoritative, false);
  });

  it("SEPA validates IBAN, prepares a local document, and refuses collection", () => {
    assert.equal(sepaAdapter.validateIban("DE89370400440532013000").ok, true);
    assert.equal(sepaAdapter.validateIban("DE00INVALID").ok, false);

    const prepared = sepaAdapter.prepareCreditTransfer({
      orderId: "ord-sepa-1",
      debtorIban: "DE89370400440532013000",
      creditorIban: "FR1420041010050500013M02606",
      amount: 8,
      currency: "EUR",
    });
    assertDryRun(prepared);
    assert.equal(prepared.ok, true);
    assert.equal(prepared.submitted, false);
    assert.equal(prepared.transferIssued, false);
    assert.equal(prepared.collectionIssued, false);
    assert.match(prepared.xml, /pain.001/);

    const submitted = sepaAdapter.submitCreditTransfer({
      orderId: "ord-sepa-2",
      debtorIban: "DE89370400440532013000",
      creditorIban: "FR1420041010050500013M02606",
      amount: 8,
    });
    assert.equal(submitted.ok, false);
    assert.equal(submitted.code, "EXTERNAL_ACCESS_REQUIRED");

    const collected = sepaAdapter.collect();
    assert.equal(collected.ok, false);
    assert.equal(collected.collectionIssued, false);
  });

  it("payment status is local dry-run and client paid is not proof", async () => {
    const created = await paypalAdapter.createOrder(
      { orderId: "ord-status-1", amount: 15, currency: "EUR" },
      {}
    );
    const status = paymentStatus.getPaymentStatus({ orderId: "ord-status-1" });
    assertDryRun(status);
    assert.equal(status.ok, true);
    assert.equal(status.paid, false);
    assert.equal(status.captured, false);
    assert.equal(status.payment.paymentId, created.payment.paymentId);

    const client = paymentStatus.clientCannotMarkPaid("paid");
    assert.equal(client.accepted, false);
    assert.equal(client.paid, false);
    assert.equal(client.reason, "CLIENT_STATUS_NOT_AUTHORITATIVE");

    const missing = paymentStatus.retrieveProviderStatus({ provider: "paypal", credentialsPresent: false });
    assert.equal(missing.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.equal(missing.ok, false);
  });

  it("quotes and dry-run ships with DHL, DPD, GLS, Hermes, and UPS", () => {
    const listed = carrierOperations.listCarriers();
    assertDryRun(listed);
    assert.deepEqual(
      listed.carriers.map((row) => row.id),
      ["dhl", "dpd", "gls", "hermes", "ups"]
    );

    for (const carrierId of ["dhl", "dpd", "gls", "hermes", "ups"]) {
      const quoted = carrierOperations.quote({ carrierId, country: "DE", weightKg: 2 });
      assertDryRun(quoted);
      assert.equal(quoted.ok, true);
      assert.equal(quoted.labelPurchased, false);
      assert.equal(quoted.shipmentCreated, false);

      const shipped = carrierOperations.createShipmentDryRun({
        carrierId,
        orderId: `ord-${carrierId}`,
        recipient: "Ada Lovelace",
        postalCode: "10115",
      });
      assertDryRun(shipped);
      assert.equal(shipped.ok, true);
      assert.equal(shipped.simulated, true);
      assert.equal(shipped.shipmentCreated, false);
      assert.equal(shipped.labelPurchased, false);
      assert.equal(shipped.externalAccessRequired, true);
      assert.ok(shipped.trackingNumber);
    }
  });

  it("shipment tracking uses local dry-run events and refuses fake live success", () => {
    const shipped = carrierOperations.createShipmentDryRun({
      carrierId: "dhl",
      orderId: "ord-track-1",
      recipient: "Ada Lovelace",
      postalCode: "10115",
    });
    carrierOperations.recordLocalScan({ trackingNumber: shipped.trackingNumber, status: "IN_TRANSIT" });
    const local = carrierOperations.track({ carrierId: "dhl", trackingNumber: shipped.trackingNumber });
    assertDryRun(local);
    assert.equal(local.ok, true);
    assert.equal(local.source, "LOCAL_DRY_RUN");
    assert.equal(local.status, "IN_TRANSIT");
    assert.equal(local.liveTracking, false);
    assert.ok(local.events.length >= 2);

    const unknown = carrierOperations.track({ carrierId: "ups", trackingNumber: "1ZUNKNOWN999" });
    assert.equal(unknown.ok, false);
    assert.equal(unknown.code, "EXTERNAL_ACCESS_REQUIRED");
    assert.deepEqual(unknown.events, []);
    assert.equal(unknown.delivered, false);

    const registry = shippingConnectorRegistry.track({ carrierId: "dhl", trackingNumber: "LOCAL-1" });
    assert.equal(registry.live, false);
    assert.equal(registry.shipmentCreated, false);
    assert.deepEqual(registry.events, []);
    assert.equal(registry.ok, false);
    assert.equal(registry.code, "EXTERNAL_ACCESS_REQUIRED");
  });

  it("label generation refuses real labels for every carrier", () => {
    for (const carrierId of ["dhl", "dpd", "gls", "hermes", "ups"]) {
      const label = carrierOperations.generateLabel({ carrierId });
      assertDryRun(label);
      assert.equal(label.ok, false);
      assert.equal(label.labelPurchased, false);
      assert.equal(label.requestSent, false);
      assert.equal(label.labelUrl, null);
      assert.equal(label.code, "EXTERNAL_ACCESS_REQUIRED");

      const purchased = shippingConnectorRegistry.purchaseLabel({ carrierId, salesEnabled: false });
      assert.equal(purchased.code, "SALES_LOCKED");
      assert.equal(purchased.labelPurchased, false);
      assert.equal(purchased.live, false);
      assert.equal(purchased.requestSent, false);
    }

    const adapterLabel = carrierAdapter.createLabel({ carrier: "DHL" });
    assert.equal(adapterLabel.ok, false);
    assert.equal(adapterLabel.labelPurchased, false);
    assert.equal(adapterLabel.code, "REAL_LABEL_REFUSED");
  });

  it("return shipping creates a dry-run return and refuses a real return label", () => {
    const created = returnShipping.createReturnShipment({
      orderId: "ord-ret-1",
      carrierId: "hermes",
      recipient: "Buzzard Returns",
      postalCode: "80331",
    });
    assertDryRun(created);
    assert.equal(created.ok, true);
    assert.equal(created.labelPurchased, false);
    assert.equal(created.returnShipment.returnShipment, true);
    assert.equal(created.shipmentCreated, false);

    const label = returnShipping.generateReturnLabel({ carrierId: "hermes" });
    assert.equal(label.ok, false);
    assert.equal(label.labelPurchased, false);
    assert.equal(label.returnLabel, true);

    const tracked = returnShipping.trackReturn({ returnId: created.returnShipment.returnId });
    assert.equal(tracked.ok, true);
    assert.equal(tracked.returnShipment, true);
    assert.equal(tracked.labelPurchased, false);
    assert.equal(tracked.live, false);
  });

  it("credentials present still keep live HTTP and money movement blocked", async () => {
    process.env.PAYPAL_CLIENT_ID = "paypal-test-id";
    process.env.PAYPAL_CLIENT_SECRET = "paypal-test-secret";
    process.env.DEUTSCHE_BANK_CLIENT_ID = "db-test-id";
    process.env.DEUTSCHE_BANK_CLIENT_SECRET = "db-test-secret";
    process.env.SEPA_CREDITOR_ID = "DE00ZZZ00000000000";
    process.env.BANK_ACCOUNT_IBAN = "DE89370400440532013000";
    process.env.DHL_API_KEY = "dhl-test";
    process.env.UPS_CLIENT_ID = "ups-id";
    process.env.UPS_CLIENT_SECRET = "ups-secret";

    const paypal = await paypalAdapter.createOrder({ orderId: "ord-pp-live", amount: 10 }, {});
    assert.equal(paypal.live, false);
    assert.equal(paypal.executed, false);
    assert.equal(paypal.code, "LIVE_HTTP_BLOCKED");
    assert.equal(paypal.realMoneyMovement, false);

    const bank = deutscheBankAdapter.submitTransfer({
      orderId: "ord-db-live",
      creditorIban: "DE89370400440532013000",
      amount: 10,
    });
    assert.equal(bank.ok, false);
    assert.equal(bank.code, "LIVE_HTTP_BLOCKED");
    assert.equal(bank.transferIssued, false);

    const sepa = sepaAdapter.submitCreditTransfer({
      orderId: "ord-sepa-live",
      debtorIban: "DE89370400440532013000",
      creditorIban: "FR1420041010050500013M02606",
      amount: 10,
    });
    assert.equal(sepa.ok, false);
    assert.equal(sepa.code, "LIVE_HTTP_BLOCKED");

    const label = carrierOperations.generateLabel({ carrierId: "dhl" });
    assert.equal(label.ok, false);
    assert.equal(label.code, "REAL_LABEL_REFUSED");
    assert.equal(label.labelPurchased, false);

    const liveTrack = carrierOperations.track({ carrierId: "ups", trackingNumber: "1ZLIVEBLOCKED1" });
    assert.equal(liveTrack.ok, false);
    assert.equal(liveTrack.code, "LIVE_HTTP_BLOCKED");
    assert.equal(liveTrack.live, false);
  });
});
