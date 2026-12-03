# Batch 18 report

Research date: 3 December 2026 (Europe/Berlin). Branch `cursor/b2b-supplier-discovery-c293`. This batch continues PR #521. It does not open a second pull request.

Baseline at `b22eb876`: 85 candidates, all `PARTIALLY_VERIFIED`, 29 manufacturer and direct B2B, 4 named file or message companies, 57 of 57 mains, 8 single-candidate mains. Sales lock closed. Phase 9 not complete. No production code had been changed in batch 17.

## What this batch did

Read `server/data/buzzard.db` in read-only mode. Designed offer, market, and override tables. Did not migrate and did not update a product row. Added an in-memory fixture that keeps two purchase prices off one shelf price. Phase 9 is not complete.

## Schema findings that change the earlier note

`pim_core_products` already has a nullable `purchase_price` column, added by `migrateCoreFoundationPart16`. `createProduct` does not write it. The one PIM row has that column null. The legacy `products` table has 26 rows whose `supplier_cost_eur` is 0 because the default is 0. `tax_rates.rate` is a fraction, while cart code uses percents. `cc_carts.country` defaults to `DE`.

## Counts

| Item | Count |
| --- | --- |
| Candidates | 85 |
| New this batch | 0 |
| `PARTIALLY_VERIFIED` | 85 |
| `VERIFIED` | 0 |
| Phase 9 production-complete | 0 percent |

Two of the eleven tracker rows are documents: research recorded, and this data model designed. The other nine are open. A document and a sandbox test are not a connection.
