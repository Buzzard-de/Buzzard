# Supplier offer identity and update policy

Research date: 3 December 2026 (Europe/Berlin). Isolated sandbox only.

## Identity

The current offer row is unique on `supplier_id` and `supplier_sku`. The same SKU text from another supplier is a different offer. The shelf product is not the offer identity. A shared EAN can point two suppliers at the same product without merging their offers.

`sandbox_offer_revisions` stores accepted versions. Version 1 is the created amount. An accepted update appends the next version and then changes the current row. A rejected update does not append a version and does not change the row.

## Decisions

| Case | `action` | Writes the current row | Idempotency row |
| --- | --- | --- | --- |
| New supplier SKU | `created` | Insert | Stores the created result |
| Same idempotency key | replay, `idempotent: true` | No | Unchanged |
| Same terms, new key | `duplicate` | No | Stores the duplicate result |
| Different terms, no `updateOffer` | `rejected`, error `conflicting_offer_update` | No | Stores the rejection, including `previous` |
| `updateOffer` without the stored amount and currency | `rejected`, error `expected_offer_required` | No | Stores the rejection |
| `updateOffer` with a different expected amount | `rejected`, error `stale_offer` | No | Stores the rejection |
| `updateOffer` with the stored amount and currency | `updated` | Update after the new revision is inserted | Stores the update |

The audit row `detail_json` carries `reason`, `previous`, and the submitted amount. The rejection reason for a silent price change is `different_terms_without_update`.

`updateOffer` only tells the sandbox that this call intends to replace the stored amount. It does not approve a supplier, open an account, or authorize a purchase.

## Key scope

`sandbox_idempotency.idempotency_key` is unique for the whole sandbox file. A second submission that reuses a key receives the first result, even when the amount in the new request differs. Callers must not reuse a key for a different submission.

## Batch 19 and 21 compatibility

`supplier_offers` columns are unchanged. Databases created by Batch 19 or 21 gain `sandbox_offer_revisions` on the next isolated schema apply. If a current row has no revision yet, the first accepted update stores the previous amount as a `preserved` revision before writing the new version.
