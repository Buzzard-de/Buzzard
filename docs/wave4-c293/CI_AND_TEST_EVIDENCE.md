# CI and test evidence

Date: 21 December 2026, Europe/Berlin  
Worktree: `/tmp/buzzard-wave3-c293/integration`  
Locks: `BUZZARD_SALES_ENABLED=0`, `STOCK_BUY=BLOCKED`, `BUZZARD_SUPPLIER_PERSISTENCE=0`, `BUZZARD_DB_PATH` unset

## Why CI did not run

`.github/workflows/ci.yml` runs on pull requests targeting `main` or `cursor/internal-software-completion-c293` only. PRs #559–#562 target `cursor/g00-final-integration-c293`. GitHub reported zero check runs for the coordinator head.

Wave 4 did not edit workflow files, did not push to `main`, and did not merge.

Safe isolated path used here: run the existing local suites in `/tmp/buzzard-wave3-c293/integration` after proving path guards refuse protected catalogs.

## Pre-test isolation proof

Path guard refused:

- `/workspace/server/data/buzzard.db`
- `/tmp/buzzard-safe-forward-c293/server/data/buzzard.db`
- `/tmp/buzzard-273-safe-integration-c293/.isolated-test/buzzard.db`
- worktree `server/data/buzzard.db`

## Results

| Suite | Result |
| --- | --- |
| Final-wave vitest, clean env | PASS 207/207 |
| Isolated lib foundation | PASS 107/107 |
| Pusat / Esat / paylog node tests | PASS 55/55 |
| Plugin binding | PASS 1/1 |
| G09 branch standalone controller load | FAIL `MODULE_NOT_FOUND sessionStore` |
| Production `server.js` | NOT RUN |
| GitHub CI for #559–#562 | NOT RUN |
| Live supplier/marketplace/payment/carrier/VAT/identity | BLOCKED / EXTERNAL ACCESS REQUIRED |

One earlier final-wave run scored 206/207 because leftover Wave-4 probe env set conflicting G05 paths. That was auditor environment pollution, not a clean-suite failure. Clean rerun: PASS 207/207.

## Hash check

Before and after tests, protected DB hashes were unchanged.
