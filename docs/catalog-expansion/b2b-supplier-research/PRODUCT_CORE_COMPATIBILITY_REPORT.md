# Product Core compatibility

Research date: 3 December 2026 (Europe/Berlin).

`productCore.createProduct` still inserts `price` as `Number(input.price) || 0` and `currency` as `input.currency || "EUR"`. The insert list does not include `purchase_price` or `vat_rate`. This batch did not call `createProduct`. `server/__tests__/part6Foundation.test.mjs` was not run because that call writes a new product into the shared catalog file.

The isolated fixture creates a shelf row with price 49 EUR and `purchase_price` null, then applies the new tables. The snapshot of `id`, `sku`, `ean`, `price`, `currency`, and `purchase_price` matches before and after. The legacy fixture row keeps `price_eur` 12 and `supplier_cost_eur` 0. Offer writes do not issue an update against either product table.

The live file was checked read-only after the tests: 1 PIM row, `purchase_price` null, 26 legacy rows, and none of the new tables present.

Existing uniqueness indexes on `pim_core_products` were not changed.
