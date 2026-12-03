# Phase 9 acceptance criteria

Research date: 3 December 2026 (Europe/Berlin). Phase 9 is supplier connections. This batch does not mark it complete.

A supplier connection is not complete because an adapter file exists, a dry-run returns a sample, or a research row is `PARTIALLY_VERIFIED`.

## States

| State | Meaning |
| --- | --- |
| Research recorded | Official pages are cited. The candidate stays `PARTIALLY_VERIFIED`. |
| Externally blocked | A schema, an approval, or a credential is missing. Code must not call the supplier. |
| Software-ready | An adapter for that named schema exists, uses the existing pipelines, and its fixture tests pass. It still cannot place a live order. |
| Tested | Automated, integration, and failure tests have run against fixtures. No live socket was opened. |
| Production-ready | Software-ready, tested, human acceptance recorded, and a separate written authorization to leave dry-run. The sales lock is still a separate switch. |

Current state of all 85 candidates, including the ten priority companies: research recorded and externally blocked. None is software-ready, tested, or production-ready.

## Checklist for one supplier

Each line must be evidenced. A missing line keeps the supplier externally blocked.

1. Official technical evidence names the file or message, the fields, the transport, and the update rhythm.
2. An approved commercial relationship is recorded by a person. A public page that says businesses may buy is not that approval.
3. Credentials exist in the secret store. They are not in the repository and were not printed in a log.
4. The adapter is registered under a live supplier id, not under a research id, and it reuses `supplierImportPipeline` and `pim/importPipeline`.
5. Product, stock, and price mapping keeps purchase price, recommended price, and shelf price apart. Unknown stock stays unknown.
6. VAT for the destination country is `known` before publication. Missing VAT stays unknown.
7. Where the supplier documents an order, the order path is idempotent and stays blocked until both sales flags are authorized.
8. Where the supplier documents a shipment notice, an unmatched notice does not change stock.
9. Automated tests cover the fixture parser and the VAT cases in `VAT_SAFETY_TEST_PLAN.md`.
10. Integration tests run the dry-run pipeline through staging without a network call.
11. Failure tests show a rejected row leaves the previous product unchanged and writes an audit stage.
12. A person accepts the fixture result in writing.
13. A separate authorization allows live operation. Until that line is true, `canConnectLive` stays false.

## Phase 9 as a whole

Phase 9 is implemented only when every supplier that Buzzard claims as connected meets the checklist. It is integrated only when those adapters use the existing pipelines and research ids remain outside the registry. It is tested only when the fixture, integration, and failure tests have passed.

Batch 16 evidence:

- Official schemas are missing for every priority company. Libri's TXT versus CSV discrepancy is unresolved.
- Libri approval is pending. BEHNCKE's question list is not a request. No other approval exists.
- No credential is stored for a research candidate.
- No research id is registered.
- The catalog import still rewrites VAT.
- Order submission throws while sales are off.
- Research tests do not open a supplier socket.

## Batch 18 record

These rows record Batch 18. The Batch 19 tracker below is the current status.

## Batch 18 tracker

These rows are separate. A yes on a document row does not complete the rows below it.

| Row | Status | Evidence |
| --- | --- | --- |
| Research completed | Recorded for 85 candidates | Registry still `PARTIALLY_VERIFIED`. None `VERIFIED`. |
| Data model designed | Document only | `PRODUCT_PRICE_DATA_MODEL.md`. Tables were not created. |
| Code implemented | No | Production modules were not edited. |
| Existing architecture integrated | No | The supplier entry still does not call the PIM pipeline. |
| Unit tested | Sandbox only | `batch18PriceModel.test.mjs` is not a supplier fixture. |
| Integration tested | No | No staging row was written. |
| Supplier-specific evidence tested | No | Libri TXT versus CSV is unresolved. BEHNCKE columns are unpublished. |
| Commercial approval | No | Libri remains `PENDING HUMAN APPROVAL`. |
| Credentials authorized | No | No account was opened. |
| Human acceptance | No | No person accepted a fixture. |
| Live operation authorization | No | `canConnectLive` stays false. |

Zero of the 13 supplier checklist lines are evidenced for any candidate. Phase 9 completion is 0 percent. Two of these eleven tracker rows were documents at Batch 18.

## Batch 19 tracker

Isolated evidence is not a connected supplier.

| Row | Status | Evidence |
| --- | --- | --- |
| Data model implemented | Isolated only | `isolatedOfferSchema.js` creates the tables in a memory database. `db.js` does not reference them. |
| Migration tested in isolation | Yes, memory only | Apply, mismatch, checksum, and rollback tests passed. The live file was not migrated. |
| Product Core compatibility tested | Source and fixture | `createProduct` was not called. The fixture shelf price stayed 49. |
| Supplier-to-PIM sandbox flow tested | Isolated orchestrator | `sandboxPimOfferFlow.js`. `runPipeline` was not called. |
| Real supplier-specific file tested | No | Libri TXT versus CSV is unresolved. BEHNCKE columns are unpublished. |
| Commercial approval | No | Libri remains `PENDING HUMAN APPROVAL`. |
| Credentials authorized | No | No account was opened. |
| Human acceptance | No | No person accepted a fixture. |
| Live authorization | No | `canConnectLive` stays false. |

Four of these nine rows have isolated evidence. Five are open. Phase 9 completion remains 0 percent.

## Connection evidence gates

Each line needs its own evidence for one named supplier. A memory-database test does not satisfy any line. A sandbox pass is not a supplier integration.

