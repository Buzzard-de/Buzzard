# Batch 22 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`, starting from `fdeffec5`. No second pull request. No supplier was contacted. The sales lock was not changed.

## Offer identity

An offer's identity is `supplier_id` plus `supplier_sku`. A different idempotency key no longer replaces the purchase amount.

| Submission | Result |
| --- | --- |
| First key for that supplier and SKU | `created`. Revision 1 stores the amount. |
| Same key again | `idempotent`. The stored amount stays. |
| New key, same amount and currency | `duplicate`. No new revision. |
| New key, different amount, no update request | `conflicting_offer_update`. The row and revision 1 stay. The audit records `different_terms_without_update`. |
| `updateOffer: true` with a different expected amount | `stale_offer`. The row stays. |
| `updateOffer: true` without an expected amount and currency | `expected_offer_required`. The row stays. |
| `updateOffer: true` with the stored amount and currency | `updated`. Revision 1 keeps the old amount. The current row takes the new amount. |

Two processes with different keys and amounts left one offer. The rejected process reported the winner's amount as `previous`. A second supplier using the same SKU string got its own row. The first supplier's amount did not change. The shelf price stayed 49 EUR.

This flag is an explicit sandbox write. It is not supplier approval and it is not commercial authorization.

## Commit boundary

`failBeforeCommit` throws inside the transaction callback after the writes and before the callback returns. That is a simulated failure immediately before SQLite commits. Offer, idempotency, and revision counts were 0. It was not retried.

A separate process inserted an offer and an idempotency row, then received `SIGKILL` before commit. Both rows were absent afterward. A later process commit created one offer. A second process with the same key was `idempotent`, and the amount stayed 20.

A crash inside SQLite's commit call was not reproduced. It was not tested.

## Retry

The default attempt count is still 5. The pause after a failed retryable attempt is `40 * attempt` milliseconds. Five exhausted attempts pause 400 ms in total, plus each attempt's `busy_timeout`. There is no separate wall-clock cap. The lock test set `busy_timeout` to 0 and `busyAttempts` to 5. The child returned `SQLITE_BUSY` with `attempts: 5` and wrote nothing. After the lock was released, the same key created one offer, and a replay with a different amount stayed idempotent.

`SQLITE_LOCKED` is in the retryable set. The process lock test did not produce that code. It produced `SQLITE_BUSY`. A constraint error is not retried.

## Schema

Applying the isolated schema twice kept the product snapshot. An older `supplier_offers` column list was left unchanged, and `sandbox_offer_revisions` was added beside it. A failed create rolled the new tables back. The live catalog was not migrated. After the tests it still had none of the sandbox tables, 1 PIM product, and 26 legacy products.

## Not claimed

Phase 9 stays at 0 percent. Supplier counts stay 85 `PARTIALLY_VERIFIED` and 0 `VERIFIED`.

`server/__tests__/part6Foundation.test.mjs` was not run. It writes the shared catalog.
