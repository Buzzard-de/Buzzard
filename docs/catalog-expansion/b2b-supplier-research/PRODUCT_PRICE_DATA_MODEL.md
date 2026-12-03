# Product price data model

Research date: 3 December 2026 (Europe/Berlin). Design only. The existing `price`, `price_eur`, `purchase_price`, `supplier_cost_eur`, `cost_price`, and `selling_price` columns stay as they are and are not reinterpreted.

## Where each value lives

| Value | Home | Authoritative when |
| --- | --- | --- |
| A. Supplier purchase amount | New `supplier_offers.purchase_amount` | The supplier record contains a purchase field. Null when it does not. |
| B. Purchase currency | `supplier_offers.purchase_currency` | The same record names a currency. Null when it does not. |
| C. Net or gross basis | `supplier_offers.price_basis` | `NET`, `GROSS`, or `UNKNOWN`. Never guessed. |
| D. Recommended retail | `supplier_offers.recommended_amount` and `recommended_currency` | The supplier names a selling price, such as a Libri selling price. Null otherwise. |
| E. Buzzard retail | Existing `pim_core_products.price` for the current shelf amount. New writes that do not know a shelf price must not change it. | A person or an explicit pricing rule. Not a supplier purchase amount. |
| F. Retail currency | Existing `pim_core_products.currency` | Unchanged until a market row exists. |
| G. VAT rate | `market_prices.vat_rate` as a percent, null when unknown or exempt | A known market rate or an explicit supplier statement. |
| H. VAT status | `market_prices.vat_status`: `KNOWN`, `UNKNOWN`, or `EXEMPT` | `EXEMPT` only when the source says exempt. Zero is `KNOWN` with rate 0, not exempt. |
| I. Market | `market_prices.country_code` | Required. Empty is invalid. |
| J. Timestamp and source | `supplier_offers.recorded_at`, `supplier_offers.source`, `market_prices.calculated_at`, `market_prices.vat_source` | The import or the override that wrote the row. |

Product Core keeps identity: id, SKU, EAN, GTIN, MPN, title, brand, the current shelf `price`, and `currency`. It does not store one purchase price for every supplier.

A supplier offer is one supplier plus one supplier SKU, pointing at one product id. Two suppliers of the same EAN are two offer rows.

A market price is one product plus one country. DE and AT can differ. The shelf `price` is not overwritten by a market row in this design.

## Missing and conflicting data

- Missing purchase, currency, recommended price, or VAT stays null and `UNKNOWN`. It is not 0 and not 19.
- `price_basis` stays `UNKNOWN` until the file says net or gross.
- A purchase currency that differs from `currency` is a mismatch flag. No conversion is applied.
- The existing `tax_rates.rate` values are fractions (`DE` is 0.19). `cartCheckout` percents are a different unit. A future reader must convert with an explicit `fraction_to_percent` step. The migration does not copy either number into the new VAT column.
- A stored `supplier_cost_eur` of 0 and a null `purchase_price` are not backfilled.

## History

Existing product ids, SKUs, EANs, and price columns remain. Old application code that reads `price` keeps working. New tables start empty. A human override is a new row with identity, old value, new value, date, and reason. It does not rewrite the historical price column.
