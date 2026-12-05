# Database import-safety verification

**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)  
**Verified HEAD:** `b0108d4781dda84a62e3c97f92638288e9b8fa2b`  
**When:** 05.12.2026, 09:37 Europe/Berlin (08:37 UTC)  
**Scope:** Batches 2.1 and 2.2 only. Verification. No application or test change.

This document separates what was executed from what was read in source and from what was left untested.

## Preflight

Verified before any test:

- Branch `cursor/phases-33-50-completion-c293`, HEAD `b0108d4781dda84a62e3c97f92638288e9b8fa2b`, clean worktree.
- PR #519 open, `mergedAt` null, head equal to that commit.
- Production catalog and the safety copy both existed.

| File | SHA-256 | Size | mtime_ns |
| --- | --- | --- | --- |
| `server/data/buzzard.db` | `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8` | 1,753,088 | `1796414300484861592` |
| Safety copy `buzzard.db.safety-copy-2026-12-05-111b338c…` | same hash | 1,753,088 | `1796458878519553567` |

The safety copy path is `/home/ubuntu/buzzard-catalog-safety/buzzard.db.safety-copy-2026-12-05-111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8`.

## Import safety

Source inspected: `server/lib/db.js`, `server/server.js`, `server/__tests__/dbImportIsolation.test.mjs`, `server/lib/dbPaths.js`.

Verified in source:

- `db.js` does not call `new Database`, `applyCoreSchema`, `runMigrationsAndSeed`, or `seed` at load. Those run only inside `initializeDatabase`.
- `applyCoreSchema` and `runMigrationsAndSeed` have no other callers.
- `server/server.js` calls `initializeDatabase({ startup: true })` only when `require.main === module`, and it does so before `loadPlugins()`.
- A production path is refused when `VITEST===true` or when `options.startup !== true` (`PRODUCTION_DB_INIT_BLOCKED`), and that check happens before `new Database`.
- Vitest is refused a read-only open of the production file (`PRODUCTION_DB_OPEN_BLOCKED`).
- A missing non-test file throws `DB_NOT_INITIALIZED` instead of being created.
- The first method use under Vitest initializes only a path under the temporary directory that is not the production catalog.

Executed:

- `BUZZARD_SALES_ENABLED=0 REAL_SUPPLIER_LIVE_IMPORT=0 REAL_SUPPLIER_DRY_RUN=1 npx vitest run server/__tests__/dbImportIsolation.test.mjs`  
  Exit 0. 1 file, 1 test, passed in 366 ms. Started 09:37 Europe/Berlin.  
  The test pointed `BUZZARD_DB_PATH` at the production catalog and both `initializeDatabase()` and `initializeDatabase({ startup: true })` threw `PRODUCTION_DB_INIT_BLOCKED`. With the variable unset, Vitest resolved `/tmp/buzzard-test-sqlite/buzzard-test-…`. Importing `db.js`, `goLiveApproval.js`, `productionSafetyGate.js`, and `supplierSafetyGate.js` did not create the isolated file. Explicit initialization of a new file under `/tmp` created 6 products and 8 categories. A second call left the product count at 6. Catalog hash, size, and mtime, the safety copy, and the November baseline file hash were unchanged inside the test.
- A separate non-Vitest Node process set `BUZZARD_DB_PATH` to a missing file under `/tmp`, loaded `db.js`, and touched `prepare`. Result: `DB_NOT_INITIALIZED`. The file was not created.
- A second non-Vitest process called `initializeDatabase()` on a new file under `/tmp`. The file did not exist before the call. After the call it had 6 products. The file was deleted. It was not the production catalog.

Not executed: `node server/server.js`. The startup call is present in source. This batch did not run a writable production migration.

## Safety lock

Source inspected: `server/lib/commerce/productionSafetyLock.js`, `server/lib/commerce/goLiveApproval.js`, `server/lib/pim/productionSafetyGate.js`, `server/lib/supplier/supplierSafetyGate.js`.

Verified in source and by a local Node process that did not set `VITEST`:

