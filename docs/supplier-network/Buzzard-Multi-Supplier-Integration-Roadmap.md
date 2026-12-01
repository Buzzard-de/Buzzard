# Buzzard multi-supplier integration roadmap

Researched 30 November 2026 (Europe/Berlin). This document does not connect a supplier, place an order, open sales, or change a schema.

## What already exists

Reuse these. Do not add a second engine with the same job.

| Proposed role | Existing code | Current behaviour |
| --- | --- | --- |
| Supplier registry | `server/lib/supplier/supplierRegistry.js` | Dry adapters plus `REAL-WHOLESALER-001`. `listSuppliers` forces `canGoLive: false` and `ordersEnabled: false`. |
| Provider contract | `server/lib/supplier/baseAdapter.js` | `authenticate`, `fetchProducts`, `fetchPrices`, `fetchStock`, `fetchAvailability`, `fetchCategories`. `ordersEnabled` is false. |
| Normalized product | `server/lib/supplier/normalizedModels.js` | `sku`, `ean`, `gtin`, `name`, `brand`, `categoryId`, `description`, `images`, `price`, `currency`, `stock`, `availability`, `supplierId`, `raw`. |
| Selection | `server/lib/supplier/supplierSelectionEngine.js` | Ranks in-stock offers by reliability, cost, stock and lead time. Refuses the call when pre-buy stock is allowed. Returns `live: false` and `supplierOrdersEnabled: false`. |
| Pricing quote | `server/lib/commerce/pricingIntegration.js` | `quotePrice` adds shipping, marketplace fee, payment fee, VAT, return reserve and operational cost. Calls `calculateSalePrice` with `minimumMarginPercent: 12`. `minimumProfit` defaults to 0 and can be passed in. A failed price check emits `exceptionBus`. |
| Sales lock | `server/lib/salesMode.js` | Checkout stays closed unless `BUZZARD_SALES_ENABLED` is `1` and the sales gate allows it. |
| Human approval | `server/lib/pusat/humanApproval.js` | Human Approval Center. Price sync notes say critical changes require human approval. |
| Exceptions | `server/lib/exceptionBus.js` | Used by the pricing quote. |
| Tax snapshot | `server/lib/commerce/ab27Tax.js` | EU-27 standard VAT only. Filing is not live. Greece is `EL`. |
| Automotive stubs | `server/lib/adapters/interCarsAdapter.js`, `server/lib/externalIntegrations.js` | Inter Cars and TecDoc are sandbox flags. Catalog calls are empty. Live orders are refused. |
| Capability and safety | `supplierCapabilityMatrix.js`, `supplierSafetyGate.js`, `supplierOrderOrchestrator.js`, `supplierHealth.js`, `supplierAudit.js` | Already present. They were not switched to a live supplier. |

Market configuration used for this research is `data/buzzard_europe_countries.json` plus the AB27 tax list. There is no separate `server/lib/markets` directory on this branch.

## Proposed contracts

New suppliers implement `BaseSupplierAdapter`. Business rules for one wholesaler stay in the adapter, not in pricing or checkout.

Fields to add later, as an extension of `emptyProduct`, with a migration note before any production write:

- Buzzard product id
- master category code (`bz.NN`) and slug
- supplier id and supplier product id
- MPN
- manufacturer
- attributes, variants, size, colour, material, weight, dimensions
- compliance documents and country of origin
- stock timestamp, warehouse id, warehouse country
- shipping profile and return policy
- data source and last synchronization time

`emptyProduct` already holds SKU, EAN, GTIN, title, brand, category id, description, images, price, currency, stock and supplier id. Do not replace that object in this phase.

## Routing

When a paid customer order exists, the existing selector already:

1. Blocks the path if pre-buy stock is enabled.
2. Drops offers with no stock.
3. Ranks remaining offers.
4. Returns a primary and one fallback.
5. Sets `liveOrder` false.

It does not yet compare shipping cost, return risk, marketplace fees and net profit in the same function. `quotePrice` already accepts those cost inputs and the 12 percent minimum margin. A later change can pass the selected offer through `quotePrice` before any order adapter is called. That change is not part of this research.

Payment capture, the sales lock and supplier purchase stay as they are. No stock is bought before a customer order. No order was submitted.

## Phases

