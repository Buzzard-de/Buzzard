# Libri document request — human approval

Status: **NOT APPROVED**. Prepared 3 December 2026 (Europe/Berlin) on branch `cursor/b2b-supplier-discovery-c293`. Candidate `sup-041`, Libri GmbH. No message has been sent. No file has been retrieved. Sales stay closed.

The pending decision record is `LIBRI_APPROVAL_DECISION.md`. The unsent German text is `LIBRI_DOCUMENT_REQUEST_DRAFT.md`. This file is not a signature. Signing it would not by itself permit the text to be sent. A separate send permission is required. Until a named person writes APPROVED or REJECTED in the decision record, stage 1 is not complete.

## Decision required

Approve or reject one future written request to Libri for the technical documents listed below.

Approval of this file authorizes only that request. It does not authorize an account, a credential, a feed, an order, adapter code, a database write, or a change to the sales lock.

## Why the documents are needed

Public Libri pages describe an ONIX 3.1 catalogue, an hourly TXT inventory file, Libri XML orders, a web-service availability check, an ASR shipment receipt, and Direktversand. Those pages do not define the column layout, the VAT treatment, or whether hourly stock is a unit count. Buzzard cannot map a file it has not been allowed to read. The documents close that gap. They do not connect Libri.

## Exact documents requested

Three documents, and nothing else.

1. The current ONIX 3.1 field guide. Libri's support page says this is an Excel file. The file itself is not in this repository.
2. One sample hour of the TXT inventory feed, or a column specification if Libri will not release a sample before an account exists. The sample must be synthetic or stripped of any retailer identity.
3. The current specifications for Libri XML orders, the availability web service, the ASR receipt, and Direktversand, including cancellation and error replies.

Public pages already name the transport in general terms: ONIX by FTPS or SFTP, daily after an initial load; the inventory file hourly by FTP; orders as Libri XML by FTP; availability in dialogue; ASR in XML and EANCOM after handover to the carrier, and also by email. Directory names and tag-level layouts stay in the documents. This package does not repeat unpublished layouts.

## A. ONIX 3.1 field guide — questions

Ask Libri to name the element for each line. Where this table says UNKNOWN, no element name is invented.

| Topic | Already documented | Still required from the guide |
| --- | --- | --- |
| Record identity | The durable reference is the ONIX record reference. | The element name, and whether it is stable for the life of the article. |
| EAN | EAN can be present and is not always unique. | The element name. Whether ISBN-13 is the same value or a separate element. ISBN as its own field is UNKNOWN. |
| Other numbers | A Libri number and an order number can appear and are not always unique. | Element names and when each changes. |
| Description and attributes | Pages name author, title, price, weight, cover image, blurb, and a "look inside" link. | Element names. Which text is the shop description. Contributor role list. |
| Prices | A catalog price is mentioned. Which catalog price is the purchase price is UNKNOWN. | Element or price-type code for purchase price and for selling price. |
| Currency | UNKNOWN. | Currency code and the element that carries it. |
| VAT | UNKNOWN. Net or gross is UNKNOWN. | Whether prices include VAT, the VAT rate, and the element. Do not assume 7 percent or 19 percent. |
| Timestamps | Daily updates are documented. A per-record timestamp element is UNKNOWN. | Element for publication date and for the last change. |
| Availability | Availability is a code, mapped to a Libri status. Stock in ONIX is a class or a minimum inside a range, not an exact unit count. | Code list, and the statement that it is not a unit count. |
| Removal | Notification type 05 marks removal from the catalog. | Confirm the value and whether the record reference is then reused. |
| Images | Image links need an access key that must not appear in the shop. | Excluded from this request. Do not ask how a key is issued. |
| Exclusions | Some product classes should not enter a shop catalog, including vouchers and bundle components. | The classification values to exclude. |

## B. Hourly TXT inventory sample — questions

The public description says the file contains EAN, selling price, purchase price, stock, and weight, is delivered hourly by FTP, and uses retailer credentials. Encoding, delimiter, header row, and column order are UNKNOWN. Do not assign column numbers.

| Topic | Required answer |
| --- | --- |
| Structure | Delimiter, header row, quoting, and encoding. |
| EAN or ISBN | Column name. Whether the value is ISBN-13. |
| Purchase price | Column name. Net or gross. Currency. |
| Selling price | Column name. Confirm this is Libri's selling price, not a price Buzzard may show to customers. |
| Stock | Column name. Whether the value is an exact unit count, a class, or a range. |
| Weight | Column name and unit. |
| VAT | A column, or a statement that the file has no VAT field. |
| Timestamp | Column or file name that states when the hour was generated. |
| Freshness | Confirm the hourly schedule, the timezone, and how late a file may arrive. |
| Identity | A statement that the sample contains no retailer account number and no end-customer data. |

## C. Order and fulfilment documentation — questions

