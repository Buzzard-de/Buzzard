# Libri integration mapping

Research date: 3 December 2026 (Europe/Berlin). Candidate `sup-041`. This is a mapping of named channels onto existing Buzzard modules. It is not an adapter. Libri stays `PENDING HUMAN APPROVAL`. No file was downloaded and no credential was requested.

The German page still calls the hourly Inventory Feed a TXT file. The English page still calls it a CSV file. This mapping does not treat those words as one file. A parser is not specified until a person resolves that discrepancy.

## Shared rules

- Research id `sup-041` is not registered in `server/lib/supplier/supplierRegistry.js`.
- The entry, when a later batch is allowed to build it, is `runSupplierImportPipeline`, then `pim/importPipeline.js`. Not `server/lib/importPipeline.js`.
- Libri's selling price is a recommended price. It is not `supplier_price` and it is not the shelf price.
- ONIX stock described in earlier support material is a class or range. It must not become a unit count. A missing stock must not become 0.
- Idempotency key for a catalogue or inventory file: supplier id, channel name, file generation time, and record EAN. A repeated file with the same generation time is a no-op.
- Failure: the row is rejected, the previous product row is left unchanged, and the reason is written to the import stage log. There is no automatic retry against Libri.
- External dependencies for every channel: a human approval, a retailer account, credentials stored outside the repository, and the sales lock remaining closed until a separate live authorization.

## ONIX catalogue

| Item | Mapping |
| --- | --- |
| Format | ONIX, named on the German and English product-data pages. Daily FTP or web service after an initial load. The web service protocol is not named, so it is not recorded as an API. |
| Expected fields | EAN, title, contributor, price, weight, availability text, delivery-time text, cover link. The field list is the public description, not a schema. |
| Product Core | EAN to `ean` or `ean_gtin`. Title to `title` or `name`. Contributor is not a current Product Core column. |
| Inventory | Availability text is not a unit quantity. Do not call `applySafetyStock` on it. |
| Order and logistics | Not this channel. |
| Validation | Reject a row with no EAN. Do not invent a GTIN. Do not copy the ONIX price into `supplier_price`. |
| Missing | ONIX version, encoding, and the unpublished Excel field guide. The guide was not downloaded. |

## Hourly inventory feed

| Item | Mapping |
| --- | --- |
| Format | Unresolved. German page: TXT by FTP, hourly, EAN, selling price, purchase price, stock, weight. English page: CSV by FTP, hourly, EAN, price, stock, weight, currency units. The 6 May 2025 FAQ puts `IVF` with catalogue directories, separate from `Order` and `ASR`. |
| Expected fields | Do not merge the two field lists into one layout. A later parser needs a chosen description. |
| Product Core | EAN matches an existing catalogue row. No match is a staging error, not a new product. |
| Inventory | Stock updates the inventory quantity only after the unit is known. Until then the stock field stays unknown. |
| Pricing | German purchase price maps to `supplier_price` only. German selling price maps to a recommended-price field that Product Core does not have yet. English "price" stays unmapped until it is known which of the two German prices it is. |
| Validation | Reject the file if the format flag is still unresolved. Do not run the catalog CSV splitter on it. |
| Missing | Encoding, delimiter, units, VAT treatment, and stock semantics. Whether TXT and CSV are one file or two. |

## XML order messages

| Item | Mapping |
| --- | --- |
| Format | Libri XML orders by FTP or web service, from earlier trade pages. The 6 May 2025 FAQ lists an `Order` directory apart from `IVF`. |
| Expected fields | A schema was not published on the pages reviewed. Do not invent element names for a stock order. |
| Order Engine | Would create a supplier order only after the sales lock and `BUZZARD_SUPPLIER_ORDERS_ENABLED` are both explicitly authorized. Today `submitOrder` throws. |
| Idempotency | One Buzzard order id sent once. A repeated send uses the same order id and must not create a second Libri order. |
| Failure | No local order is marked sent unless a Libri acknowledgement is stored. Acknowledgement format is `UNKNOWN`. |
| Missing | XML schema, acknowledgement, and authentication beyond "personal access data". |

## ASR shipment notices

| Item | Mapping |
| --- | --- |
| Format | The 6 May 2025 FAQ lists `ASR` with order directories, not with `IVF`. A support article changed on 10 July 2024 describes ASR as the dispatch receipt in XML and EANCOM by FTP, and as a readable email. A direct fetch of that article on 3 December 2026 returned the support home shell, so the field list is not treated as a sample file. |
| Expected fields from that article text | Recipient, article number and text, selling price, delivery-note date, shipped quantity, shipping method, shipment number, order reference. The article also says purchase prices are included. |
| Logistics | Shipment number and order reference attach to the existing order. Shipped quantity is a unit count for that dispatch, not a warehouse stock snapshot. |
| Validation | An ASR with no order reference is stored as unmatched and does not change stock. |
| Missing | Schema and whether email ASR is a second format or a rendering of the same message. |

## EANCOM

| Item | Mapping |
| --- | --- |
| Format | Named for Direktversand orders and for ASR in the 10 July 2024 article. Not named as the catalogue or the IVF. |
| Expected fields | Message type and segment list were not taken as an implementation guide. The article shows that a shipping method can be carried in the order. |
| Order Engine | Same block as XML orders. EANCOM is an alternate order encoding, not a second order. |
| Missing | Message version and the directory layout beyond the name `Order`. |

## Libri.Direkt

| Item | Mapping |
| --- | --- |
| Format | A named fulfillment service to the end customer with Deutsche Post / DHL. The company page lists letter, small parcel, and parcel. The 10 July 2024 article says a retailer can use the shipping interfaces or the Mein.Libri portal. |
| Logistics | Destination address and service level would be fields on the shipment. Mein.Libri is a portal and is not an API. |
| Validation | A Direktversand shipment requires an approved account and a stored order acknowledgement. Neither exists. |
| Missing | Whether the service needs its own contract. The article says no extra contract when the interfaces or the portal are used. That sentence was not accepted and was not tested. |

No channel is implemented. No channel is production-ready.