- `productionSafetyLock.js` contains no `require`. `PRODUCTION_SAFETY_LOCK` is `true`.
- `goLiveApproval.PRODUCTION_SAFETY_LOCK` is that same value. Exports remain `requestGoLive`, `approveGoLive`, `rejectGoLive`, `listGoLiveRequests`, `canActivateSales`, and `PRODUCTION_SAFETY_LOCK`.
- Loading the lock module, `productionSafetyGate.js`, `supplierSafetyGate.js`, and `goLiveApproval.js` in one process left `server/lib/db.js` out of `require.cache`.
- With sales and live-import variables at `0`, `checkProductionSafety()` returned `ok: true`, `goLiveLock: true`, `salesEnabled: false`, and no issues. `assertProductionSafety()` did not throw.
- With `BUZZARD_SALES_ENABLED=1`, the same check returned `ok: false` and the issue `BUZZARD_SALES_ENABLED must remain 0`. `assertProductionSafety()` threw `production_safety_blocked`.
- `getSafetySnapshot("batch23-probe")` returned `productionSafetyLock: true`, `canConnectLive: false`, `supplierOrdersBlocked: true`, `liveImportEnabled: false`, and `dryRunDefault: true`.

`canActivateSales` was not called. Its source still returns `allowed: false` and `production_safety_lock` while the constant is true, and calling it would load `db.js`. `assertSupplierOperation` was not called. Its source still rejects a non-dry import and blocks supplier orders while sales are off. Calling it would load `adminSafetyGate.js`.

`render.yaml` sets `BUZZARD_SALES_ENABLED` to `"0"` for the API service and the guardian service. No running process was inspected.

## Phase 1 test

`server/__tests__/phase1CoreIntegrity.test.mjs` was not run.

Safe isolation could not be established:

- The file imports `phase1CoreIntegrity.js`. That module's top-level import graph loads `db.js` from 11 modules, including `productCore.js`, `categoryEngine.js`, `orderAutomation.js`, and `coupons.js`.
- The tests "reaches 100% on software-completable checks" and "classifies a clean checkout" call the evaluator and `checkProtectedDataIntegrity({ repoRoot })` against this worktree. They read `server/data/buzzard.db` by file hash. They expect every protected file, including `buzzard.db`, to be `ABSENT_IN_CLEAN_CHECKOUT`. The catalog is present, so those assertions do not describe this worktree.
- The test does not set `BUZZARD_DB_PATH` before that import.

## Deferred dependency

`server/lib/operations/adminSafetyGate.js` still imports `goLiveApproval.js` and `operationsAudit.js` at load time. `operationsAudit.js` imports `db.js`. A non-Vitest process that loaded `adminSafetyGate.js` with `BUZZARD_DB_PATH` pointed at a missing file under `/tmp` did load `db.js` and `operationsAudit.js`. It did not create that file. This batch did not change either module. `supplierSafetyGate.js` loads `adminSafetyGate.js` only inside `assertSupplierOperation`, not when the lock is read.

## Untested

- A real `node server/server.js` startup, including `initializeDatabase({ startup: true })` against the production catalog. That call is the permitted write path and was intentionally not executed.
- Any test outside `dbImportIsolation.test.mjs`.
- Packet capture. The commands were local Vitest and local `node -e` loads. No server and no live supplier, payment, or carrier call was invoked. `canConnectLive` was false.

## Final integrity

Recalculated after the test and the local probes. All three values match the preflight.

| File | SHA-256 | Size | mtime_ns |
| --- | --- | --- | --- |
| Production catalog | `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8` | 1,753,088 | `1796414300484861592` |
| Safety copy | same hash | 1,753,088 | `1796458878519553567` |
| November baseline file | `282b5bfda892efc7f4a3b184668ad350a8895ad7a9d5567bb0961a47a9a9b9a9` | 1,320 | `1795273930124641262` |

The baseline manifest still records `buzzard.db` as SHA-256 `42224f804208319768768672e43b90b3d240284d26e91c713beea554bafa497e`, size 1,761,280, mtime `2026-11-17T16:52:20.324Z`. That recorded hash was not changed. It is not the current catalog hash.

No production SQLite write or migration was observed. The catalog mtime_ns is the same value recorded before Batch 2.1.
