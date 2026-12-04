# Phase 17 closure — Security

**Phase:** 17, `security`, Güvenlik  
**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)  
**When:** 04.12.2026, 21:24 Avrupa/Berlin (20:24 UTC)  
**Batch 1:** `56ca218dc4a926ab39c9a80ac05d3e1caf3ab0cb`  
**Batch 2:** verification only, same commit, no documentation commit  
**Status:** `SOFTWARE_PARTIAL`. Not `VERIFIED_COMPLETE`.

This is the Main Roadmap phase. It is not Product Intelligence Phase 17 and not the backup-lab Phase 17.

The ledger row in `data/master/buzzard_ordered_phases.v1.json` was not edited. It still says `SOFTWARE_PARTIAL`, `percent` 72, `verifiedPercent` 72, `gatePercent` 100, `completeClaim` false.

## Software controls verified

The Phase 17 gate case in `server/__tests__/phases6to21Gate.test.mjs` passed inside Vitest during Batch 2. That case requires:

| Check | Result recorded by the passing gate |
|---|---|
| `SEC_EGRESS` | `ok: true`. Evidence egress for the AI host is `EXTERNAL_AI_EGRESS_DENIED`. Payment evidence is `PAYMENT_EGRESS_LOCKED`. |
| `SEC_FAIL_CLOSED` | `evidence.ok` is true and `evidence.failed` is `[]`. |
| Secrets | Missing secret is closed, the placeholder is rejected, and sales evidence is `LOCKED`. |
| Authorization | Unknown identity is `UNKNOWN_IDENTITY`. Cross-agent memory is `MEMORY_ISOLATION_DENIED`. |
| Approval | A denied decision is `PERMISSION_DENIED`. A second decision is `ALREADY_DECIDED`. Expiry is `EXPIRED`. |
| Audit | The synthetic audit row is persisted and the password is redacted. |
| Input | Traversal is `PATH_TRAVERSAL`. CSRF is denied. The limiter returns a rate limit. |

`egressEvidence()` in `server/lib/security/phase17Evidence.js` sets `egress.ok` only when all five denials are present: `EXTERNAL_AI_EGRESS_DENIED`, `PAYMENT_EGRESS_LOCKED`, `PRIVATE_OR_IP_DENIED`, `HTTPS_REQUIRED`, and `URL_USERINFO_DENIED`. The gate’s `SEC_EGRESS.ok === true` therefore includes those five. Batch 1’s `phase17CatalogRefusal.test.mjs` and the egress files in Batch 2 assert the same five codes directly. Egress policy files were not changed in Phase 17.

On the allowed Vitest path, `finalizePhase` excludes `SEC_LIVE_RESTART` from the software denominator. The gate can therefore report a software score of 100 while `completeClaim` stays false and `live` stays false. That score is not the ledger’s verified percentage. The ledger note says `verifiedPercent` is an independent audit and a gate at 100% is not sufficient alone. This closure does not add the blocked restart to the software score and does not raise 72.

## Production catalog refusal

Batch 1 changed the import order in `server/lib/platform/phase17Security.js` and `server/lib/security/phase17Evidence.js`. `evaluatePhase17Security` calls `writesAllowed()` before it loads `securityReadiness.js` or `securityAudit.js`. Both of those load `goLiveApproval`, and `goLiveApproval` loads `db.js`. `writesAllowed()` uses `dbPaths.js` only. When the resolved file is `server/data/buzzard.db`, the result is `REFUSED_PRODUCTION_DB`, `ok: false`, `live: false`, and `completeClaim: false`. The database module is required only inside `auditEvidence()`, after the path is allowed.

Batch 2 re-ran `server/__tests__/phase17CatalogRefusal.test.mjs` inside Vitest: 2 passed, 0 failed, 0 skipped. The refusal still happens with `db.js` and `goLiveApproval` absent from the module cache. This closure did not load `db.js`, `goLiveApproval`, `securityReadiness`, or `securityAudit` outside Vitest.

## External restart still blocked

`SEC_LIVE_RESTART` is hardcoded `ok: false`, status `BLOCKED_EXTERNAL`, note `No live API :3001 restart`. It is passed to `finalizePhase` as the blocked-external id on both the refusal path and the allowed path. `live` is false on both paths. `completeClaim` is false because that blocked check remains.

No API process was started, stopped, signaled, or reconfigured in Batches 1, 2, or 3. A read of `/proc/net/tcp` and `/proc/net/tcp6` showed listeners already present: port 3000 on PID 2129 (`next-server`) and port 3001 on PID 2215 (`node server.js`). Both processes started 29.11.2026 at 10:23 Avrupa/Berlin. This closure did not probe them with a request and does not claim a live restart.

