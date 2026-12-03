# VAT override audit model

Research date: 3 December 2026 (Europe/Berlin). Isolated database only.

`vat_overrides` stores `product_id`, `country_code`, `old_value_json`, `new_value_json`, `actor_id`, `changed_at`, and `reason`. A row is refused when any of actor, old value, new value, time, or reason is missing. The insert does not change `pim_core_products.price` or `purchase_price`.

`price_overrides` in the live catalog is a different table. It has no actor, old value, or reason. It was not altered.

Production VAT paths that still default or ignore status, and that this batch did not edit:

- `server/lib/productValidator.js` sets omitted `vat_rate` to 19.
- `server/lib/importPipeline.js` uses `base.vat_rate || 19`.
- `server/lib/cartCheckout.js` uses `country || "DE"` and then `|| 19`.
- `server/lib/commerce/taxProvider.js` defaults the country argument to `DE`.
- `server/lib/customerCheckout.js` uses `country || "DE"` and returns 0.19 when the tax row is missing.
- `server/plugins/ordersPlugin.js` reads `product.vat_rate` with no unknown state.
- `server/lib/pim/productValidation.js` does not read VAT, so publication can still pass.
- `cc_carts.country` still defaults to `DE` in the live schema.

Sandbox import audit rows go to `sandbox_import_audit` in the memory database, with correlation id, idempotency key, supplier id, result, and detail.
