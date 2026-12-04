# VAT end-to-end flow

Research date: 3 December 2026 (Europe/Berlin). Target behavior is not implemented. Call sites below are the ones a later patch must change together.

## Today

| Step | What happens |
| --- | --- |
| Supplier import | `supplierImportPipeline.js` does not read VAT. |
| Staging | `productStagingService.js` does not store a VAT status. |
| Product Core | No VAT column. Insert does not write one. |
| Pricing | `calculateSalePrice` marks up a purchase amount. It does not apply VAT. |
| Market | `tax_rates` holds fractions for 20 countries. `cartCheckout` and `taxProvider` hold percents for eight countries. Austria is in the percent table and was not in the stored `tax_rates` rows. |
| PIM publication | `productValidation.js` ignores VAT, so `canPublishProduct` can pass. |
| Cart | `cc_carts.country` defaults to `DE`. |
| Checkout | `customerCheckout.getTaxRate` uses `country || "DE"` and then `rate ?? 0.19`. `cartCheckout.vatRate` uses `country || "DE"` and then `\|\| 19`. |
| Orders | `ordersPlugin.js` divides by `product.vat_rate` with no unknown state. |

## Target

Missing VAT stays `UNKNOWN`. Explicit 0 stays `KNOWN` 0. Exempt stays `EXEMPT` only when the source says so. An empty country is invalid. An unknown country stays that country and blocks. It does not become Germany. Publication and checkout block while the destination status is not `KNOWN` and not `EXEMPT`. The rate for a known country comes from `tax_rates` after an explicit fraction-to-percent conversion, not from the hardcoded 19. A human override stores identity, old value, new value, date, and reason. Existing price and tax rows stay as they are until a person verifies one row.

## Later call sites

`productValidator.js`, `importPipeline.js` line that uses `|| 19`, `cartCheckout.js`, `taxProvider.js`, `customerCheckout.js`, `ordersPlugin.js`, `productValidation.js`, `productCatalogPublish.js`, `storefrontVisibility.js`, `productCore.createProduct`, and the cart insert that relies on the `DE` default. They change in one patch with the tests in `VAT_SAFETY_TEST_PLAN.md`. They were not changed in this batch.
