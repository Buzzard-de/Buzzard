# Phase 9 executable acceptance tests

Research date: 3 December 2026 (Europe/Berlin). The executable file is `server/__tests__/phase9Acceptance.test.mjs`. A passing test in that file means a sandbox check held. It does not mean a supplier is connected.

## How to read a pass

| Claim | What the sandbox can show | What a pass does not show |
| --- | --- | --- |
| Code exists | The three pipeline files and the base adapter are on disk. | The code implements Libri, BEHNCKE, or any research id. |
| Architecture is reused | The supplier entry is the dry-run pipeline. The catalog writer is a different file. No fourth pipeline file was added. | The supplier entry calls Product Core. It does not. |
| Unit checks pass | Safety snapshot, order throw, and source locks pass. | VAT unknown behavior passes. The source locks prove the old defaults are still there. |
| Integration checks pass | Dry-run import of a local record returns `live: false`. | A supplier system received a call. |
| Supplier-specific evidence | The Libri decision file and the BEHNCKE question file are still the recorded documents. | A schema was completed. |
| Commercial approval | The test expects Libri to stay `PENDING HUMAN APPROVAL` and BEHNCKE to stay `NOT A REQUEST`. | An approval exists. The test fails if those words are replaced with an approval. |
| Credentials | The test expects no research id in the live registry and `canConnectLive` false. | A secret was issued. |
| Human acceptance | Not asserted as present. | A person accepted a fixture. |
| Live authorization | The test expects the sales snapshot not to report sales enabled, and orders blocked. | A live flag was turned on. |

A mock sample and a dry-run are recorded as `NOT_A_SUPPLIER_INTEGRATION` in the test output assertion. They cannot satisfy the supplier-specific, approval, credential, acceptance, or live lines.

## Commands

`npx vitest run server/__tests__/phase9Acceptance.test.mjs`

`npx vitest run server/__tests__/b2bSupplierResearchBoundary.test.mjs`

Phase 9 stays not complete while any line in `PHASE_9_REMAINING_BLOCKERS.md` is open.
