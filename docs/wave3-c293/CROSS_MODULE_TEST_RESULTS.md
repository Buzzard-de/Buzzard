# Cross-module test results — wave 3

Date: 21 December 2026, Europe/Berlin  
Worktree: `/tmp/buzzard-wave3-c293/integration`  
Locks: `BUZZARD_SALES_ENABLED=0`, `STOCK_BUY=BLOCKED`, `BUZZARD_DB_PATH` unset, `BUZZARD_SUPPLIER_PERSISTENCE=0`  
`server.js` was not started.

## Coordinator suites

| Suite | Result |
| --- | --- |
| `vitest.final-wave.config.ts` | 207/207 passed |
| Isolated HTTP integration | 6/6 passed |
| Plugin binding audit | 1/1 passed |
| Isolated store guard | 1/1 passed |
| Order foundation | 32/32 passed |
| Orchestrator foundation | 45/45 passed |
| Supplier foundation | 30/30 passed |
| Pusat completion + final | 6/6 + 8/8 passed |
| Esat completion + final | 8/8 + 12/12 passed |
| Payment/logistics completion + final | 11/11 + 10/10 passed |

## Group compatibility checks

| Group | Check | Result |
| --- | --- | --- |
| G01 | G03 availability source and G05 supplier selection | passed in product final-wave 12/12 |
| G02 | G03 persistent reservation and supplier credit link | passed in order final-wave 11/11 |
| G03 | G01/G02 bind and stock-buy refuse | passed in inventory final-wave 8/8 |
| G04 | supplier cost quote, shipping, marketplace payload, `vatVerified: false` | passed in pricing final 8/8 |
| G05 | unified HTTP/TS store, adapters, XXE, stock-buy refuse | passed 12/12 final |
| G06 | sandbox adapters, real-account EXTERNAL ACCESS REQUIRED, `published: false` | passed sandbox HTTP 6/6 |
| G07 | EU-27 config, EE/RO/SK VAT conflict, unverified rates | passed market final 8/8 |
| G08 | session spoof refuse and local dry-run approval | passed 8/8 |
| G09 | Pusat session audit and skip-security fail closed | passed 12/12 |
| G10 | unpaid PayPal, refused labels, order tracking dry-run | passed 10/10 final |

## Isolated HTTP flow

The coordinator host created a product, synced G03 stock, read G01 availability from G03, reserved a dry-run order on G03, quoted a non-chargeable price, ingested a G05 API feed into the unified store, kept EE VAT unverified, refused marketplace real-account publish, and refused PayPal capture plus DHL labels.

## Failures

No remaining failure in the suites listed above.

## Not run

- Production `server.js`
- Live supplier, marketplace, payment, carrier, VAT, customs, sanctions, or identity calls
- Tests against protected databases
- GitHub CI, because these PRs do not target `main` or `cursor/internal-software-completion-c293`