1. Keep PR #515 open. Keep sales closed. Do not deploy.
2. Continue official discovery until each of the 50 main categories has at least three independent operators, then ten where the market supports it. Record the same evidence fields used here.
3. Read-only sandbox, still without orders: Icecat Open XML and the Farnell product-search API are the first documented read paths. Both still need the access the vendor describes. Do not put keys in the repository.
4. Inter Cars and TecDoc stay at `SUPPLIER_AUTHENTICATION_REQUIRED` until the business holds a customer agreement. The current Inter Cars file is a stub and must not be described as a live connector.
5. After a read-only feed is reviewed by a person, map categories through `supplierMappingService.js` onto master codes. Do not write the production database as part of that design.
6. Only a later, separate approval can move any adapter from sandbox to a supplier test order. `LIVE_CONNECTION_VERIFIED` requires that authorized test. `PRODUCTION_APPROVED` is a further step. Neither status is claimed now.

## First candidates by category

Automotive `bz.01` / `automotive-kfz`:

- Primary research candidates: Inter Cars, TecDoc.
- Backup: LKQ Europe, with weaker evidence.
- Catalogue: TecDoc.
- Dropshipping: none verified.

Computer and IT `bz.13` / `computer-it`:

- Primary research candidates: ALSO, TD SYNNEX EU, Ingram Micro.
- Catalogue content to evaluate after a brand-list download: Icecat. Overlap is not verified yet.

Electronics components inside `bz.12` / `elektronik-unterhaltungselektronik` and `bz.38` / `industrie-gewerbebedarf`:

- Primary: Farnell / element14.
- Marketplace seller channel, not a purchasing feed: Conrad Mirakl.

All other main categories: no verified goods supplier yet. BigBuy and Qogita stay cross-cutting until their category lists are downloaded. GS1 GDSN and ETIM stay standards, not wholesalers.

## Phase 2 addition — 30 November 2026, 19:25 Europe/Berlin

The registry now holds 36 sourced records. Selection still refuses pre-buy stock and does not submit a live order. No adapter was generated for the new names. A future adapter implements `BaseSupplierAdapter` and leaves Würth, Hilti, Hoffmann, Bunzl and the others behind that contract.

`emptyProduct` was inspected again. Present: sku, ean, gtin, name, brand, categoryId, description, images, price, currency, stock, availability, supplierId, raw. Not present as their own fields: manufacturer SKU, attributes, variants, dimensions, weight, documents, warehouse id, shipping cost, VAT, delivery estimate, data-source label, last synchronization time. Do not add those fields until a migration note exists. `raw` can carry them in a sandbox without a schema change.

Scores in the scorecard are split into RESEARCH_SCORE, TECHNICAL_SCORE, COMMERCIAL_SCORE, COMPLIANCE_SCORE and FINAL_SUPPLIER_SCORE. Only technical documentation has numbers, and only where a page was opened. None of those numbers approves a supplier.

## Phase 3 addition — 30 November 2026, 19:40 Europe/Berlin

The registry now holds 57 sourced records. Marketplaces and buying groups are data or access routes, not a single warehouse. Kaemingk's three companies are one operator with three regional doors. Selection still ranks more than one offer and still refuses a pre-buy. No adapter was generated.

`emptyProduct` was inspected again and not changed. Present: sku, ean, gtin, name, brand, categoryId, description, images, price, currency, stock, availability, supplierId, raw. Absent as their own fields: manufacturer SKU, attributes, variants, dimensions, weight, documents, warehouse, shipping cost, VAT, delivery estimate, data source, last synchronization time. A compatible extension is to keep those inside `raw` until a versioned model change is approved.

Company size is not a score penalty. Commercial, compliance and final scores stay null. None of the technical scores approves a supplier or opens the sales lock.

## Phase 4 addition — 30 November 2026, 19:49 Europe/Berlin

The category matrix was checked against the taxonomy. It already held the 50 authoritative codes, including bz.51, bz.52 and bz.53. No second registry was created. No adapter was generated. The next safe implementation, after an approved read-only credential exists, is a dry taxonomy read for BigBuy or Icecat Open. Until then those platforms stay at documentation level.

## Phase 5 addition — 30 November 2026, 19:57 Europe/Berlin

Thirteen operators were added to the research registry only. No adapter was generated. Company size is not an input to selection. The next safe technical step, after an approved read-only credential exists, is still a dry taxonomy read for BigBuy or Icecat Open. Until then a dealer portal or a manual price file is a valid channel for a small producer.

## Phase 6 addition — 30 November 2026, 20:04 Europe/Berlin

Nine operators were added to the research registry only. No adapter was generated. Global sourcing records are not EU presence cells. The next safe technical step, after an approved read-only credential exists, remains a dry taxonomy read for BigBuy or Icecat Open. A dealer portal or a public catalogue PDF is a valid channel for a small producer, and neither is a live connection until an authorised test succeeds.

## Phase 7 addition — 30 November 2026, 20:11 Europe/Berlin

Nine operators were added as research records. LocknLock's 2022 container PDF is the only catalogue file retrieved. No adapter was generated. Model numbers and item codes stay distinct from GTINs, and none of the new records is approved for ordering.

