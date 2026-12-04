# Supplier integration foundation status

Research date: 3 December 2026 (Europe/Berlin). This is a reading of the code that already exists. No supplier adapter was added. No production behavior was changed. Sales stay closed.

## Primary path

Use these modules. Do not add a second normalizer, a second price function, or a second order gate.

| Concern | Primary module | What it does today |
| --- | --- | --- |
| Adapter registration | `server/lib/supplier/adapterRegistry.js` and `server/lib/supplier/supplierRegistry.js` | The code registry holds dry-run shells: `mock`, `api-supplier-dry`, `xml-supplier-dry`, `csv-supplier-dry`, and `REAL-WHOLESALER-001`. `listSuppliers()` forces `canGoLive` false and `ordersEnabled` false. Research ids `sup-001` through `sup-061` are not registered. |
| Product normalization | `server/lib/pim/supplierProductNormalizer.js` | Builds the PIM staging record. It calls `normalizeSupplierProduct` in `server/lib/supplier/realSupplierConnector.js` and then maps purchase price, recommended price, images, and identifiers. |
| EAN and GTIN | `server/lib/pim/supplierProductNormalizer.js` and `server/lib/pim/productCore.js` | Identifiers are copied from the payload. The normalizer comment states that GTIN, EAN, and MPN are never generated. |
| Price calculation | `server/lib/pricing.js` `calculateSalePrice` | Computes a shelf price from the supplier purchase price, a markup, and a minimum margin. A supplier selling price is not this function's input. |
| VAT | `server/lib/productValidator.js` | Validates a supplied `vat_rate`. If the caller omits it, the validator uses 19. That default is a risk for books and other reduced-rate goods. This batch does not change it, because changing it would alter production validation. A Libri VAT field is still unknown. |
| Stock | `server/lib/pricing.js` `applySafetyStock` and the inventory modules already used by the PIM | A numeric stock input can be reduced by a safety quantity. A missing supplier row must not be treated as zero. No supplier feed writes stock. |
| Order idempotency | `server/lib/commerce/idempotency.js` | Checkout and payment intents can store an idempotency key. `submitSupplierOrder` in `server/lib/commerce/orderService.js` returns `supplier_order_blocked` and does not call a supplier, so there is no external order to replay. |
| Retry and errors | `server/lib/supplier/supplierErrors.js` | Error codes carry a retryable hint. Nothing in this batch sends a retried request. |
| Shipment updates | `server/lib/logisticsFulfillment.js` `createShipment`, `getShipmentTracking`, `handleCarrierWebhook` | These store shipment records. They do not read an ASR file and they do not call a carrier for a research candidate. |
| Audit | `server/lib/supplier/supplierAudit.js` | Writes a supplier action through the operations audit log and redacts secrets. |
| Human approval and safety | `server/lib/supplier/supplierSafetyGate.js`, `server/lib/salesMode.js`, `server/lib/commerce/commerceFeatureFlags.js` | Live import stays blocked. Supplier orders require both `BUZZARD_SALES_ENABLED=1` and `BUZZARD_SUPPLIER_ORDERS_ENABLED=1`. The default sales lock is closed. The Libri document decision is a research record, not a flag in this code. |

`server/lib/supplier/baseAdapter.js` sets `ordersEnabled` false and `submitOrder` throws while the sales lock is closed.

## Duplicated modules

`supplierProductNormalizer.js` and `realSupplierConnector.js` both expose a normalize function. The PIM function is the primary path. It calls the connector function and adds the staging fields. A third mapper would split the identifier rules.

`supplierCapabilityMatrix.js` scores code-adapter readiness as pass, condition, blocked, or unknown. `SUPPLIER_DATA_CAPABILITY_MATRIX.md` scores official evidence as `DOCUMENTED`, `UNKNOWN`, `NOT_AVAILABLE`, or `NOT_APPLICABLE`. They answer different questions. The code matrix must not be filled from the research matrix, and a research `DOCUMENTED` cell must not be treated as a live adapter.

Generic CSV, XML, and API adapter classes are format shells. They are not Libri, BEHNCKE, ZWILLING, or TRIXIE adapters.

## What was not built

No supplier-specific adapter. No feed client. No change to the sales lock, the category tree, or the live database. The boundary test `server/__tests__/b2bSupplierResearchBoundary.test.mjs` checks that research ids stay out of the code registry, that coded suppliers cannot go live, and that the Libri decision text is still pending.

## Blockers that remain in the foundation

- VAT is not taken from a supplier file. The validator default of 19 must not be used for a catalog whose rate is unknown.
- Hourly stock that is a class rather than a unit count has nowhere to go except an availability class. The numeric stock path would oversell if it received a class.
- Supplier-order idempotency exists for Buzzard checkout, not for an external submission that the code refuses to make.
- Human approval of a document request is not enforced by a code flag. The safety gate blocks live calls. It does not read `LIBRI_APPROVAL_DECISION.md`.
