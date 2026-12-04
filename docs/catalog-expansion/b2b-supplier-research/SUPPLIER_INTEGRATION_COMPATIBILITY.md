# Supplier integration compatibility

Research date: 3 December 2026 (Europe/Berlin). This compares published supplier facts with the engines that already exist. No supplier adapter was written. `server/lib/productValidator.js` was not changed. Sales stay closed.

## Engine fit

| Engine | Path | What it can accept | What is still missing |
| --- | --- | --- | --- |
| Product Core | `server/lib/pim/productCore.js` | A source id, title, brand, and optional EAN or GTIN. | No research candidate is loaded. EAN is documented for Libri and for MASCOT article numbers, not as a generated code. |
| Product normalizer | `server/lib/pim/supplierProductNormalizer.js` | Purchase price, recommended price, images, stock number, and attributes copied from a payload. | The normalizer does not read ONIX, DATANORM, CSV, or TXT. A future adapter would have to emit the existing payload. A second normalizer is not needed. |
| Pricing engine | `server/lib/pricing.js` | Shelf price from a numeric purchase price. | Libri's selling price and any catalog price must stay a recommended price. ZWILLING, TRIXIE, JAKO, Adam Hall, and the new candidates have no documented purchase-price field in a file. |
| Inventory engine | Existing stock helpers, including `applySafetyStock` | A numeric quantity. | Libri ONIX stock is a class or a range. JAKO states that most catalog articles are held at Hollenbach. That sentence is not a stock file. A missing row must not become zero. |
| Order engine | `server/lib/commerce/orderService.js` | An idempotency key on Buzzard checkout. `submitSupplierOrder` returns blocked. | Libri XML and the GARDENA portal are documented channels. Neither is connected. No external idempotency key is sent. |
| Supplier registry | `server/lib/supplier/supplierRegistry.js` | Dry-run shells only. `canGoLive` is false. | Research ids `sup-001` through `sup-074` are not registered. |
| Safety gate | `server/lib/supplier/supplierSafetyGate.js` | Blocks live import and supplier orders while the sales lock is closed. | The gate does not read the Libri decision file. A pending decision and a closed sales lock both stand. |
| Logistics engine | `server/lib/logisticsFulfillment.js` | A stored shipment and a tracking lookup. | Libri ASR is the only documented shipment receipt. Landgard's 2017 dropshipping text does not name a tracking file. |

## Required adapters, not built

An adapter is justified only after a person approves the document and a sample is inspected. The shapes already implied by public pages are:

- Libri: ONIX for the catalog, CSV or TXT for the hourly inventory, XML or the web service for availability and orders, and XML or EANCOM for the ASR. The approval is pending, so this adapter was not started.
- BEHNCKE: DATANORM and a trade price list. The questions file is unapproved. End-customer delivery is not available.
- SPECK: Open Datacheck, format names still unpublished.
- Kaemingk: a GS1- and EDI-compatible article download, without a named stock field.
- GARDENA, Sterntaler, ARTDECO, and MOBOTIX: portals or partner programmes, with no published file schema.
- Everyone else: no documented export. A portal is not an adapter requirement.

## VAT

`validateProduct` in `server/lib/productValidator.js` sets `vat_rate` to 19 when the caller omits `vat_rate`. A supplied rate is checked as a number from 0 to 100. This batch does not change that line.

That default is unsafe for a supplier file whose rate is unknown. German books are often charged at a reduced rate. Food, some medical goods, and some agricultural goods also differ. Libri's pages name prices and do not name the VAT treatment. LIQUI MOLY, Continental, and Heckert prices were not opened.

A safe later change, in its own approved patch, is:

1. If `vat_rate` is absent, leave it unset and add a warning such as `vat_rate_unknown`.
2. Refuse catalog publication while the rate is unset.
3. Accept a rate only from the supplier file or from a person, and store the source of the rate.
4. Keep 19 as a displayed example, not as a stored product rate.

Until that patch exists, callers must pass an explicit rate, and unknown supplier prices must stay out of the live catalog.

## Deepened candidates

| Company | New public fact in this pass | Still unknown |
| --- | --- | --- |
| ZWILLING | No file format, EAN, stock feed, or order file on the cited pages. | Purchase price file, shipment notice, dropshipping. |
| TRIXIE | No file format on the cited pages. | EAN, prices, stock, order file, shipment notice. |
| JAKO | The dealer page states the full teamwear range. Teamshop89 describes a dealer merchandise system as EDI-capable. That is the dealer's system, not a JAKO catalog feed. More than 95 percent of catalog articles are said to be at Hollenbach. | EAN, a price file, and JAKO's own factory. |
| Landgard | The 3 September 2017 page states live shop prices and availability, an image database, article text, and dropshipping to the end customer. | File format, EAN, and a current confirmation of that 2017 service. |
| BEHNCKE | No new format beyond DATANORM and the trade price list. | EAN, stock columns, and the file itself. Dropshipping remains not available. The questions stay unapproved. |
| Libri | The English trader page describes the hourly inventory feed as CSV, with EAN, price, stock, weight, and currency. Earlier pages described the same feed as TXT. | The Excel field guide was not downloaded. VAT treatment. The decision stays pending. |
| Adam Hall | No new German file format. | EAN, export, shipment notice, and dropshipping. |
| SPECK | Open Datacheck still says common formats and does not name XML, CSV, TXT, EDI, or DATANORM. | EAN, prices, stock, and direct-to-customer delivery. |