## Phase 8 addition — 30 November 2026, 20:19 Europe/Berlin

Two Victorinox catalogue rows and eight LocknLock Classic rows were parsed into the research registry. They are not shop mappings and they were not loaded into an adapter. The S.K. Polymer brochure is not a trade catalogue.


## Phase 9 addition — 30 November 2026, 20:31 Europe/Berlin

No adapter was generated and no supplier was enabled. Thirty product rows now carry a shop second-level mapping in the research registry. That mapping is not a live catalogue load. The next safe technical step, after an approved read-only credential exists, remains a dry taxonomy read for BigBuy or Icecat Open.

## Phase 10 addition — 30 November 2026, 20:43 Europe/Berlin

Eleven research records were added. No adapter was generated and no supplier was enabled. Kramp's published EDI note is not a live connection. The next safe technical step, after an approved read-only credential exists, remains a dry taxonomy read for BigBuy or Icecat Open.

## Phase 11 addition — 30 November 2026, 20:53 Europe/Berlin

Twelve research records were added. No adapter was generated. Hansgrohe's spare-parts portal was located and not retrieved. No supplier was enabled.

## Phase 12 addition — 30 November 2026, 21:00 Europe/Berlin

Dealer portals at Bepco, Hunter, Musik Meyer, BOLTZE and Kolibri were named and not opened. No adapter was generated.

## Phase 13 addition — 30 November 2026, 21:18 Europe/Berlin

Pelikan's catalogue names EDI. No message was sent. AGCO Parts Books and the Lyreco shop were not logged into. No adapter was generated.

## Phase 14 addition — 30 November 2026, 21:25 Europe/Berlin

No new feed was opened. The Case IH parts catalogue imprint was read and not logged into. No adapter was generated.

## Phase 15 addition — 30 November 2026, 21:31 Europe/Berlin

EPREL information sheets were read in public. No supplier portal was logged into. No adapter was generated.

## Phase 16 addition — 30 November 2026, 21:36 Europe/Berlin

John Deere Digital Parts and the CLAAS connect brochure were read in public. No account was created. No parts portal was logged into. No adapter was generated.

## Phase 17 addition — 30 November 2026, 21:41 Europe/Berlin

The Fendt German parts page was read in public. AGCO Parts Books was not opened. No account was created. No adapter was generated.

## Phase 18 addition — 30 November 2026, 21:47 Europe/Berlin

No parts portal was opened. Fendt AGCO Parts Books still needs a partner login. No account was created. No adapter was generated.

## Phase 19 addition — 30 November 2026, 21:52 Europe/Berlin

The CLAAS Parts Shop article pages were read without a login. Parts Doc was not opened. No account was created. No adapter was generated.

## Phase 20 addition — 30 November 2026, 21:57 Europe/Berlin

The John Deere series-5 page and two CLAAS article pages were read in public. Parts Doc was not opened. No account was created. No adapter was generated.

## Phase 21 addition — 01 December 2026, 18:50 Europe/Berlin

Four manufacturer websites were read. No API, XML, CSV or EDI file was retrieved. No account was created. No adapter was generated.

## Phase 22 addition — 01 December 2026, 19:05 Europe/Berlin

Official tractor and product pages were read in public. No parts portal login was created. No adapter was generated.

## Phase 23 addition — 01 December 2026, 19:15 Europe/Berlin

Public company and product pages were read. The Lindner Mein Lindner parts list and the Zetor portal were not opened. No adapter was generated.

## Phase 24 addition — 01 December 2026, 19:20 Europe/Berlin

Public pages were read. Mein Lindner, the Zetor portal, CLAAS Parts Doc and Fendt Parts Books were not opened. No adapter was generated.

## Phase 25 addition — 01 December 2026, 19:35 Europe/Berlin

Public parts pages were read. No portal login was used. No adapter was generated.

## Phase 26 addition — 01 December 2026, 19:40 Europe/Berlin

Public parts pages were read. No portal login was used. No adapter was generated. No category was added.

## Phase 27 addition — 01 December 2026, 19:32 Europe/Berlin

Public parts pages were read. No portal login was used. No adapter was generated. No category was added.

## Phase 28 addition — 01 December 2026, 19:36 Europe/Berlin

Public catalogues and one public tender notice were read. No portal login was used. No adapter was generated. No category was added.

## Phase 29 addition — 01 December 2026, 19:42 Europe/Berlin

Public catalogue and company pages were read. No portal login was used. No adapter was generated. No category was added.

## Phase 30 addition — 01 December 2026, 19:46 Europe/Berlin

Public catalogue pages were read. No portal login was used. No adapter was generated. No category was added.
