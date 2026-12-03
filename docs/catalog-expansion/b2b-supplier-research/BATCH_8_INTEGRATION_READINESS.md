# Batch 8 integration readiness

Research date: 3 December 2026 (Europe/Berlin). This is a design against official supplier pages and the code on this branch. No account was opened, no commercial file was downloaded, and no feed was connected. Sales stay closed.

Labels used here:

| Label | Meaning |
| --- | --- |
| DOCUMENTED | An official supplier page describes it. |
| CODE_EXISTS | A Buzzard module is in the tree and is not wired to this supplier. |
| IMPLEMENTED | A supplier-specific path is built. None in this batch. |
| TESTED | A test exercises that path. Only the mock dry-run is tested. |
| EXTERNALLY_VERIFIED | A retrieved file or a live response was checked. None. |
| PRODUCTION_READY | Safe to run against the supplier. None. |
| UNKNOWN | The page or the code does not answer. |

`CONFIRMED` from batch 7 stays unused.

## 1. Libri — priority 1

Supplier evidence remains DOCUMENTED, not EXTERNALLY_VERIFIED. The ONIX Excel guide and the hourly file were not retrieved.

Buzzard readiness for a Libri adapter: CODE_EXISTS for the generic dry-run shell. Not IMPLEMENTED, not TESTED for Libri, not PRODUCTION_READY.

### Documented Libri surfaces

| Surface | Label | What the page says |
| --- | --- | --- |
| ONIX 3.1 catalogue | DOCUMENTED | Initial load plus daily updates on FTPS or SFTP. UTF-8. |
| Hourly TXT inventory | DOCUMENTED | EAN, selling price, purchase price, stock, weight. |
| XML order | DOCUMENTED | Libri XML batch by FTP. |
| Availability check | DOCUMENTED | Web service during checkout. |
| ASR receipt | DOCUMENTED | XML and EANCOM after handover to the carrier, plus email. |
| Direktversand | DOCUMENTED | Ship to the retailer's end customer. Germany: Großbrief, Warenpost, parcel. Abroad: parcel. |
| Account | DOCUMENTED | Retailer, credit line, and security. |

### Proposed Buzzard mapping

One Libri article becomes one staging record, then one Product Core row only after the pricing engine sets the Buzzard price. The durable supplier key is the ONIX record reference. EAN is a match key, not the primary key, because Libri says EAN is not always unique.

| Libri field | Buzzard field | Rule |
| --- | --- | --- |
| ONIX record reference | `sourceProductId` | Required. Primary match. |
| EAN, when present | `ean` and `gtin` | Match only. Do not invent a code. |
| Libri number, order number | attributes | Secondary. Not unique. |
| Title, contributor | `title`, attributes.author | From ONIX. |
| ONIX price | not the sale price | Treat as a catalog price until the hourly file says which price is purchase. |
| Hourly purchase price | purchase price input | Input to `calculateSalePrice`. Never stored as the public price. |
| Hourly selling price | recommended price | Not the Buzzard price. |
| Weight | attributes.weight | |
| ONIX availability | `availability` | A class or a range. Not a unit count. |
| Hourly stock | supplier stock snapshot | Unit versus class is UNKNOWN until the file is approved and read. |
| Image link | media, via a backend proxy | The access key must not reach the storefront. |
| Notification type 05 | lifecycle withdraw | Do not delete history. |
| Product classification | filter | Drop vouchers, bundle components, and other classes Libri marks as not for the shop catalog. |
| Delivery-time class | attributes.leadTimeClass | Map to days only from the Excel guide, which was not retrieved. |

Product Core already has `sku`, `supplierSku`, `ean`, `gtin`, `mpn`, `title`, `description`, `attributes`, `price`, `currency`, and `stock` in `server/lib/pim/productCore.js`. The normalizer in `server/lib/pim/supplierProductNormalizer.js` accepts EAN, GTIN, purchase price, and recommended price. It does not read ONIX. It must not generate an identifier.

### Stock synchronization

1. Daily ONIX updates the identity, text, images, and availability class.
2. The hourly file updates the stock snapshot and both prices.
3. ONIX availability is never written into numeric `stock`.
4. A missing hourly row does not zero the stock. It marks the snapshot stale.
5. Publishable stock uses `applySafetyStock` only after the hourly value is known to be a unit count. Until then the storefront availability stays the class, and numeric stock stays unset.
6. Freshness targets, once a person approves the feed: catalog age under 36 hours, stock snapshot age under 2 hours. Older than that, the offer is not sellable. Sales are locked anyway.

### Price synchronization

