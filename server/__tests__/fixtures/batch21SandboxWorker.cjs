/**
 * Separate-process sandbox worker. Opens only the path given on argv.
 * Does not import the shared catalog module.
 */
const Database = require("better-sqlite3");
const flow = require("../../lib/supplier/sandboxPimOfferFlow");

const input = JSON.parse(process.argv[2]);
const db = new Database(input.file);
db.pragma(`busy_timeout = ${Number(input.busyTimeout) || 2000}`);

if (input.mode === "interrupt") {
  db.exec("BEGIN IMMEDIATE");
  db.prepare(`
    INSERT INTO supplier_offers(
      id, product_id, supplier_id, supplier_sku, purchase_amount, purchase_currency, price_basis,
      recommended_amount, recommended_currency, source, recorded_at, offer_status
    ) VALUES ('off-interrupt', 'prod-1', 'mock', 'INT-1', 7, 'EUR', 'UNKNOWN', NULL, NULL, 'sandbox', '2026-12-03T21:00:00+01:00', 'STAGED')
  `).run();
  process.stdout.write("INSERTED\n");
  setInterval(() => {}, 1000);
} else {
  const result = flow.runSandboxOfferImport(db, {
    sandboxAuthorization: true,
    supplierId: input.supplierId,
    researchSupplierIds: input.researchSupplierIds || [],
    knownLiveSupplierIds: input.knownLiveSupplierIds || ["mock"],
    authorizedSupplierIds: input.authorizedSupplierIds,
    idempotencyKey: input.idempotencyKey,
    busyAttempts: input.busyAttempts || 5,
    record: input.record,
  });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  db.close();
}
