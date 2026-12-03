# Batch 23 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`, starting from `18c1bcd1`. No second pull request. No supplier was contacted. The candidate list was not expanded. The sales lock was not changed.

## Completed technical work

`SQLITE_LOCKED` is no longer retried. The default busy limit stays 5 attempts, with pauses of `40 * attempt` milliseconds. Five exhausted attempts still write no offer, no idempotency row, and no revision. A later call with the same key creates one revision. A different key with a different amount is `conflicting_offer_update`. A replay of the first key stays `idempotent`, and the stored amount stays 20. The shelf price stays 49 EUR.

## Verified test evidence

`batch23TechnicalRemediation.test.mjs` uses the sandbox driver.

| Check | Result |
| --- | --- |
| Separate Node process while another connection holds `BEGIN IMMEDIATE` | `SQLITE_BUSY`, `attempts: 1`. Not `SQLITE_LOCKED`. Zero rows |
| Default busy limit, `busy_timeout` 0, same temp file | `SQLITE_BUSY`, `attempts: 5`. Zero rows, then one create |
| Different key after that create | `conflicting_offer_update`. One revision remains |

The Batch 18 through 22 isolated files were run again in the same command. `part6Foundation` was not run.

## One-off SQLite probe

`server/__tests__/fixtures/batch23SqliteProbe.c` was compiled once against the bundled SQLite sources and run on a temp file. It is not part of vitest.

| Case | Code | Text |
| --- | --- | --- |
| `sqlite3_commit_hook` returns non-zero | 19 | `constraint failed`. Row count 0 |
| Same process, private cache | 5 | `database is locked` (`SQLITE_BUSY`) |
| Same process, shared cache | 6 | `database table is locked` (`SQLITE_LOCKED`) |
| Separate process | 5 | `database is locked` (`SQLITE_BUSY`) |

`better-sqlite3` opens the database without `SQLITE_OPEN_SHAREDCACHE` and does not expose `sqlite3_commit_hook`. The probe is not a sandbox pass.

## Unresolved technical limitations

A crash during the commit `fsync` was not injected. The commit hook cannot be installed on the sandbox connection without a native change, and that change was not made. Shared-cache `SQLITE_LOCKED` cannot appear on this driver. Five attempts do not wait out a lock that lasts longer than the pauses plus `busy_timeout`.

## External dependencies and approval

No candidate gained documentary evidence in this batch. Counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`. Libri stays a technical preparation candidate. Approval stays `PENDING HUMAN APPROVAL`.

These actions need Süleyman Bey. This batch does not take them:

- Approve or refuse Libri.
- Allow any supplier contact, account, or file request.
- Accept a fixture in writing.
- Authorize live operation.
- Decide, in Batch 24, whether the sandbox work stops while Phase 9 stays open.

## Batch 24

Batch 24 is a review and a decision. The fixed checklist is in `PHASE_9_FINAL_TECHNICAL_AUDIT.md`. This batch does not start it.

Phase 9 is not complete.
