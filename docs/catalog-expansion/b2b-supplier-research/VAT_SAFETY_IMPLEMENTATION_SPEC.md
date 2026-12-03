# VAT safety implementation specification

Status: specification only. Research date: 3 December 2026 (Europe/Berlin).

`server/lib/productValidator.js` was not modified. No publication path, price table, or database was changed. This specification replaces nothing in the earlier `VAT_IMPLEMENTATION_SPECIFICATION.md`. It adds the paths found in the current tree and the tests a later change would need.

## Where 19 is assumed today

| Path | Current behavior | Effect |
| --- | --- | --- |
| `server/lib/productValidator.js` lines 148–151 and 183 | `input.vat_rate != null ? Number(input.vat_rate) : 19`, then the number is stored. | An omitted rate becomes 19. A present 0 stays 0. |
| `server/lib/importPipeline.js` line 92 | `vat_rate: base.vat_rate \|\| 19`. | A missing rate becomes 19. A stored 0 also becomes 19, because 0 is falsy. |
| `server/lib/importPipeline.js` lines 27–28 | Purchase amount falls through `supplier_price`, then `purchase_price`, then `price`, then 0. | A selling price can be stored as the purchase price. |
| `server/lib/cartCheckout.js` lines 23–24 | Unknown country codes use `\|\| 19`. An empty country is first turned into `DE`. | A country with no row is taxed at 19. |
| `server/lib/commerce/taxProvider.js` lines 17–31 | An unknown country returns `tax_rate_unknown` and blocks. `calculateTax` defaults the country argument to `DE`. | An omitted country is German 19. A truly unknown country is blocked. |
| `server/plugins/ordersPlugin.js` lines 87–88 | Uses `product.vat_rate` with no local default. | If the product already carries the validator's 19, the order uses 19. If the field is missing, the amount is not a usable tax. |
| `server/lib/pim/productValidation.js` | Does not read `vat_rate`. | `productCatalogPublish.js` can publish a product that has no VAT field, provided the other PIM checks pass. |
| `server/lib/pim/productStagingService.js` | Retail price falls back to the purchase price when retail is missing. | A purchase price can become the shelf price. |
| `server/lib/supplier/supplierImportPipeline.js` | A bare `price` is copied into `supplier_price` when no supplier price is present. | The same collapse, on the dry-run import. |

`scripts/generate-product-catalog.mjs` also writes 19. Copies under `exports/` repeat the old validator and are not the running server.

## Required behavior

1. An omitted, null, or blank rate stays unknown. The stored value is null, and the status is `unknown`. The validator must not write 19 or 0 in its place.
2. A supplied 0 stays 0. It is a known zero rate, not a missing rate.
3. The rate is stored with the destination country, the source, and the time. A German rate does not fill an Austrian or Danish product.
4. Publication for a country is blocked while that country's rate is `unknown`. The PIM publish check must fail on that state. A warning is not enough.
5. `supplier_price` and the customer `price` stay separate. A Libri selling price is a recommended price. It is neither the purchase price nor the shelf price. A missing retail price stays missing.
6. A person may set a rate only with an override that stores identity, old value, new value, date, and reason. The old value may be an explicit unknown. The reason may not be empty. The override is appended.

## Override record

| Field | Rule |
| --- | --- |
| `actor_id` | Required. The person who set the rate. |
| `old_value` | Required. Previous country and rate, or an explicit unknown marker. |
| `new_value` | Required. Country and a numeric rate from 0 through 100. |
| `changed_at` | Required. Date and time. |
| `reason` | Required. Empty text is rejected. |

The override does not open the sales lock and does not approve a supplier. It belongs on the product field. `goLiveApproval.js` stays the commerce go-live record and is not a second VAT module.

## Regression scenarios for a later change

These tests are specified here and were not added against production behavior.

1. Omitted `vat_rate` is stored as unknown, not 19.
2. `vat_rate: 0` stays 0 through the catalog import.
3. `vat_rate: null` stays unknown through the catalog import.
4. Publish fails when the destination country has no resolved rate.
5. A known German rate does not satisfy an Austrian destination.
6. A payload with only `price` does not fill `supplier_price`, and a payload with only `supplier_price` does not fill the shelf price.
7. An override without actor, old value, new value, date, or reason is rejected.
8. A second override keeps the first row.
9. `cartCheckout` does not tax an unknown country at 19.
10. `calculateTax` does not treat an omitted country as Germany when the caller is a publication gate.

## Migration risk

Products already stored with 19 cannot be sorted into "the supplier said 19" and "the validator invented 19". A later change must not rewrite every 19 to unknown. It should mark a rate as known only when a source is already stored, and leave the others unknown on the next edit. Books and other reduced-rate goods are the records most likely to be wrong if they passed through the current default. Cart rates and the tax-provider table can also disagree with the product rate. Those tables are a checkout concern and do not justify filling a missing product rate.
