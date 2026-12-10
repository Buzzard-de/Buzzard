# VAT unknown-rate safety proposal

Research date: 3 December 2026 (Europe/Berlin). This is a proposal. `server/lib/productValidator.js` was not changed. No product was published.

## Current behavior

`validateProduct` sets the rate here:

```js
const vatRate = input.vat_rate != null ? Number(input.vat_rate) : 19;
```

If the caller omits `vat_rate`, the stored rate becomes 19. A supplied value is rejected when it is not a number from 0 to 100. Purchase price and selling price are already separate fields, `supplier_price` and `price`. The validator does not record who chose the rate or which country it belongs to.

A missing supplier rate would therefore be stored as the German standard rate. Books, some food, and some agricultural goods use other German rates. A future non-German catalog cannot use one stored default. Libri's public pages name prices and do not name the VAT treatment.

## Proposed behavior

1. If `vat_rate` is absent, leave it unset. Add a warning `vat_rate_unknown`. Do not store 19.
2. Block publication while the rate is unset. A draft record may exist. A public product may not.
3. Resolve the rate from the supplier file or from a person before publication. Store the country, the rate, the source, and the time. A German book rate and a German standard rate are both explicit. An unknown country stays unresolved.
4. Keep `supplier_price` as the purchase price and `price` as the customer selling price. Copying a Libri selling price into `price` stays forbidden. VAT is calculated from the selling price only after the rate is explicit.
5. A human override stores the person, the previous rate, the new rate, the country, and the reason. A later import does not silently replace that override.

The numeric check from 0 to 100 stays. A missing rate is a different case from an invalid rate.

## What this batch does not do

The line above stays as it is. No supplier price was imported. Callers that omit `vat_rate` still receive 19 until a later, separate patch changes the validator.
