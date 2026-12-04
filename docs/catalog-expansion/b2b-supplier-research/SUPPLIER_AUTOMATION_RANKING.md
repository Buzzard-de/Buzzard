# Supplier automation ranking

Research date: 3 December 2026 (Europe/Berlin). Official pages only. A portal, a shop, and an unnamed interface are not an API. No file was downloaded, no account was opened, and no terms were accepted.

Rank is research priority for a later adapter. It is not permission to connect. Sales stay locked. Libri approval stays `PENDING HUMAN APPROVAL`. The BEHNCKE question list stays unapproved.

## Ranked ten

| Rank | Company | Documented protocol or format | Still unknown | Why it is not connected |
| --- | --- | --- | --- | --- |
| 1 | sup-041 Libri | ONIX catalogue. Hourly inventory file: German page says TXT, English page says CSV, with EAN, prices, stock, and weight. Libri XML orders by FTP. Web-service availability. EANCOM receipts. ASR shipment notices. Direktversand. | Whether TXT and CSV are one feed or two. Order acknowledgement format. | Human approval is pending. The draft was not sent. |
| 2 | sup-053 BEHNCKE | DATANORM article data and a trade price list. | EAN, stock file, order file, shipment notice. Shop checkout is not an order file. | Dropshipping is `NOT_AVAILABLE`. The question list is unapproved. |
| 3 | sup-043 Kaemingk | Article download that the company says follows GS1 and EDI standards, taken from the order overview. | File type, field list, stock field, and whether the download is a message or a portal file. | The order overview is a portal. It was not opened. |
| 4 | sup-049 SPECK | Open Datacheck as the named data service. | XML, CSV, TXT, EDI, DATANORM, prices, stock, and orders. | The format names are unpublished. |
| 5 | sup-042 Adam Hall | None. The German webshop publishes trade terms. | Any product file or message. | A shop is not an API. |
| 6 | sup-051 Landgard | None. A 3 September 2017 page describes shop prices, images, and dropshipping. | Any file format. | The page is a shop description. It does not name a protocol. |
| 7 | sup-068 GARDENA | None. A July 2025 dealer-portal set of terms describes a shop channel. | Any product file or message. | The terms were not accepted. The portal is not an API. |
| 8 | sup-078 KOMSA | None. The about page names dropshipping and says interfaces are offered. | The protocol behind "Schnittstellenanbindung". | An unnamed interface is not an API. |
| 9 | sup-080 HELLA | None. A 1 December 2026 page says aftermarket parts are sold to workshops and wholesalers and names about 70,000 parts. "Datenmanagement" is not a format. | Any product file or message. | A catalogue size is not a feed. |
| 10 | sup-075 Holthaus Medical | None. One product page shows a REF and an EAN. The company names its own order desk. | A catalogue file, stock file, and order message. | One product page is not a feed. |

## What each rank does not claim

Libri is the only company in this ten with a catalogue format, an inventory file, an order message, a shipment notice, and a named direct-delivery service on official pages. The inventory file still has two public descriptions. That conflict is recorded in `LIBRI_FEED_FORMAT_DISCREPANCY.md` and was not resolved by downloading a sample.

BEHNCKE is second because DATANORM and a trade price list are named. The shop is the order channel. It is not recorded as an order file.

Kaemingk is third because the company names GS1 and EDI on the article download. The download sits in the order overview. No schema was published on the page reviewed.

SPECK is fourth because Open Datacheck is a named service. The page does not say XML, CSV, or EDI.

Adam Hall, Landgard, GARDENA, KOMSA, HELLA, and Holthaus have a commercial channel or a named service and no protocol. They stay below the four file companies. Their commercial eligibility is in `SUPPLIER_COMMERCIAL_READINESS.md` and is separate from this rank.
