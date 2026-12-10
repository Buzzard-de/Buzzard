# VAT and price production dependency map

Research date: 3 December 2026 (Europe/Berlin). No production VAT or checkout file was edited.

## What the sandbox preserves

| Value | Where the sandbox keeps it | What it does not do |
| --- | --- | --- |
| Supplier purchase amount and currency | `supplier_offers` | Does not copy a bare `price` and does not convert currency |
| Customer shelf price | `pim_core_products.price` | Offer writes do not update it |
| Price basis | `supplier_offers.price_basis` | Missing basis stays `UNKNOWN` |
| Market VAT status and rate | `market_prices` | Unknown and exempt store a null rate. Known 0 stores 0 |
| Override history | `vat_overrides` | The insert does not itself change the market row or the shelf price |

Supplier-stated VAT on the import record is not stored on the offer. That is a gap in the memory schema.

## Later production change set

These have to move in one change. Doing one of them alone changes prices or tax.

| Area | Current behavior | Required together |
| --- | --- | --- |
| Product Core `createProduct` | Writes `price` only. Ignores `purchase_price`. No VAT column. | Offer and market tables on the real database, and an insert that still does not copy purchase into `price`. |
| PIM publication | `productValidation.js` does not read VAT. | Block publication while destination VAT is not `KNOWN` and not `EXEMPT`. |
| Catalog import `server/lib/importPipeline.js` | `vat_rate: base.vat_rate \|\| 19`. Price fallback includes bare `price`. | Stop the 19 default and stop the price collapse. This file is not the supplier path. |
| `productValidator.js` | Omitted VAT becomes 19. | Same rule as the catalog import. |
| Checkout `cartCheckout.js` | `country \|\| "DE"` and then `\|\| 19`. | Empty country invalid. Unknown country stays that country. |
| `taxProvider.js` | Default argument `DE`. Unknown explicit country already blocks. | Remove the empty-country default. |
| `customerCheckout.js` | Reads `tax_rates` fractions and returns 0.19 when the row is missing. Empty country becomes DE. | Use the row only when status is known. Do not invent 0.19. |
| Market configuration `tax_rates` | Fractions for 20 countries. Austria was not in the stored rows. | This table is the rate source after an explicit fraction-to-percent conversion. The eight-country percent tables are not the source. |
| `price_overrides` | Price by product and locale. No actor, old value, or reason. | Do not reuse it as the VAT audit. `vat_overrides` is the audit shape. |
| `ordersPlugin.js` | Uses `product.vat_rate` with no unknown state. | Block when status is unknown. |
| `cc_carts.country` | Default `DE`. | Stop relying on that default before tax runs. |
| PIM `runPipeline` | Inserts stage rows on the shared database even for dry-run, and can call `createProduct`. | Give it a database argument, or keep it unwired, before any supplier call. |

Historical shelf prices and the 26 legacy `supplier_cost_eur` zeros stay as stored until a person verifies one row.
