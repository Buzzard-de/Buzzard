# Test results — final completion wave

Environment: isolated worktree `/tmp/buzzard-final-c293/integration`  
Date: 21 December 2026, Europe/Berlin  
Locks: `BUZZARD_SALES_ENABLED=0`, `STOCK_BUY=BLOCKED`, `BUZZARD_DB_PATH` unset  
Coordinator retest also set `BUZZARD_SUPPLIER_PERSISTENCE=0` so supplier registry load does not open the worktree catalog copy.

Protected databases were not used as test databases. Main DB hash `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`. Hub DB hash `820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b`.

`server/server.js` was not started.

## Coordinator suites

| Area | Command / suite | Result |
| --- | --- | --- |
| Unit + engine completion + final-wave Vitest | `npx vitest run --config vitest.final-wave.config.ts` | 203/203 passed |
| Isolated HTTP / API / end-to-end dry-run | `lib/final-wave.integration.test.ts` | 6/6 passed |
| Isolated store / database guard | `server/__tests__/finalWaveIsolatedStore.test.mjs` | 1/1 passed |
| Order workflow foundation | `lib/order-engine/orderEngine.test.ts` | 32/32 passed |
| Order completion + final | included in 203 and separately 22+11 | passed |
| Inventory workflow | completion 15 + final 8 | 23/23 passed |
| Pricing | completion 19 + final 8 | 27/27 passed |
| Supplier | completion 19 + final 9 + foundation 30 | passed |
| Marketplace | completion 8 + sandbox HTTP 6 | 14/14 passed |
| Market | completion 16 + final 8 | 24/24 passed |
| Pusat AI | wave-1 6 + wave-2 8 | 14/14 passed |
| Orchestrator | foundation 45 + completion 5 + final 3 | 53/53 passed |
| Security | Esat wave-1 8 + wave-2 11 | 19/19 passed |
| Payment | wave-1 11 + wave-2 included in 10 | passed |
| Logistics | included in G10 21 | 21/21 passed |
| Parallel integration | `lib/parallel-integration.completion.test.ts` | 9/9 passed |

## Isolated HTTP end-to-end checks

The coordinator host loaded all ten `finalWave*.js` plugins and verified:

- every group status route returned `live: false`
- commercial order create returned `SALES_DISABLED`
- inventory stock-buy stayed `purchased: false`
- product create and update succeeded on the isolated store
- inventory sync, availability, and reserve succeeded without purchase
- product availability after G03 sync reported `source: g03-persistent-inventory`
- dry-run order create reserved against G03 persistent inventory when the fixture offer was synced
- pricing quote stayed `chargeable: false` and `vatVerified: false`
- dry-run order create succeeded
- EE VAT stayed unverified
- Amazon real-account call returned EXTERNAL ACCESS REQUIRED and `published: false`
- skipped commercial security checks failed closed
- PayPal create stayed unpaid
- DHL label generation kept `labelPurchased: false`

## Failures found and handled

One coordinator assertion failed on the first merged Vitest run because a gitignored worktree `server/data/buzzard.db` copy appeared after G01 tests loaded supplier persistence, which requires `server/lib/db.js`. The copy hash was not the protected main or hub hash. The assertion was corrected to compare protected hashes. Retest with supplier persistence off passed 201/201 on 20 December. The 21 December G01/G02 to G03 bind retest passed 203/203.

No production test failure remains in the suites listed above.

## What was not run

- Production `server.js` process
- Live marketplace, supplier, payment, carrier, VAT, customs, or sanctions calls
- Tests against `/workspace/server/data/buzzard.db` or the hub database
- GitHub CI for wave-1 PRs `#537`–`#547`, because those PRs target a branch outside the CI workflow filter
