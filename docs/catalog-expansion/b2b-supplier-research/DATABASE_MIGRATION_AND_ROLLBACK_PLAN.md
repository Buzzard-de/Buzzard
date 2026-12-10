# Database migration and rollback plan

Research date: 3 December 2026 (Europe/Berlin). Not executed.

## How this project migrates today

`server/lib/db.js` runs named functions at startup. `ensureColumn` reads `PRAGMA table_info` and runs `ALTER TABLE ... ADD COLUMN` only when the name is absent. `migrateCoreFoundationPart16` already added `purchase_price` and the timestamp columns that way. There is no migration version table. A new change should be a new function called after Part 17, still additive, still not an `UPDATE` of product rows.

## Before

`pim_core_products.price`, `currency`, and nullable `purchase_price` stay. `products.price_eur` and `supplier_cost_eur` stay. `tax_rates.rate` stays a fraction. No VAT column exists on Product Core.

## After

Add empty tables. Do not add a required column. Do not drop a column.

`supplier_offers`: id, supplier_id, supplier_sku, product_id nullable, purchase_amount nullable, purchase_currency nullable, price_basis default `UNKNOWN`, recommended_amount nullable, recommended_currency nullable, recorded_at, source. Unique on `(supplier_id, supplier_sku)`.

`market_prices`: id, product_id, country_code, retail_amount nullable, retail_currency nullable, vat_rate nullable, vat_status default `UNKNOWN`, vat_source nullable, calculated_at. Unique on `(product_id, country_code)`.

`vat_overrides`: id, product_id, country_code, actor_id, old_value_json, new_value_json, changed_at, reason. `reason` not null.

## Order

1. Take a file backup of the database with SQLite backup, not a copy during a write.
2. Open a transaction.
3. `CREATE TABLE IF NOT EXISTS` the three tables and their unique indexes.
4. Commit.
5. Run a read-only check: product count, a checksum of `pim_core_products.id, sku, ean, price, currency, purchase_price`, and the same for `products.id, sku, price_eur, supplier_cost_eur`, are unchanged. New tables have zero rows.
6. If the check fails, roll back the transaction. If the process died after commit, drop only the three new tables when they are still empty, then restore the backup if any product checksum differs.

## What the migration must not do

- No `UPDATE` of `price`, `purchase_price`, `price_eur`, `supplier_cost_eur`, or `tax_rates`.
- No insert of a purchase amount or a VAT rate.
- No conversion of stored 19 values.
- No change to `cc_carts.country` default. That default is a separate blocker.

## Compatibility

An old build does not select the new tables, so it keeps reading `price`. A new build must treat an empty `market_prices` row as VAT `UNKNOWN` and must not fall through to 19. Until that code exists, do not run the migration on a production file. This batch did not run it on `server/data/buzzard.db`.

## Rollback

Restore the backup, or drop the three new tables if they contain no accepted rows and the product checksum matches the pre-migration checksum. Do not drop `purchase_price`. It is already on the live table and was not created by this proposal.
