# Supplier offers implementation

Research date: 3 December 2026 (Europe/Berlin). Isolated database only.

`supplier_offers` columns: `id`, `product_id`, `supplier_id`, `supplier_sku`, `purchase_amount`, `purchase_currency`, `price_basis` (`NET`, `GROSS`, `UNKNOWN`), `recommended_amount`, `recommended_currency`, `source`, `recorded_at`, `offer_status`. Unique on `(supplier_id, supplier_sku)`. Status in this sandbox is `STAGED`.

A missing purchase amount stays null. A bare `price` field is not copied into `purchase_amount`. The existing `pim_core_products.price` and `purchase_price` columns are not updated. Currency is stored only when it is three letters. A different purchase currency sets `currencyMismatch` and does not convert.

`applyIsolatedOfferSchema` is not called from `server/lib/db.js`. A second call is a no-op when the columns already match. An existing table with a different column list raises `schema_mismatch` and does not run `ALTER TABLE`.
