# Phase 16 closure — Tax and compliance

**Phase:** 16, `tax_compliance`, Vergi, gümrük, yasal  
**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)  
**When:** 04.12.2026, 20:58 Avrupa/Berlin (19:58 UTC)  
**Batch 1:** `2f8430290563fc7473f412d38f81f0f61bc587db`  
**Batch 2:** `e24f6d1501a97331a9ba77401279e392c44eb3b7`  
**Status:** `SOFTWARE_PARTIAL`. Not `VERIFIED_COMPLETE`.

This is the Main Roadmap phase. It is not Product Intelligence Phase 16 and not the backup-lab Phase 16.

The ledger row in `data/master/buzzard_ordered_phases.v1.json` was not edited. It still says `SOFTWARE_PARTIAL`, `percent` 64, `verifiedPercent` 64, `gatePercent` 100, `completeClaim` false.

## Software checks completed

`evaluatePhase16TaxCompliance` was read during the closure. The four software checks were `ok: true`:

| Check | Result |
|---|---|
| `TAX_SANCTIONS` | A fresh prohibited party is `PROHIBITED` / `LISTED_PARTY`. A missing list, an unreadable list date, and a list older than 48 hours are `HUMAN_REVIEW`. `{ ok: true, blocked: false, status: "CLEARED" }` does not satisfy the check (`looseSatisfies` false). |
| `TAX_AB27` | The local DE estimate for net 100 is accepted, and `AB27.enabled` is not true. |
| `TAX_DE_PATH` | The German net post is 100, `paymentAuthority` is false, and filing is `WAITING_HUMAN`. The store is a temporary SQLite file, not `server/data/buzzard.db`. |
| `TAX_ELSTER_DRY` | Passes only when `ok`, `live`, and `filed` are false and `code` is `ELSTER_BLOCKED`. `submitElster` still returns that local refusal and was not changed. |

Evidence on that read: `listed` `LISTED_PARTY`, `listedOutcome` `PROHIBITED`, `unknown` `HUMAN_REVIEW`, `missing` `HUMAN_REVIEW`, `stale` `HUMAN_REVIEW`, `elster` `ELSTER_BLOCKED`, `elsterFiled` false, `elsterLive` false.

The gate counts those four checks as the software score: `passed` 4, `total` 4, `percentComplete` 100, `softwareCompleteClaim` true. That score exists because `TAX_CONNECT_LIVE` is excluded from the denominator. It is not a completion claim. Requirement coverage is 80 because one of the five checks is the blocked external filing. The ledger percentage was not raised.

## External dependency still blocked

`TAX_CONNECT_LIVE` is `ok: false`, status `BLOCKED_EXTERNAL`, note `Dev list #37`. It is the only entry in `blockedExternal`. `completeClaim` is false. `live` is false.

`server/lib/platform/phase16TaxCompliance.js` does not load `taxConnect.js` and does not open a filing client. `submitFiling("phase16-closure")` returned `ok: false`, code `TAX_CONNECT_BLOCKED`, `connected: false`, `filingEnabled: false`, status `BLOCKED`. `assess()` was `BLOCKED` because `BUZZARD_TAX_CONNECT_URL` and `BUZZARD_TAX_CONNECT_KEY` were unset. No Tax Connect session was authenticated or simulated as live.

Dev-list item 37, “Resmî Tax Connect”, is pushed with `blocked(37, …)`, which records `LIVE_BLOCKED` and “Live connection stays off”. The existing test `37 Tax Connect filing is blocked` in `server/__tests__/devList51Items.test.mjs` passed: `submitFiling("x")` is `ok: false`, code `TAX_CONNECT_BLOCKED`, `filingEnabled` false. The other 50 tests in that file were skipped.

Human approval and live Tax Connect credentials are still required before any filing. This closure does not supply them.

## Tests

**Command:** `npx vitest run server/__tests__/phase16SanctionsPredicate.test.mjs server/__tests__/phase16ElsterDry.test.mjs server/__tests__/phases6to21Gate.test.mjs`  
**Start:** 20:58 Avrupa/Berlin. Vitest 3.2.7. Exit 0. Duration 763 ms.

| File | Passed | Failed | Skipped |
|---|---|---|---|
| `server/__tests__/phase16SanctionsPredicate.test.mjs` | 4 | 0 | 0 |
| `server/__tests__/phase16ElsterDry.test.mjs` | 6 | 0 | 0 |
| `server/__tests__/phases6to21Gate.test.mjs` | 16 | 0 | 0 |
| Total | 26 | 0 | 0 |

**Command:** `npx vitest run server/__tests__/devList51Items.test.mjs -t "37 Tax Connect filing is blocked"`  
**Start:** 20:58 Avrupa/Berlin. Exit 0. 1 passed, 50 skipped, 0 failed.

`part6Foundation` was not run. No paid API, paid SaaS, or commercial service was called.

## Production safety

`BUZZARD_SALES_ENABLED` was unset. `isSalesEnabled()` returned false. `getSafetySnapshot` returned `canConnectLive: false` and `liveImportEnabled: false`. No supplier, payment, sanctions list, ELSTER, or Tax Connect live connection was activated.

The Vitest commands above did not change `server/data/buzzard.db`. Its SHA-256 before and after those commands was `82f2075caeee158ccbf2425bee93191787b6e26bb66bed0f76baf86375245892`, size 1,753,088 bytes, mtime 02.12.2026 18:37 Avrupa/Berlin.

A later inspection in an ordinary Node process, not Vitest, required `getSafetySnapshot`. That loads `productionSafetyGate`, which loads `goLiveApproval`, which loads `server/lib/db.js`. Outside Vitest, `resolveDbPath()` is `server/data/buzzard.db`, and `db.js` opens that file while creating tables that already exist. At 20:58 Avrupa/Berlin the file’s SHA-256 became `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8`. The size stayed 1,753,088 bytes. A read-only copy then showed 218 tables, 6 `products`, 1 `pim_products`, 1 `pim_core_products`, 0 `users`, 0 `orders`, 0 `commerce_orders`, and no `germany_tax_entries` table. The Phase 16 Germany post did not land in the catalog. The previous bytes were not saved, so this audit does not claim the row contents are byte-identical to the file from 02.12.2026. The file is gitignored. It was not committed.

## Acceptance

| Item | Result |
|---|---|
| 16.1 Sanctions predicate | Passed. Listed party `LISTED_PARTY`. Missing, unknown, and stale lists `HUMAN_REVIEW`. Loose `CLEARED` object does not satisfy the check. |
| 16.2 ELSTER dry-run | Passed. All four of `ok === false`, `live === false`, `filed === false`, and `code === "ELSTER_BLOCKED"` are required together. |
| 16.3 Tax Connect lock | Passed as a lock. `ok: false`, `BLOCKED_EXTERNAL`, excluded from the software score, no filing client in the phase module. |
| `completeClaim` | false |
| Ledger status | `SOFTWARE_PARTIAL` |
| Sales | disabled |
| Phase 17 | not started |

No application file was changed in this closure.