1. Purchase price comes from the hourly file only.
2. `server/lib/pricing.js` computes the Buzzard sale price from that purchase price and the margin floor. Libri's selling price is not copied through.
3. A change of 25 percent or more is already marked critical in `server/lib/sync/priceSync.js`. That pipeline runs on the mock adapter and the older `products` table. Reuse the threshold. Do not point Libri at that table.
4. VAT rate and whether the file prices are net are UNKNOWN. German books are often reduced-rate. Do not assume 19 percent. Leave `vat_rate` unset until a person confirms it.
5. The sales lock and the pricing engine both stay in front of any public price. A supplier file cannot set the shelf price by itself.

### Order submission

1. A Buzzard order id is the Libri order reference. The same reference is never sent twice.
2. Call the availability web service. If the reply is not affirmative, do not submit.
3. Build Libri XML. For Direktversand, include the end-customer address and `shipType` only when the retailer chose it.
4. Upload by FTP. Do not treat the upload alone as acceptance.
5. Wait for the ASR. No ASR means the order is submitted, not shipped.
6. `submitOrder` on the base adapter throws while sales are off. `commerce/orderService.submitSupplierOrder` returns `supplier_order_blocked`. Both stay. No new order sender.

### Shipment and tracking

ASR fields map to a shipment record: recipient, article number, quantity, ship type, parcel identity, delivery-note date, and the Buzzard order reference. Parcel identity is the tracking key for Deutsche Post or DHL. Großbrief may have no tracking number. `server/lib/logisticsFulfillment.js` can store a tracking number on a Buzzard shipment. It does not parse ASR. That ingest is missing. Do not add a second shipment store.

### Errors, retries, duplicates

Reuse `server/lib/supplier/supplierErrors.js`. Unavailable, rate limit, and timeout are retryable, up to 3 attempts. Mapping, validation, authentication, and a blocked live import are not retryable.

| Case | Action |
| --- | --- |
| Incomplete FTP file | Do not apply. Retry the download. |
| Duplicate order reference | Return the first result. Do not send again. `buildIdempotencyKey` exists and is not wired to Libri. |
| ONIX delete | Withdraw the offer. Keep the product row. |
| Stock class only | Do not promise a unit count. |
| ASR quantity 0 | Line not shipped. Surface the Libri status code. Do not reorder automatically. |
| Sales lock or supplier-order lock | Stop before any network call. |

An AI path must not purchase. The adapter has no purchase right. A person approves the account, the file, and any later order flag.

### Unresolved

- Excel field guide not retrieved. Tag-level ONIX names beyond record reference, EAN, availability, and notification type 05 are UNKNOWN.
- Hourly stock unit is UNKNOWN.
- Net or gross, and the VAT rate, are UNKNOWN.
- A general minimum order was not published.
- Who may open an account outside Germany was not stated.
- Credentials, FTP directories, and the web-service contract stay with a person.

## 2. BEHNCKE — priority 2

| Question | Label | Finding |
| --- | --- | --- |
| DATANORM | DOCUMENTED | Named in the registered download centre. Version and columns UNKNOWN. |
| Article numbers | DOCUMENTED | In the trade price list. |
| EAN or GTIN | UNKNOWN | Not named. |
| Descriptions and attributes | UNKNOWN | The file was not read. |
| Reseller prices | DOCUMENTED | Price list for the trade. Not downloaded. |
| Stock fields | UNKNOWN | Not described. |
| Update frequency | UNKNOWN | Not stated. |
| Access | DOCUMENTED | Business registration before the shop and the downloads. |
| Order channel | DOCUMENTED | Business shop. A file format was not named. |
| End-customer shipping | NOT_AVAILABLE | The shop says it does not ship to end customers. |

Proposed adapter, not built: a `DatanormSupplierAdapter` beside the existing dry-run adapters, same `BaseSupplierAdapter`, `ordersEnabled` false, network blocked. It would map article number to `supplierSku`, price to purchase price, and text columns to title and attributes only after a person approves a sample file. Missing stock stays unknown, not zero. No end-customer address is sent. There is no DATANORM parser in the tree. CSV and XML dry-run adapters are not a DATANORM reader.

Buzzard status: DOCUMENTED on the supplier side. CODE_EXISTS for the dry-run shell. Not IMPLEMENTED. Not EXTERNALLY_VERIFIED. Not PRODUCTION_READY.

## 3. Other supplier rank

Evidence only. No new files were taken.

| Rank | Company | Supplier evidence | Buzzard fit | Blocker |
| --- | --- | --- | --- | --- |
| 3 | Adam Hall GmbH | DOCUMENTED shop stock and personal prices. No German file or API. | CODE_EXISTS shop is not an adapter. | No export format. |
| 4 | Kaemingk B.V. | DOCUMENTED GS1 and EDI article download from an order. | CODE_EXISTS. No EDI parser. | Not a stock or price feed. Minimum amount unpublished. |
| 5 | SPECK | DOCUMENTED Open Datacheck, format names absent. | CODE_EXISTS. | No self-service file. |
| 6 | BRESSER | DOCUMENTED entrepreneur shop and email acceptance. | CODE_EXISTS. | No feed. |
| 7 | FALLER | DOCUMENTED entrepreneur terms, March 2017. | CODE_EXISTS. | No feed. |
| 8 | VAUDE | DOCUMENTED DACH portal stock and branch orders. | CODE_EXISTS. | No price file. Not open to every business. |

