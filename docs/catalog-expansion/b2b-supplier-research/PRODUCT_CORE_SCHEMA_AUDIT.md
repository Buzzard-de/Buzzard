# Product Core schema audit

Research date: 3 December 2026 (Europe/Berlin). Read-only inspection of `server/data/buzzard.db` with SQLite `mode=ro`. No migration ran. No row was updated.

The running schema is not only the `CREATE TABLE` text. `server/lib/db.js` calls `ensureColumn` and `migrateCoreFoundationPart16`, which add columns when `PRAGMA table_info` does not already list them. There is no `schema_migrations` table. Starting the server applies those functions. This audit did not start that path.

## `pim_core_products` as stored

32 columns. The create statement ends at `updated_at`. The live table also has:

| Column | Type | Default | Meaning today |
| --- | --- | --- | --- |
| `price` | REAL | 0 | Single shelf amount. `createProduct` writes `Number(input.price) \|\| 0`. |
| `currency` | TEXT | `EUR` | One currency for that amount. |
| `purchase_price` | REAL | null | Added by `migrateCoreFoundationPart16`. `createProduct` does not write it. |
| `price_updated_at`, `stock_updated_at`, `supplier_updated_at` | TEXT | null | Added by the same migration. Not written by `createProduct`. |
| `provenance_json` | TEXT | `{}` | Added by the same migration. |
| `ean`, `gtin`, `mpn` | TEXT | null | Unique indexes where the value is not null and not empty. |
| `supplier_sku`, `supplier_id` | TEXT | null | One supplier identity on the product row. |
| `stock` | INTEGER | 0 | A missing quantity becomes 0 on insert. |

The one stored PIM product has `purchase_price` null. Its `price` is not 19.

Unique indexes: SKU, and partial unique indexes on `ean`, `gtin`, and `mpn`. A second product row with the same EAN cannot be inserted. The MPN index is not limited to one brand.

## Other price stores in the same file

| Table | Price columns | Rows observed | Risk |
| --- | --- | --- | --- |
| `products` | `price_eur` NOT NULL, `supplier_cost_eur` REAL default 0 | 26 products. All 26 `supplier_cost_eur` values are 0. None has `price_eur` 19. | A default 0 is not evidence of a real zero purchase price. |
| `pim30_products` | `cost_price` default 0, `selling_price` default 0, `currency` default EUR, `tax_class` default `standard` | Separate PIM. `tax_class` is not a rate. | Not the Product Core write path. |
| `supplier_products` | `cost_eur`, `stock` default 0 | Unique on `(supplier_id, supplier_sku)`. Currency is fixed as EUR by the column name. | No VAT column. |
| `pim_core_supplier_mappings` | No price | Index on `(supplier_id, supplier_sku)` is not unique. | Two mappings for one supplier SKU are possible. |
| `pim_core_product_staging` | Prices only inside JSON | 0 rows | The staging table can hold a raw offer without a column for it. |
| `pim_core_variants` | `price_delta` default 0 | Delta from the parent `price`, not a purchase price. | |
| `price_overrides` | `price` by `product_id` and `locale` | No actor, old value, or reason. | Not a VAT override. |
| `tax_rates` | `rate` REAL | DE 0.19, AT is absent, FR 0.20, and 18 other countries as fractions. | This is a fraction. `cartCheckout.js` uses percents such as 19. |
| `cc_carts` | `country` default `DE`, `currency` default `EUR` | The column default is Germany before any tax function runs. | |

`offers` is a coupon table, not a supplier offer.

## Code that reads or writes price and VAT

- Catalog import writes `supplier_price` and a marked-up `price`, and sets `vat_rate` with `base.vat_rate || 19`. That JSON catalog is not `pim_core_products`.
- `productValidator.js` stores omitted VAT as 19 percent.
- `cartCheckout.js` uses an eight-country percent table and substitutes 19. Empty country becomes DE.
- `taxProvider.js` uses the same eight countries as percents. Omitted country becomes DE. An explicit unknown country blocks.
- `customerCheckout.js` reads `tax_rates` as a fraction and returns 0.19 when the country is missing or absent. Empty country becomes DE.
- PIM validation and `canPublishProduct` do not read VAT. Product Core insert does not write `purchase_price` or VAT.
- Staging copies purchase into `price` when retail is missing, and also puts `purchasePrice` in metadata.

Historical 19 percent values in code are not the same as the 26 legacy rows. Those rows must stay untouched. Their zero costs must not be promoted to known purchase prices.
