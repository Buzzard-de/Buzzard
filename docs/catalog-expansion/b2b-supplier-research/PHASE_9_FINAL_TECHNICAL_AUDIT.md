# Phase 9 final technical audit

Research date: 3 December 2026 (Europe/Berlin). Batch 24 re-ran the checks and closed the sandbox engineering. Phase 9 is not complete. A sandbox pass is not a supplier integration. The acceptance text says a memory-database test does not satisfy any of the 15 lines for a named supplier.

## Batch 24 result

The regression command returned 9 files, 63 tests passed, 0 failed, and 0 skipped. A readonly read of `server/data/buzzard.db` found none of `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions`, 1 PIM product, and 26 legacy products. `server/lib/db.js`, Product Core, the production import pipelines, checkout, tax, payment, `salesMode.js`, and `baseAdapter.js` have no commit on this branch since its base. The supplier registry still records 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`.

A crash during the SQLite commit `fsync` was not reproduced and was not tested.

Outcome A: the sandbox engineering work is technically complete and closed. Phase 9 remains commercially and operationally blocked. No live supplier integration is claimed. No supplier is `VERIFIED`. The sales lock remains closed.

Supplier counts were not changed. The registry still records 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. No new supplier document was added in this batch.

## The 15 gates

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Official documentation names the file or message and its fields | BLOCKED BY EXTERNAL DEPENDENCY | Four companies name a file or portal. None publishes the field list. Libri TXT versus CSV is unresolved. |
| 2 | A person records commercial approval | BLOCKED BY EXTERNAL DEPENDENCY | Libri is `PENDING HUMAN APPROVAL`. No other approval is recorded. |
| 3 | Credentials exist in the secret store and are absent from the repository | BLOCKED BY EXTERNAL DEPENDENCY | No research account was opened. No secret was stored. |
| 4 | An adapter is registered under a live supplier id and reuses the existing pipelines | NOT VERIFIED | Research ids `sup-001` through `sup-085` stay outside the live registry. No supplier adapter was registered. |
| 5 | Product mapping uses a documented identifier for that supplier | NOT VERIFIED | The sandbox can match a synthetic EAN or supplier SKU. That is not a supplier file. |
| 6 | Unknown inventory stays unknown | NOT VERIFIED | No supplier stock fixture exists. |
| 7 | Purchase, recommended, shelf, currency, and price basis stay apart | NOT VERIFIED | The sandbox stores purchase on the offer and leaves the shelf at 49 EUR. That memory test does not satisfy this line for a named supplier. |
| 8 | A documented order stays blocked until both sales flags are authorized | PARTIALLY VERIFIED | `server/lib/salesMode.js` is on only when `BUZZARD_SALES_ENABLED` is `1`. `baseAdapter.js` throws while it is `0`. `phase9Acceptance.test.mjs` expects `canConnectLive` false and that throw. No supplier order message is connected, so the supplier half of the line is open. |
| 9 | An unmatched shipment notice does not change stock | NOT VERIFIED | No supplier shipment notice is parsed. |
| 10 | Unit tests cover that supplier's fixture | BLOCKED BY EXTERNAL DEPENDENCY | There is no field-level fixture to test. |
| 11 | Integration tests run that supplier's dry-run without a network call or a live catalog write | NOT VERIFIED | The sandbox does not call `pim/importPipeline.js`, because that writer inserts a stage row even on dry-run. No supplier dry-run was run. |
| 12 | A rejected supplier row leaves the previous shelf price unchanged | NOT VERIFIED | Sandbox failures leave the synthetic shelf at 49 EUR. That is not a rejected row from a supplier file. |
| 13 | Audit logs store correlation id, idempotency key, result, and supplier id | NOT VERIFIED | `sandbox_import_audit` has those columns for synthetic rows. That is not a supplier audit. |
| 14 | A person accepts the fixture result in writing | BLOCKED BY EXTERNAL DEPENDENCY | No fixture has been accepted. |
| 15 | A separate authorization allows live operation | BLOCKED BY EXTERNAL DEPENDENCY | No written authorization exists. `canConnectLive` stays false. |

Zero gates are `VERIFIED`. One gate is `PARTIALLY VERIFIED`. Six are `BLOCKED BY EXTERNAL DEPENDENCY`. Eight are `NOT VERIFIED`.

## Technical work that can stop without a supplier

The isolated sandbox now has an offer identity, explicit price updates, revisions, path refusal, separate-process busy handling, a five-attempt bound, and rollback before commit. Those tests live in `batch18PriceModel.test.mjs` through `batch23TechnicalRemediation.test.mjs`. They do not close the 15 gates.

## What Batch 23 did not prove

- A crash during SQLite's commit `fsync`.
- `SQLITE_LOCKED` on a `better-sqlite3` connection. The separate-process result was `SQLITE_BUSY`.
- Any live supplier read or write.

## Decisions that belong to Süleyman Bey

- Whether Libri is approved.
- Whether any candidate may be contacted or given an account.
- Whether a fixture result is accepted.
- Whether live operation is authorized.
- The Batch 24 decision below. Cursor does not make it in Batch 23.

## Batch 24 acceptance checklist

Batch 24 is a review and a decision. It does not add a supplier, open an account, or start another implementation batch.

### A. Technical work that does not need a supplier

Confirm each line. A failed line means the sandbox work is not ready to stop.

1. Run this command from the repository root and record the counts:

```text
npx vitest run server/__tests__/batch23TechnicalRemediation.test.mjs server/__tests__/batch22OfferIdentity.test.mjs server/__tests__/batch21Concurrency.test.mjs server/__tests__/batch20SandboxIntegration.test.mjs server/__tests__/batch19OfferSchema.test.mjs server/__tests__/batch18PriceModel.test.mjs server/__tests__/phase9Acceptance.test.mjs server/__tests__/b2bSupplierResearchBoundary.test.mjs server/__tests__/pimCatalogFoundation.test.mjs
```

Batch 23 recorded 9 files, 63 tests passed, 0 failed, 0 skipped. Do not run `part6Foundation`.

2. Confirm `server/lib/db.js`, Product Core, `pim/importPipeline.js`, `supplierImportPipeline.js`, checkout, tax, payment, and the live supplier registry have no new edit for this work.
3. Open `server/data/buzzard.db` readonly. Confirm it has no `supplier_offers`, `market_prices`, `vat_overrides`, or `sandbox_offer_revisions` table. Batch 23 read 1 PIM product and 26 legacy products.
4. Confirm `BUZZARD_SALES_ENABLED` is still required to be `1` before an order, and that the sales-lock test still expects `canConnectLive` false.
5. Confirm a second process still receives `SQLITE_BUSY`, the busy default is still 5, and `SQLITE_LOCKED` is still not retried.
6. Confirm the report still says the commit `fsync` crash was not tested.
7. Confirm the offer rule is still one row per supplier plus supplier SKU, and a different amount without `updateOffer` is still rejected.

### B. Dependencies outside Cursor

Confirm each line is still open. Do not mark it done from a sandbox test.

1. Libri field list, TXT versus CSV, and written approval.
2. Field lists and approvals for Kaemingk, SPECK, and BEHNCKE.
3. A secret-store credential for any research candidate.
4. Written human acceptance of a fixture.
5. A separate written authorization for live operation.
6. Süleyman Bey's decision on contact, accounts, and approval.

### C. The decision

Choose one sentence and record who chose it.

1. The isolated sandbox work stops. Phase 9 stays open at 0 percent because none of the 15 gates is `VERIFIED`. The external blockers stay listed. This is the reading supported by this audit.
2. Phase 9 is declared technically complete with those external blockers still open. That sentence is allowed only if section A passes and section B is copied unchanged into the decision. It does not mean a supplier is connected, and it does not raise any candidate to `VERIFIED`.
3. Phase 9 stays open and more sandbox work is required. Name the failed line from section A. Do not open a new research cycle from that sentence.

Batch 24 stops after the decision. It does not create Batch 25.

## Decision recorded

Section A passed on 3 December 2026 (Europe/Berlin). Section B is still open. The chosen sentence is Outcome A, which matches checklist sentence 1. Checklist sentence 2 was not chosen. Phase 9 completion stays 0 percent.

The Phase 9 sandbox engineering work is technically complete and closed. Phase 9 remains commercially and operationally blocked by the documented external supplier dependencies. No live supplier integration is claimed. No supplier is marked VERIFIED. The sales lock remains closed.
