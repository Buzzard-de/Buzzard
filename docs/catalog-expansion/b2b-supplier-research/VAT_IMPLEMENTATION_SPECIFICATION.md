# VAT implementation specification

Status: specification only. Research date: 3 December 2026 (Europe/Berlin).

This document does not change `server/lib/productValidator.js`, the pricing engine, the product normalizer, or any publication path. The current validator still substitutes 19 when `vat_rate` is omitted:

```148:151:server/lib/productValidator.js
  const vatRate = input.vat_rate != null ? Number(input.vat_rate) : 19;
  if (Number.isNaN(vatRate) || vatRate < 0 || vatRate > 100) {
    errors.push("invalid_vat_rate");
  }
```

That line stays as it is until a later batch is explicitly allowed to change production behavior.

## Required behavior

1. An omitted, null, or blank VAT rate stays unknown. The validator must not write 19, 0, or any other rate into the stored product.
2. The stored rate carries the country it applies to, the source of the rate, and the time it was recorded. A German rate does not fill an Austrian or Danish rate.
3. Publication is blocked while the VAT rate for the destination country is unknown. The block is an explicit state, `vat_rate_unknown`, not a silent default.
4. A supplier purchase price and a Buzzard retail price stay in different fields. A recommended selling price, including a Libri selling price, is not the purchase price and is not the shelf price.
5. A person may set a rate only through an override record. The record stores the person's identity, the old value, the new value, the date, and the reason. The old value may be unknown. The new value may not be empty.

## Fields

| Field | Meaning |
| --- | --- |
| `vat.country` | ISO country of the rate. Required before publication. |
| `vat.rate` | Numeric rate, or `null` when unknown. Never a substituted 19. |
| `vat.status` | `known` or `unknown`. |
| `vat.source` | Supplier file, tax authority citation, or `human_override`. |
| `vat.recorded_at` | Time the current value was stored. |
| `supplier_price` | Amount and currency paid to the supplier. |
| `price` | Buzzard retail amount and currency. Independent of `supplier_price`. |

The product normalizer already separates `pickPrice` from `pickRetailPrice`. A later change must not map a bare `price` from a supplier file onto the shelf price. Libri's selling price stays a recommended price until a person prices the item.

## Override record

| Field | Required |
| --- | --- |
| `actor_id` | Yes. The person who set the rate. |
| `old_value` | Yes. The previous rate, or an explicit unknown marker. |
| `new_value` | Yes. Country and numeric rate. |
| `changed_at` | Yes. Date and time of the change. |
| `reason` | Yes. Free text. An empty reason is rejected. |

The override is appended. It does not erase the previous row. It does not by itself open the sales lock or approve a supplier.

## Publication gate

Publication for a country proceeds only when `vat.status` is `known` for that country, `vat.rate` is a number from 0 through 100, and `vat.source` is set. Missing country, missing rate, or a source of unknown keeps the product unpublished. The existing stock line that turns a missing stock value into 0 is a separate defect and is out of scope for this specification.

## Where the change belongs

The rate decision belongs in `validateProduct`. The purchase and retail split already exists in `server/lib/pim/supplierProductNormalizer.js`. Human approval of a commerce go-live already exists in `server/lib/commerce/goLiveApproval.js`. A VAT override is a product-field audit, not a new supplier module and not a second approval center.

No adapter, registry, or category id changes as part of this specification.
