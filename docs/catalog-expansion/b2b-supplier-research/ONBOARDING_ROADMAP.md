# Supplier onboarding and integration priority

This roadmap does not authorize contact, a contract, a feed, or a live connection. Sales stay closed.

## Batch 8 — technical rank, 3 December 2026

The commercial list below is the earlier account question. The integration rank is now the batch 8 assessment in `BATCH_8_INTEGRATION_READINESS.md`. No supplier is connected.

1. Libri GmbH — documented ONIX, hourly stock and price file, XML orders, availability check, and shipment receipt. Buzzard has a dry-run adapter shell only. The field guide was not retrieved.
2. BEHNCKE GmbH — documented DATANORM and a trade price list. Version, stock columns, and refresh interval are unknown. End-customer shipping is not available. No file was downloaded.
3. Adam Hall GmbH — documented German shop stock and personal prices. No German export format.
4. Kaemingk B.V. — documented GS1 and EDI article download. Not a live stock feed.
5. SPECK — documented Open Datacheck. Format names were not published.
6. BRESSER — documented entrepreneur shop. No feed.
7. FALLER — documented business terms. No feed.
8. VAUDE — documented DACH dealer portal. No price file.

The next step is a person's choice of APPROVED or REJECTED in `LIBRI_APPROVAL_DECISION.md`. The decision is pending, and the approver is not assigned. APPROVED would still not send `LIBRI_DOCUMENT_REQUEST_DRAFT.md`. A separate send permission is required. BEHNCKE questions stay unapproved and are not part of the Libri decision. Batch 11 continued research without that approval. ZWILLING and TRIXIE are candidates only. Batch 12 added 13 further candidates and did not approve a contact or a file. Batch 13 added eight candidates and did not approve a contact or a file.

The sections under this one remain the earlier research roadmap. They are not a connection order.

## Priority 1 — Trade wholesalers with an existing professional customer model

These companies already describe business customers, and their ranges cover several Buzzard mains. The first integration question is whether a reseller account and a product file exist, which this research did not confirm.

1. Adolf Würth GmbH & Co. KG — fastening, assembly, tools, industrial supply.
2. Hoffmann Group — industrial tools, workstations, personal protective equipment.
3. Inter Cars S.A. — automotive spare-parts distribution.
4. Lyreco — workplace products for businesses only.
5. RAJA Group — packaging and business supplies.
6. ALSO Holding AG and TD SYNNEX — IT products for resellers. ALSO describes a partner webshop and shop integration. The technical interface was not specified.

## Dual-role manufacturers

Seven candidates both manufacture and sell to business customers: Würth, Hoffmann, FALKE, JAB ANSTOETZ, TRILUX, Strauss, and MASCOT. Hoffmann also distributes other brands. Strauss states that it does not offer a separate reseller discount, so its direct shop is not a wholesale-account program. TRILUX's confirmed path is project manufacture, not a stocked price file. None of the seven has a confirmed reseller data feed. Ask that question before any integration. The other manufacturers in the registry were not classified as direct B2B suppliers, because their pages did not say they accept those orders.

## Batch 2 — one confirmed dealer portal

FALKE KGaA is the only new candidate with a public dealer ordering portal and downloadable PDF product catalogues. Those catalogues are product descriptions. They are not a confirmed price or stock feed. Viega publishes a product catalogue PDF with article numbers and no prices. The other batch-2 manufacturers still need a person to ask whether a reseller file exists. Do not open the FALKE portal or any other account from this research.

## Priority 2 — Manufacturers for core product families

Use these when the catalog needs a brand owner rather than a wholesaler: Robert Bosch, MANN+HUMMEL, STIHL, KNIPEX, Kärcher, BSH Hausgeräte, Henkel, uvex, Vitakraft, HABA, SMA Solar Technology, RATIONAL, Eppendorf, and Smurfit Westrock.

Manufacturer sites in this batch describe products and locations. They do not describe a dropshipping program or a public stock file.

## Priority 3 — Regulated ranges, only after the catalog approval list

METRO and BayWa cover food, foodservice, agriculture, and energy. Do not add alcohol, pharmacy, or special-diet claims from this research. Those remain on the catalog human-approval list.

## Integration order once a person approves contact

1. Confirm the legal entity and the countries that entity is allowed to sell into.
2. Ask whether a reseller or professional account is offered.
3. Ask which of API, XML, CSV, EDI, or manual exchange is actually offered.
4. Ask whether stock, price, and order status are in that file.
5. Record minimum order quantity, shipping regions, and returns only from the written answer.
6. Map accepted products to catalog ids in a later file. Do not write those ids into the live category tree in the same step.

## Not in this roadmap

No credential storage, no sandbox order, no payment, and no change to category ids.
