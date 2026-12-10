# VAT safety test plan

Research date: 3 December 2026 (Europe/Berlin). These cases are the tests a later implementation batch must run. They were not added against production behavior in batch 16. The only VAT assertion in the research suite is that `productValidator.js` still contains the current default line.

## Missing, zero, and invalid

| Case | Input | Required result |
| --- | --- | --- |
| Omitted rate | `validateProduct` without `vat_rate` | Status `unknown`, stored rate null. Not 19. |
| Null rate | `vat_rate: null` | Same as omitted. |
| Blank rate | `vat_rate: ""` | Status `unknown`. Not 19 and not 0. |
| Zero rate | `vat_rate: 0` | Status `known`, rate 0, through both `validateProduct` and `importPipeline`. |
| Import overwrite | Existing product rate 0, import payload omits VAT | Stored rate stays 0. |
| Invalid | `vat_rate: -1`, `101`, or `"DE"` | Rejected. The previous stored rate is unchanged. |
| Reduced rate | `vat_rate: 7` with country `DE` | Status `known`, rate 7. Not rewritten to 19. |

## Country

| Case | Input | Required result |
| --- | --- | --- |
| Known Germany | Destination `DE`, product rate known 19 | Publication allowed on the VAT check. |
| Known Austria | Destination `AT`, product rate known 20 | Publication allowed on the VAT check. |
| Country mismatch | Product rate known for `DE`, destination `AT` | Publication blocked. |
| Unknown country | Destination `SE`, no configured rate | Publication blocked. Checkout does not tax at 19. |
| Omitted checkout country | `calculateTax` and `cartCheckout` with no country | Blocked as unknown. Not silently `DE`. |

## Price separation

| Case | Input | Required result |
| --- | --- | --- |
| Purchase only | `supplier_price` set, `price` absent | Shelf price stays empty. Purchase price is unchanged. |
| Retail only | `price` set, `supplier_price` absent | Purchase price stays empty. Retail is not copied into purchase. |
| Libri pair | Selling price and purchase price both present | Purchase goes to `supplier_price`. Selling price goes to a recommended-price field. Neither becomes the shelf price by itself. |
| PIM row | A supplier record is persisted | The row has both prices. One column is not used for both. |

## Override

| Case | Input | Required result |
| --- | --- | --- |
| Complete override | Actor, old value, new value, date, reason | Appended. Old row remains. |
| Missing actor, old value, new value, date, or reason | Any one absent | Rejected. |
| Empty reason | Reason `""` | Rejected. |
| Unknown old value | Old value is the explicit unknown marker | Accepted when the other fields are present. |

## What batch 16 ran instead

`server/__tests__/b2bSupplierResearchBoundary.test.mjs` reads the source and expects the existing default line and the existing `base.vat_rate || 19` line. That proves the behavior was not changed. It does not prove the future behavior above.
