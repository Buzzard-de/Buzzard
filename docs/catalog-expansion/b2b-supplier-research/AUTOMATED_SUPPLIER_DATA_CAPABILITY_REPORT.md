# Automated supplier data capability

Research date: 3 December 2026 (Europe/Berlin). This pass reviewed all 82 candidates for a documented transfer channel. A webshop, a dealer portal, and an unnamed "interface" are not an API. An EDI sentence about a dealer's own till is not a supplier catalog feed. No file was downloaded.

Labels: `DOCUMENTED`, `UNKNOWN`, `NOT_AVAILABLE`, `NOT_APPLICABLE`.

## Companies with a documented file or message

| Company | Catalogue | Purchase price | Stock | API | XML | CSV | TXT | EDI | DATANORM | Order file | Acknowledgement | Shipment notice | Dropshipping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sup-041 Libri | DOCUMENTED, ONIX | DOCUMENTED in the inventory file | DOCUMENTED, class or range in ONIX | UNKNOWN | DOCUMENTED, orders and ONIX | DOCUMENTED on the English page | DOCUMENTED on the German page | DOCUMENTED, EANCOM receipts | UNKNOWN | DOCUMENTED, Libri XML by FTP | UNKNOWN | DOCUMENTED, ASR | DOCUMENTED, Direktversand |
| sup-043 Kaemingk | DOCUMENTED, article download | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | DOCUMENTED, GS1- and EDI-compatible download | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| sup-049 SPECK | DOCUMENTED, Open Datacheck | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| sup-053 BEHNCKE | DOCUMENTED, DATANORM and a trade price list | DOCUMENTED in the price list | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | DOCUMENTED | UNKNOWN as a file | UNKNOWN | UNKNOWN | NOT_AVAILABLE |

Libri's German and English pages disagree on TXT and CSV. Both statements are recorded in `LIBRI_FEED_FORMAT_DISCREPANCY.md`. The approval was not expanded.

BEHNCKE's business shop accepts orders. That is a shop, not an order file, so the order-file cell stays `UNKNOWN`. End-customer delivery is `NOT_AVAILABLE`.

SPECK says Open Datacheck uses common formats and does not name XML, CSV, TXT, EDI, or DATANORM.

Kaemingk's download is described as GS1- and EDI-compatible. The page does not name a stock field.

## Documented services that are not a product file

| Company | What is documented | What it is not |
| --- | --- | --- |
| sup-051 Landgard | A 3 September 2017 page describes live shop prices, availability, images, and dropshipping. | A named file or API. The page was not reconfirmed. |
| sup-068 GARDENA | July 2025 dealer-portal terms describe sales to entrepreneurs. | An order file or an API. The terms were not accepted. |
| sup-077 BOLTZE | Net prices are said to appear in the reseller portal. | An API. The portal was not opened. |
| sup-078 KOMSA | The about page names a dropshipping service and says interfaces are offered. | A named protocol. The interface sentence is `UNKNOWN` for API, XML, CSV, TXT, EDI, and DATANORM. |
| sup-052 JAKO | Teamshop89 says the dealer's merchandise system can use EDI. | A JAKO catalog feed. That sentence is `NOT_APPLICABLE` to JAKO product data. |

Libri.Pro stock counting is a bookseller's own shelf count. It is `NOT_APPLICABLE` to the hourly Inventory Feed.

## Everyone else

For the other candidates, automated catalogue, purchase-price file, stock feed, API, XML, CSV, TXT, EDI, DATANORM, order file, acknowledgement, shipment notice, and dropshipping stay `UNKNOWN`, except where an earlier record already says a channel is `NOT_AVAILABLE`. A published assortment size is not a feed. No candidate was connected.

Batch 14 reviewed the same rule against Umbreit, Banner, and Clayton Power. Umbreit names a catalogue webservice and does not name its protocol, so it does not join the four file companies. Banner names a branch order and no file. Clayton Power names a written order, a written confirmation, and a price list, and no file. Those written orders are not APIs.