1. Official technical documentation names the file or message and its fields.
2. A person records commercial approval. A public page that allows business orders is not that approval.
3. Authorized credentials exist in the secret store and are absent from the repository.
4. An adapter is registered under a live supplier id and reuses the existing supplier and PIM pipelines.
5. Product mapping uses EAN, GTIN, supplier SKU, or another documented identifier. A similar name is not a match.
6. Inventory mapping preserves an unknown quantity. It does not turn a class or a blank into zero.
7. Price mapping keeps purchase amount, recommended amount, shelf price, currency, and price basis apart.
8. Where an order message is documented, the workflow stays blocked until both sales flags are authorized.
9. Where a shipment notice is documented, an unmatched notice does not change stock.
10. Unit tests cover the fixture for that supplier.
11. Integration tests run the dry-run path without a network call and without a live catalog write.
12. Failure and recovery tests show a rejected row leaves the previous shelf price unchanged.
13. Audit logs store correlation id, idempotency key, result, and the supplier id.
14. A person accepts the fixture result in writing.
15. A separate authorization allows live operation. Until then, `canConnectLive` stays false.

## Batch 20 tracker

| Row | Status | Evidence |
| --- | --- | --- |
| Sandbox sequence tested | Isolated only | `batch20SandboxIntegration.test.mjs`. The PIM writer was not called. |
| Migration failure tested | Isolated only | A failed create left none of the new tables. |
| Four named-file suppliers compared | Documented | Libri, Kaemingk, SPECK, and BEHNCKE. No file was downloaded. |
| First supplier ready for a parser | No | No supplier has a field-level file, approval, and test data. |
| Libri technical preparation | Document only | Channels stay separate. TXT versus CSV stays unresolved. Approval stays pending. |
| Real supplier file tested | No | |
| Commercial approval | No | |
| Credentials authorized | No | |
| Human acceptance | No | |
| Live authorization | No | |

Phase 9 completion remains 0 percent.

## Batch 21 tracker

| Row | Status | Evidence |
| --- | --- | --- |
| Separate-process same key | Passed on a temp file | Two Node processes, one offer, one correlation id |
| Separate-process different keys | Passed on a temp file | One offer row for that supplier SKU |
| Ambiguous EAN under two processes | Passed | No offer written |
| Busy retry and killed write | Passed | Retry after unlock. `SIGKILL` left no uncommitted offer |
| Path aliases | Refused | Relative, URI, symlink, `server/data`, and `/var/data` |
| Live catalog migration | Not run | `db.js` unchanged. Catalog file still has no offer tables |
| Real supplier file | No | |
| Commercial approval | No | |
| Credentials | No | |
| Human acceptance | No | |
| Live authorization | No | |

Phase 9 completion remains 0 percent.

## Batch 22 tracker

| Row | Status | Evidence |
| --- | --- | --- |
| Same supplier SKU keeps one row | Passed | A different key no longer replaces the amount |
| Explicit update | Passed | Expected amount required. Revision 1 keeps the old amount |
| Cross-supplier SKU | Passed | The other supplier's row does not change the first amount |
| Two-process price conflict | Passed | One `created`, one `conflicting_offer_update` |
| Failure before commit | Simulated | Throw inside the callback. Counts stayed 0 |
| Crash inside SQLite commit | Not tested | Not reproduced |
| Kill before commit | Passed | `SIGKILL`. Offer and idempotency absent |
| Exit after commit | Passed | Replay stayed idempotent |
| Five busy attempts | Passed | `SQLITE_BUSY`, no row, then one later create |
| Live catalog migration | Not run | Catalog file still has no sandbox tables |
| Real supplier file | No | |
| Commercial approval | No | |
| Credentials | No | |
| Human acceptance | No | |
| Live authorization | No | |

Phase 9 completion remains 0 percent.

## Batch 23 tracker

| Row | Status | Evidence |
| --- | --- | --- |
| Separate-process lock code | `SQLITE_BUSY` | Not `SQLITE_LOCKED`. No offer row |
| Shared-cache `SQLITE_LOCKED` | Outside this driver | One-off C probe, code 6. Not a vitest pass |
| Five busy attempts | Unchanged | Default stays 5. Exhaustion writes nothing |
| Commit hook rollback | Outside this driver | Code 19, zero rows. Not installed in the sandbox |
| Crash inside commit `fsync` | Not tested | Not reproduced |
| 15 supplier gates | None `VERIFIED` | `PHASE_9_FINAL_TECHNICAL_AUDIT.md` |
| Supplier counts | Unchanged | 85 `PARTIALLY_VERIFIED`, 0 `VERIFIED` |
| Live catalog migration | Not run | |

Phase 9 completion remains 0 percent.

## Batch 24 decision

| Row | Status | Evidence |
| --- | --- | --- |
| Regression | Passed | 9 files, 63 tests, 0 failed, 0 skipped |
| Live catalog | Untouched | No sandbox tables. 1 PIM product. 26 legacy products |
| Busy retry | Unchanged | Separate process returns `SQLITE_BUSY`. Default stays 5. `SQLITE_LOCKED` is not retried |
| Offer identity | Unchanged | A different amount without `updateOffer` is rejected |
| Commit `fsync` crash | Not tested | Not reproduced |
| 15 supplier gates | None `VERIFIED` | Gate 8 stays `PARTIALLY VERIFIED` because the sales lock is closed |
| Supplier counts | Unchanged | 85 `PARTIALLY_VERIFIED`, 0 `VERIFIED` |
| Sandbox engineering | Closed | Outcome A in `BATCH_24_REPORT.md` |
| Supplier connection | Open | No live integration is claimed |

Phase 9 completion remains 0 percent.

Phase 9 is not complete.