None is IMPLEMENTED, TESTED against the supplier, EXTERNALLY_VERIFIED, or PRODUCTION_READY.

## 4. Buzzard internal readiness

Primary path, in this order:

1. `server/lib/supplier/` adapters, registry, safety gate, and error model.
2. `server/lib/pim/supplierProductNormalizer.js` then `server/lib/pim/productCore.js`.
3. `server/lib/pricing.js` for the shelf price.
4. `server/lib/commerce/orderService.js` for an order, which stays blocked.
5. `server/lib/logisticsFulfillment.js` for a shipment record after an ASR exists.
6. `server/lib/salesMode.js` and `server/lib/supplier/supplierSafetyGate.js` in front of every send.

| Capability | Status | Where | Gap |
| --- | --- | --- | --- |
| Product identity, EAN, GTIN | CODE_EXISTS | `productCore.js`, `productIdentifiers.js` | No ONIX reader. |
| Normalized supplier product | CODE_EXISTS | `supplierProductNormalizer.js`, `normalizedModels.js` | Does not know Libri or DATANORM. |
| Purchase-to-sale price | CODE_EXISTS | `pricing.js` | No VAT treatment. |
| Price-change audit | CODE_EXISTS and TESTED on mock | `sync/priceSync.js` | Uses the mock adapter and is not the PIM path. |
| Warehouse reservation | CODE_EXISTS | `wmsInventory.js` | Reserves a warehouse SKU. It does not reserve a Libri line. |
| Supplier stock snapshot | UNKNOWN | — | No hourly snapshot table. |
| Order submit | CODE_EXISTS | `orderService.js`, `baseAdapter.js` | Hard-blocked. Correct. |
| Idempotency helper | CODE_EXISTS | `supplierErrors.js`, `jobQueue.js` | Not bound to a supplier order reference. |
| Retry classification | CODE_EXISTS | `supplierIntegrationConstants.js` | Not bound to FTP. |
| XML and CSV adapters | CODE_EXISTS | dry-run adapters | Network blocked. No ONIX, TXT, or DATANORM parser. |
| Shipment record | CODE_EXISTS | `logisticsFulfillment.js` | No ASR ingest. |
| Sales lock | CODE_EXISTS | `salesMode.js`, supplier safety gate | Stays closed. |
| Human approval | CODE_EXISTS as a gate, partial as a center | `goLiveApproval.js`, `HUMAN_APPROVAL.md` | No supplier-feed approval type. |
| Customer address for Direktversand | CODE_EXISTS | `customerCheckout.js` | No Libri address mapping. |
| Mock adapter behavior | TESTED | `server/__tests__/supplierSync.test.mjs` | Does not cover Libri or BEHNCKE. |
| External supplier proof | UNKNOWN | — | No file, no credential, no live call. |
| Production connection | Not PRODUCTION_READY | — | — |

### Duplicates — do not add another

| Concern | Use | Leave unused for this work |
| --- | --- | --- |
| Supplier adapter | `server/lib/supplier/` | `server/lib/adapters/supplierAdapter.js` and the P1 plugin list. |
| Product record | `pim/productCore.js` | `sync/productSync.js` against the older `products` table. |
| Commercial order | `commerce/orderService.js` | `orderManagement.js` and `orderManagementV32.js`. |
| Shipment | `logisticsFulfillment.js` | `logisticsV34.js` as a second store. |

## 5. Reusable supplier architecture

Not built in this batch. When a person later approves one supplier, add a supplier-specific adapter under `server/lib/supplier/` that extends the dry-run base. Shared behavior stays in the existing modules.

- Adapter per supplier. Libri would speak ONIX, TXT, XML, and the availability web service. BEHNCKE would speak DATANORM and the shop. Others stay manual until a file exists.
- One normalized product. EAN and GTIN match. They are not minted.
- Prices enter as purchase prices. VAT is an explicit field. The pricing engine sets the shelf price. The sales lock stays in front.
- Stock is a snapshot with a timestamp and a unit type: count, class, or unknown.
- A Buzzard order reference is the idempotency key. Reservation in the warehouse is separate and must not be described as supplier stock.
- Shipment tracking is written through the existing logistics shipment, from the supplier receipt.
- Errors use the existing supplier error codes. Audit uses `coreAudit`.
- Human approval is required before credentials, before the first file, and before any order flag. An AI worker cannot pass that gate and cannot purchase.

## 6. Next action

A person decides whether Libri may be approached for the ONIX field guide and one sample hour of the inventory file. Until that approval, no file is retrieved and no adapter is coded. BEHNCKE waits on the same kind of approval for one DATANORM sample and the price-list column list. The sales lock is not changed.