| Topic | Already documented | Still required |
| --- | --- | --- |
| XML order | Libri XML batch by FTP. | Schema, mandatory elements, and the element used as the retailer's order reference. |
| Acknowledgement | An ASR is produced when the parcel is handed to the carrier. A separate order-accept message, before shipment, was not named. | Whether any message exists between upload and ASR. If none, Libri should say so. |
| Availability | A web service can answer during checkout. | Request and response fields, and which response means the line may be ordered. |
| ASR | Recipient, article number and text, selling price, delivery-note date, shipped quantity, ship type, parcel identity, and order reference. Quantity 0 means not shipped, with a status code. | Element names in XML and EANCOM. Which ship types carry a tracking identity. |
| Direktversand | No extra contract when the shipping interface or Mein.Libri is used. Germany: Großbrief, Warenpost, parcel. Abroad: parcel. `shipType` can be sent on the order. | Address-element names in the specification, and which ship types carry a tracking identity. Do not ask for commercial onboarding conditions. |
| Cancellation and errors | Not specified on the cited pages. | How to cancel, which errors are returned, and which errors may be retried. |

## Proposed Buzzard mapping

This mapping uses only fields the public pages name. UNKNOWN stays UNKNOWN until the approved document fills it. No adapter is built from this table.

| Libri concept | Buzzard place | Rule |
| --- | --- | --- |
| Record reference | Product Core `sourceProductId` | Primary key. |
| EAN, when present | Product Core `ean` and `gtin` | Match only. Never invented. ISBN is not copied into GTIN until the guide says they are the same value. |
| Libri number, order number | Product Core attributes | Secondary. Not unique. |
| Title, contributor | Product Core `title` and attributes | Only after the guide names the elements. |
| Weight | Product Core attributes | Unit from the guide. |
| ONIX availability | Inventory availability class | Not numeric stock. |
| Hourly stock | Inventory snapshot | Stored as a unit count only if the sample defines it as one. Otherwise it stays a class. A missing row does not set stock to zero. |
| Hourly purchase price | Pricing Engine input | Purchase cost. The engine computes the Buzzard shelf price. |
| Hourly selling price, and any ONIX catalog price | Recommended price only | This is Libri's price. It is not the customer-facing Buzzard price. |
| Currency, VAT | Pricing Engine fields | Left unset while UNKNOWN. |
| Buzzard order id | Order Engine reference sent as Libri's order reference | One reference, one submission. |
| Availability response | Order Engine gate | No XML order unless the response allows the line. The response fields are UNKNOWN. |
| ASR parcel identity, quantity, ship type, date | Logistics shipment | Tracking only where the receipt carries an identity. Großbrief may have none. |
| End-customer address | Not stored from a sample | Used only in a later, separately approved Direktversand test. |

Product Core, the pricing function, the warehouse reservation module, the blocked order service, and the shipment record already exist. None of them reads Libri. Warehouse reservation is not Libri stock.

## Data protection

- The inventory sample must not identify a retailer account and must not contain an end-customer name or address.
- Direktversand documentation may describe address fields. A sample order must be synthetic.
- Trade prices are commercial data. An approved sample stays out of git and out of the live database.
- Image access keys and FTP credentials are secrets. They are not requested by this approval. A later credential approval is a different decision.
- Staff who read an approved sample do not copy prices into the shop.

## Risks and unresolved questions

- ONIX stock is a class. Treating it as a unit count would oversell.
- Hourly stock might also be a class. That is unresolved.
- VAT rate and net or gross are unresolved. A wrong assumption changes the shelf price.
- EAN is not a reliable primary key.
- No order-accept message before ASR was documented. Upload is not proof of acceptance.
- A minimum order and the countries that may open an account were not published.
- Libri does not state that it prints the books. This request does not make Libri a manufacturer.
- An account, a credit line, and security are commercial terms. This package does not accept them.

## What happens after this approval

A signature in `LIBRI_APPROVAL_DECISION.md` records APPROVED or REJECTED. APPROVED accepts this scope. It does not send the draft. A separate permission is required before anyone transmits `LIBRI_DOCUMENT_REQUEST_DRAFT.md`. Received files, if a later send is allowed, stay outside git and outside the live database. No other action follows automatically.

## What does not happen without a separate authorization

- Opening a Libri account or accepting terms.
- Using FTP credentials or downloading a live catalog.
- Placing an order, a quotation, or a Direktversand shipment.
- Writing products, prices, or stock into the live database.
- Coding an adapter or connecting a feed.
- Changing `BUZZARD_SALES_ENABLED` or enabling supplier orders.
- An AI worker purchasing stock.

## Staged plan

No stage is complete. A stage moves only when the evidence in the last column exists.

| Stage | Name | Evidence required | Status |
| --- | --- | --- | --- |
| 1 | Human approval | A named person approves or rejects this file in writing. | Not started. This file is unsigned. |
| 2 | Authorized document request | The approved request was sent, and the three documents were received or Libri refused them. | Not started. |
| 3 | Manual inspection | A person records, for the sample, encoding, columns, stock meaning, currency, and VAT. No live feed. | Not started. |
| 4 | Mapping validation | The mapping table above is updated only where the inspected file answers a row. Unknowns stay unknown. | Not started. |
| 5 | Adapter proposal | A written design that reuses `server/lib/supplier/` and Product Core. No code merged. | Not started. |
| 6 | Tests and dry-run | Tests against the approved sample only. Network to Libri stays blocked. Sales stay closed. | Not started. |
| 7 | Production approval | A separate decision to connect. Not implied by stages 1 to 6. | Not started. |

## BEHNCKE

BEHNCKE is not part of this decision. Questions for a future DATANORM guide are in `BEHNCKE_DATANORM_QUESTIONS.md`. That list is not an approval to contact BEHNCKE.