Task T-17.3 in `docs/software-completion/BUZZARD_PHASE_1_21_TASK_REGISTER.md` stays open. It is a human decision to reload the live API. This closure does not perform it and does not treat the open task as a software pass.

`npm audit` and a backup-restore drill were not run.

## Regression evidence from Batch 2

Verification only. No application file changed. Vitest 3.2.7. `BUZZARD_DB_PATH` was unset, so SQLite opened by Vitest used `/tmp/buzzard-test-sqlite/`. Child API tests used a temporary `catalog.sqlite` and did not use ports 3000 or 3001.

**Command:** `npx vitest run` on the eleven files below.  
**Exit:** 0. Duration 34.9 s. 263 passed, 0 failed, 0 skipped.

| File | Passed | Failed | Skipped |
|---|---:|---:|---:|
| `server/__tests__/jwtSecretHardening.test.mjs` | 22 | 0 | 0 |
| `server/__tests__/esatBey.test.mjs` | 5 | 0 | 0 |
| `server/__tests__/csrf.test.mjs` | 4 | 0 | 0 |
| `server/__tests__/egress42.test.mjs` | 4 | 0 | 0 |
| `server/__tests__/egress43.test.mjs` | 5 | 0 | 0 |
| `server/__tests__/egress44.test.mjs` | 11 | 0 | 0 |
| `server/__tests__/egressHardening45.test.mjs` | 4 | 0 | 0 |
| `server/__tests__/adminSessionSecurity.test.mjs` | 14 | 0 | 0 |
| `server/__tests__/adminSessionLifecycle.test.mjs` | 51 | 0 | 0 |
| `server/__tests__/adminSessionHttp.test.mjs` | 19 | 0 | 0 |
| `server/__tests__/adminRouteMatrix.test.mjs` | 124 | 0 | 0 |

**Command:** `npx vitest run server/__tests__/phases6to21Gate.test.mjs -t "phase 17 "`  
**Exit:** 0. Phase 17: 1 passed, 0 failed, 15 skipped. The skipped tests are the other phases in that file.

**Command:** `npx vitest run server/__tests__/phase17CatalogRefusal.test.mjs`  
**Exit:** 0. 2 passed, 0 failed, 0 skipped.

`part6Foundation` was not run. No paid API, paid SaaS, or commercial service was called.

## Production safety

This closure hashed `server/data/buzzard.db` with the filesystem only. It did not import a database module.

SHA-256 before and after this documentation write: `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8`. Size 1,753,088 bytes. Modification time 04.12.2026 20:58 Avrupa/Berlin. That is the same hash recorded after Batch 1 and confirmed again after Batch 2.

`BUZZARD_SALES_ENABLED`, `NEXT_PUBLIC_SALES_ENABLED`, `REAL_SUPPLIER_LIVE_IMPORT`, `BUZZARD_SUPPLIER_ORDERS_ENABLED`, `BUZZARD_STRIPE_ENABLED`, `BUZZARD_PAYPAL_ENABLED`, `BUZZARD_TAX_CONNECT_URL`, and `BUZZARD_TAX_CONNECT_KEY` were unset. `isSalesEnabled()` in `server/lib/salesMode.js` returns false unless `BUZZARD_SALES_ENABLED` is `1`. `getSafetySnapshot()` in `server/lib/supplier/supplierSafetyGate.js` returns `canConnectLive: false` as a literal. That function was not called, because it loads the production safety gate and would open the catalog outside Vitest. No supplier, payment, tax, sanctions, or ELSTER live connection was activated.

## Why the phase stays partial

The software controls above are implemented and the listed tests passed. The phase stays `SOFTWARE_PARTIAL` at verified 72% because:

- `SEC_LIVE_RESTART` is still an external human restart of the API on port 3001.
- `completeClaim` is false while that check is blocked.
- The independent ledger percentage was not increased, and the gate’s excluded restart check was not converted into a pass.
- Live sales, live supplier connection, live payment, live tax filing, and a production restart were not approved or performed.

## Acceptance

| Item | Result |
|---|---|
| 17.1 Catalog refusal | Passed. `REFUSED_PRODUCTION_DB` before `db.js` or `goLiveApproval` loads. Catalog hash unchanged. |
| 17.2 Security regression | Passed. 263 tests in the eleven files, plus the Phase 17 gate case. 0 failed. |
| 17.3 Restart lock | Passed as a lock. `ok: false`, `BLOCKED_EXTERNAL`, `live` false. Ports 3000 and 3001 were not restarted. |
| `completeClaim` | false |
| Ledger status | `SOFTWARE_PARTIAL`, verified 72 |
| Sales | disabled |
| Phase 18 | not started |

No application or test file was changed in this closure.
