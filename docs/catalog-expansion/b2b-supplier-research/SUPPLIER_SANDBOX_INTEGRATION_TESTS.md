# Supplier sandbox integration tests

Research date: 3 December 2026 (Europe/Berlin).

`server/lib/supplier/sandboxIntegrationHarness.js` builds a memory catalog and runs this order:

1. Supplier authorization.
2. Validation of amount, currency, and price basis.
3. Normalization. A bare `price` is not the purchase amount.
4. Product matching.
5. PIM staging in `sandbox_offer_stage`.
6. Supplier offer persistence in `supplier_offers`.
7. Market price resolution from a caller-supplied fraction table, or from an explicit VAT status.

The database must be `:memory:` or a file under the OS temp directory. `sandboxAuthorization: true` is required. The correlation id is `sandbox_` plus the supplier id plus a sha256 prefix of the supplier id and the idempotency key. Audit rows go to `sandbox_import_audit` in that same database.

The harness does not import `server/lib/db.js` and does not call the PIM writer. A passing run is not a supplier integration. The fixture products are created in the test. No production customer or product row is copied.

`server/__tests__/part6Foundation.test.mjs` stays unrun because its product lifecycle test calls `createProduct` on the shared catalog.
