# Phase 20 closure — Performance and resilience

**Phase:** 20, `performance`, Performans ve dayanıklılık  
**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)  
**When:** 04.12.2026, 22:25 Avrupa/Berlin (21:25 UTC)  
**Batch 1:** `d00424ccf02502ad45c67aed2efefa4c13f6ee4b`  
**Batch 2:** verification only, same commit, no documentation commit  
**Status:** `SOFTWARE_PARTIAL`. Not `VERIFIED_COMPLETE`.

This is the Main Roadmap phase. It is not a product-intelligence phase and not a backup-lab phase.

The ledger row in `data/master/buzzard_ordered_phases.v1.json` was not edited. It still says `SOFTWARE_PARTIAL`, `percent` 38, `verifiedPercent` 38, `gatePercent` 100, `completeClaim` false.

`gatePercent` 100 is not a completion claim. `finalizePhase` excludes `PERF_LOAD_TEST` from the software denominator, so the gate can report a software score of 100 while `completeClaim` stays false and `live` stays false. The ledger note says `verifiedPercent` is an independent audit and a gate at 100% is not sufficient alone. This closure does not raise 38.

## Software checks verified

`evaluatePhase20Performance` in `server/lib/platform/phase20Performance.js` was read during this closure. It was not executed outside Vitest. The module imports `db.js` at load time. Inside Vitest, with `BUZZARD_DB_PATH` unset, that open uses the temporary test database.

| Check | Batch 1 result | Source condition |
|---|---|---|
| `PERF_SEARCH_SORT` | Passed | Search/sort p95 under 500 ms and 20 samples |
| `PERF_QUOTE` | Passed | Quote p95 under 500 ms and 20 samples, with `livePriceWrite` false |
| `PERF_QUERY` | Passed | `sqlite_master` count p95 under 100 ms and 20 samples |
| `PERF_QUEUE` | Passed | Synthetic enqueue, lease, and fault return to `QUEUED` |
| `PERF_MEMORY` | Passed | Heap used before and after are both greater than 0 |
| `PERF_CACHE` | Passed | Two searches return the same length and the same first SKU |
| `PERF_NO_LIVE_INDEX` | Passed | `liveIndex` is false |
| `PERF_LOAD_TEST` | `ok: false`, `BLOCKED_EXTERNAL` | Note: `External production load harness` |

The thresholds were not changed: search/sort p95 under 500 ms, quote p95 under 500 ms, and the SQLite query p95 under 100 ms. Sample counts stayed at 20.

## Batch 1 measurement

`npx vitest run server/__tests__/phase20PerformanceSafety.test.mjs`  
Exit 0. 1 passed, 0 failed, 0 skipped.

The test cleared `BUZZARD_DB_PATH`, set `BUZZARD_SALES_ENABLED` to `0`, and required `resolveDbPath()` to sit under `/tmp/buzzard-test-sqlite/` before it imported the evaluator. The opened database was `/tmp/buzzard-test-sqlite/buzzard-test-1.db`. The queue file was `/tmp/buzzard-phase20/perf-1488965-1796419089352.sqlite`. That filename does not start with `buzzard_guardian`. `fetch` was called 0 times. Every observed `liveIndex` was false. All 20 `livePriceWrite` values were false.

These are the isolated synthetic figures printed by that run. They are not a production performance certificate.

| Measure | Samples | p95 |
|---|---:|---:|
| Search/sort | 20 | 1.519 ms |
| Quote | 20 | 0.170 ms |
| SQLite query | 20 | 0.010 ms |

The logged values were search/sort p95 1.519312 ms, quote p95 0.170166 ms, and query p95 0.010293 ms. `productionVerification` was false. `concurrency` was 1. `failures` were 0. `live` was false. `completeClaim` was false.

## Batch 2 gate

`npx vitest run server/__tests__/phases6to21Gate.test.mjs -t "phase 20 software scope is 100%"`  
Exit 0. 1 passed, 0 failed, 15 skipped. The skipped tests are the other phases in that file. Only the Phase 20 case ran.

That case asserts 20 search samples, search/sort p95 under 500 ms, 20 quote samples, query p95 under 100 ms, `productionVerification` false, `PERF_QUEUE` passing, `PERF_LOAD_TEST` present in `blockedExternal`, `completeClaim` false, and `live` false. The file sets `BUZZARD_SALES_ENABLED` to `0` before the case. Batch 2 verified those bounds. It did not print new p95 values, and it did not independently assert every evaluator field. In particular, the case does not assert quote p95 and does not assert `PERF_LOAD_TEST.ok`.

## Production load test still blocked

`PERF_LOAD_TEST` stays `ok: false` and `BLOCKED_EXTERNAL`. Task T-20.2 in `docs/software-completion/BUZZARD_PHASE_1_21_TASK_REGISTER.md` stays open. It is priority P3 and waits on an external production load harness.

This closure does not create that harness, does not call a load service, and does not treat the open task as a software pass. The Batch 1 numbers are a single Vitest process measuring in-memory rows, a dry quote, and a `sqlite_master` count on the temporary test database. They do not certify production performance.

## Production safety

This closure hashed `server/data/buzzard.db` with the filesystem only. It did not import a database module and did not execute the Phase 20 evaluator.

SHA-256 before and after this documentation write: `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8`. Size 1,753,088 bytes. Modification time 04.12.2026 20:58 Avrupa/Berlin. That matches the hash recorded after Batch 1 and confirmed again after Batch 2.

Sales were not enabled. No supplier, payment, marketplace, warehouse, customer, order, or load-harness connection was activated.

## Why the phase stays partial

The seven local checks passed and the filtered gate case passed. The phase stays `SOFTWARE_PARTIAL` at verified 38% because:

- `PERF_LOAD_TEST` is still an external production load harness.
- `completeClaim` is false while that check is blocked.
- `productionVerification` is false.
- The independent ledger percentage was not increased. A gate score of 100 does not complete the phase.
- The verified behavior is a synthetic, isolated measurement. It is not production performance certification.

## Acceptance

| Item | Result |
|---|---|
| 20.1 Isolated synthetic proof | Passed. Seven local checks true. `PERF_LOAD_TEST` blocked. Catalog hash unchanged. |
| 20.2 Filtered gate | Passed. 1 passed, 0 failed, 15 skipped. Bounds checked. No new p95 printout. |
| 20.3 Load-harness lock | Passed as a lock. `ok: false`, `BLOCKED_EXTERNAL`. No harness was contacted. |
| `completeClaim` | false |
| Ledger status | `SOFTWARE_PARTIAL`, verified 38 |
| Sales | disabled |
| Phase 21 | not started |

No application or test file was changed in this closure.
