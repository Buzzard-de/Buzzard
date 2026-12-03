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

Phase 9 is not complete.
