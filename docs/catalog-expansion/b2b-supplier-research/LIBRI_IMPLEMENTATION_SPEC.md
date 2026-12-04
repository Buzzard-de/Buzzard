# Libri implementation specification

Research date: 3 December 2026 (Europe/Berlin). Candidate `sup-041`. Not an adapter. Libri stays `PENDING HUMAN APPROVAL`. No file was downloaded and no credential was requested.

The German inventory page still says TXT. The English inventory page still says CSV. This specification does not choose one, and it does not merge the field lists.

## ONIX to Product Core

Public pages name these catalogue facts. They do not name ONIX element paths. Element names are not invented here.

| Public fact | Product Core today | Rule |
| --- | --- | --- |
| EAN | `ean` / `gtin` | Required. Do not generate one. |
| Title | `title` | Required. |
| Author | No column | Leave unmapped. Do not put the author in `manufacturer`. |
| Price | `price` is a single shelf amount | Do not write this price to `price` or to a purchase column. It is a recommended price with no column yet. |
| Weight | No column on `pim_core_products` | Leave unmapped. The catalog path invents a shipping weight of 1 kg. Do not use that default for Libri. |
| Availability text | `stock` is an integer defaulting to 0 | Do not convert the text into a unit count. |
| Delivery-time text | No column | Leave unmapped. |
| Cover link | No image column; attributes or a later image table | Store only when the URL is present. Do not fetch the image. |
| Ranking, blurb, contents, look-inside link | No columns | Leave unmapped. |

Validation: reject the record when EAN or title is missing. Idempotency key: `sup-041`, channel `onix`, file date, EAN. A repeated key does not insert a second product. On failure, leave the previous row unchanged and write the reason to `pim_core_import_stages`. There is no retry against Libri. Encoding and ONIX version are unpublished.

## Inventory feed to the inventory engine

Two descriptions remain open.

| Source | Named fields | Not named |
| --- | --- | --- |
| German page | TXT, FTP, hourly, EAN, selling price, purchase price, stock, weight | Encoding, delimiter, VAT, stock unit |
| English page | CSV, FTP, hourly, EAN, price, stock, weight, currency units | Which price, encoding, delimiter, VAT, stock unit |

`pricing.applySafetyStock` requires a number and treats a missing number as a quantity that can fall to zero. Do not call it until the stock field is known to be a unit count. Match EAN to an existing catalogue row. An unknown EAN is an error, not a new product. German purchase price, once the file is identified, is the only candidate for a purchase amount. German selling price and the English word "price" stay unmapped. A parser must refuse the file while the TXT versus CSV choice is unresolved.

Idempotency key: `sup-041`, channel `ivf`, generation time, EAN. The same generation time is a no-op. A failed row does not zero the previous stock.

## Boundaries that are not builders

| Channel | What is known | What must not be built yet |
| --- | --- | --- |
| XML order | Libri XML by FTP or web service is named. The 6 May 2025 FAQ lists an `Order` directory apart from `IVF`. | No element schema was published. Do not invent elements. `submitOrder` stays thrown. |
| ASR | Listed apart from `IVF`. A 10 July 2024 support article describes a dispatch receipt in XML and EANCOM by FTP, and as email. The article fetch on 3 December 2026 did not return the body. | Do not apply a shipment to stock without an order reference. |
| EANCOM | Named for Direktversand orders and for ASR in that article. | Not a catalogue format. No segment list is adopted as a builder. |
| Libri.Direkt | Named fulfillment to the end customer. Mein.Libri is a portal. | The portal is not an API. No credential and no approval exist. |

Authentication for every channel is "personal access data" on the public pages. The location of those secrets is not specified. Rate limits are not published. Audit logging would use the existing PIM stage table and the supplier action log. Neither is connected to Libri.

External dependencies: human approval, a retailer account, secrets outside the repository, and a separate decision before either sales flag is turned on.
