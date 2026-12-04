# Product price separation specification

Research date: 3 December 2026 (Europe/Berlin). Not implemented. Product Core cannot store the separate prices without a schema change, and several readers already copy one price into the other.

## Current fields

| Store | Purchase price | Retail price | VAT | Currency |
| --- | --- | --- | --- | --- |
| Catalog product in `server/lib/importPipeline.js` | `supplier_price.amount` | `price`, calculated by markup from the purchase amount | `vat_rate`, defaulted | `supplier_price.currency`, shelf currency copied from it |
| `pim_core_products` | No column | `price REAL DEFAULT 0` | No column | `currency TEXT DEFAULT 'EUR'` |
| Staging projection in `productStagingService.js` | `metadata.purchasePrice` | `price`, set to retail or else purchase | No field | `metadata.currency` |

`createProduct` writes `Number(input.price) || 0`. A missing retail price becomes 0. The staging projection sets `price` to `n.retailPrice || n.purchasePrice`, so a purchase price becomes the shelf price before that write.

## Collapses that must not be reused for supplier data

- `importPipeline.normalizeIncomingRecord` fills purchase from `supplier_price`, then `purchase_price`, then `price`, then 0.
- `supplierImportPipeline.normalizeRecordFields` copies `price` into `supplier_price` when purchase is absent.
- `supplierProductNormalizer.pickPrice` uses a bare `price` as the purchase price.
- `dryRunSupplierAdapter` maps `supplier_price` onto `price` when it builds a sample view.
- `pricing.calculateSalePrice` builds a shelf amount from the purchase amount with a default markup of 38. That is a Buzzard retail calculation. It is not the supplier's recommended price.

## Target fields

Add these columns. Do not reuse `price` for more than one of them.

| Field | Meaning |
| --- | --- |
| `supplier_purchase_amount` | Amount payable to the supplier. Nullable. |
| `supplier_purchase_currency` | Currency of that amount. |
| `recommended_retail_amount` | Supplier's stated selling price, such as a Libri selling price. Nullable. Not the shelf price. |
| `recommended_retail_currency` | Currency of the recommended price. |
| `retail_amount` | Buzzard shelf price. Nullable until a person or a pricing rule sets it. |
| `retail_currency` | Currency of the shelf price. |
| `vat_rate` | Nullable number. `0` is a known zero. |
| `vat_status` | `known` or `unknown`. |
| `vat_country` | Destination country of the rate. |
| `market_prices_json` | Optional list of `{ country, amount, currency, vat_status }`. Empty until a market price exists. |

The existing `price` and `currency` columns stay. After the columns exist, new writes copy `retail_amount` into `price` only when `retail_amount` is known. They do not copy the purchase amount into `price`.

## Compatibility

- Existing rows keep their current `price` and `currency`. The new columns stay null. A null purchase price does not mean 0.
- A historical `price` is not reclassified as purchase or as recommended retail. A person may copy it with an override that records identity, old value, new value, date, and reason.
- Readers that need a shelf price keep reading `price` until they are switched. They must not start reading `supplier_purchase_amount` as the shelf price.
- `calculateSalePrice` may propose a `retail_amount`. It must not persist that proposal unless the import is explicitly in a pricing mode. Supplier import is not that mode.

## Migration

1. Add the nullable columns with a migration that does not `UPDATE` existing prices.
2. Change new supplier writes to fill the new columns and to leave `price` unchanged when retail is unknown.
3. Remove the fallbacks listed above only after the tests prove a missing purchase price stays null and a missing retail price stays null.
4. Do not run this migration in the research batch. `CREATE TABLE IF NOT EXISTS` will not alter a database that already has the table.

## Rollback

Revert the write path. Leave the new nullable columns in place and unused. Do not drop them in the same step as the revert, and do not copy their values back into `price`.
