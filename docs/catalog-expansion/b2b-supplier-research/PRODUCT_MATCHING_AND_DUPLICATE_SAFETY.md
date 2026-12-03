# Product matching and duplicate safety

Research date: 3 December 2026 (Europe/Berlin).

## What the code does now

| Check | Behavior | Risk |
| --- | --- | --- |
| Catalog `findDuplicate` | Same supplier SKU updates one row. Same EAN on another supplier is skipped. | The second supplier is dropped instead of stored as an offer. |
| `productIdentifiers.assertUnique` | Duplicate SKU, EAN, GTIN, or MPN throws. | MPN is unique without a brand, so two brands can collide. |
| Partial unique indexes on `pim_core_products` | A second row with the same EAN or GTIN cannot be inserted. | The same EAN from two suppliers must be two offers on one product, not two products. |
| `supplier_products` | Unique `(supplier_id, supplier_sku)`. | A repeated SKU from one supplier is an update. The column is EUR only. |
| `pim_core_supplier_mappings` | Index on supplier and SKU is not unique. | Duplicate mapping rows are possible. |
| Quality fingerprints | Brand plus SKU hash flags a repeat in one dry-run batch. | A similar title is not a fingerprint. Keep it that way. |
| Name | Not an identifier in the sandbox. | Do not add a name merge. |

## Precedence

1. Same supplier and same supplier SKU: update that offer. Do not change the shelf price.
2. Valid EAN or GTIN that matches one product: attach an offer. Do not insert a second product.
3. Same EAN from another supplier: a second offer. Different purchase prices are allowed. Different titles are a conflict flag, not a merge.
4. Brand plus MPN, both present, and only one product: a candidate match that stays unconfirmed until a person accepts it. Do not use MPN alone.
5. Anything else, including a similar name: unmatched. Stage it. Do not create a product.

A missing or invalid identifier stops at step 5. A failed import leaves the previous offer and the shelf price unchanged. A repeated idempotency key is a no-op.

The in-memory fixture `server/__tests__/fixtures/priceModelSandbox.mjs` demonstrates this precedence. It does not write `buzzard.db`.
