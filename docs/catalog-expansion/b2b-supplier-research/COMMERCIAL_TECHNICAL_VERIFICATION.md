# Commercial and technical verification

Research date: 3 December 2026 (Europe/Berlin). Eight existing candidates were checked against official pages. No account was opened and no commercial file was downloaded. Because of that, `CONFIRMED` is not used. A shop or a portal is not treated as an API.

Labels:

- `DOCUMENTED`: an official page describes the capability.
- `CONFIRMED`: a file or a live response was inspected. None in this pass.
- `UNKNOWN`: the reviewed pages did not answer.
- `NOT_AVAILABLE`: an official page says the capability is not offered.

Whole records stay `PARTIALLY_VERIFIED`.

## Rank

| Rank | Id | Company | Why it is here |
| --- | --- | --- | --- |
| 1 | sup-041 | Libri GmbH | ONIX, an hourly stock and price file, XML orders, a web-service availability check, and shipment receipts are all described. |
| 2 | sup-053 | BEHNCKE GmbH | A business shop, a trade price list, and DATANORM downloads are named. End-customer shipping is refused. |
| 3 | sup-042 | Adam Hall GmbH | The German shop states real-time stock and personal prices. No German export format or API was named. |
| 4 | sup-043 | Kaemingk B.V. | A resale account and GS1- and EDI-compatible article downloads are named. The minimum amount is not published. |
| 5 | sup-049 | SPECK Pumpen Verkaufsgesellschaft GmbH | Open Datacheck product data and written order confirmation are named. The format list was not given. |
| 6 | sup-045 | Bresser GmbH | The shop is limited to entrepreneurs and confirms orders by email, shipment, or payment. No feed was named. |
| 7 | sup-054 | Gebr. FALLER GmbH | Business terms and a German freight threshold are published. The terms are dated March 2017. No feed was named. |
| 8 | sup-046 | VAUDE Sport GmbH & Co. KG | The portal shows stock and takes branch orders for specialist retailers in Germany, Austria, and Switzerland. No price file was named. |

## Libri GmbH

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Sells to retailer entrepreneurs for resale. |
| Direct ordering | DOCUMENTED | Libri XML by FTP, and a web-service availability check. |
| Reseller prices | DOCUMENTED | Hourly file includes purchase price and selling price. File not opened. |
| Catalogue | DOCUMENTED | ONIX 3.1, initial load plus daily updates, by FTPS or SFTP. Excel field guide not downloaded. |
| Identifiers | DOCUMENTED | Record reference is the durable id. EAN can be present and is not always unique. |
| Attributes | DOCUMENTED | Author, title, price, weight, images, and delivery-time classes. ONIX stock is a class, not an exact count. |
| Stock and price | DOCUMENTED | Hourly TXT feed: EAN, selling price, purchase price, stock, weight. |
| API | DOCUMENTED | Web service for catalog updates and availability. A public specification was not opened. |
| Formats | DOCUMENTED | ONIX XML, TXT, Libri XML, EANCOM. CSV and DATANORM not named. |
| Order acknowledgement | DOCUMENTED | ASR receipt in XML and EANCOM after handover to the carrier. |
| Shipment and tracking | DOCUMENTED | ASR includes shipping type and a parcel identity. |
| Dropshipping | DOCUMENTED | Direktversand to the retailer's end customer. |
| Minimum order | UNKNOWN | Not found. |
| Geography | DOCUMENTED | Germany: Großbrief, Warenpost, parcel. Abroad: parcel in the cited FAQ. |
| Update frequency | DOCUMENTED | Catalog daily. Inventory hourly. |
| Onboarding | DOCUMENTED | Account, credit line, and security. |

This can support a later automated integration only after a person approves an account and the files are specified. It is not connected.

## BEHNCKE GmbH

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Shop sells only to businesses. |
| Direct ordering | DOCUMENTED | Registered trade customers order in the shop. |
| Reseller prices | DOCUMENTED | Trade price list with article numbers and prices. Not downloaded. |
| Catalogue | DOCUMENTED | DATANORM and price lists in the registered download centre. Version and columns not stated. |
| Identifiers | DOCUMENTED | Article numbers. EAN not named. |
| Attributes | UNKNOWN | File not inspected. |
| Stock and price | DOCUMENTED | Prices are named. Stock fields are not. |
| API | UNKNOWN | Not named. |
| Formats | DOCUMENTED | DATANORM and price lists. XML, CSV, TXT, and EDI not named. |
| Order acknowledgement | UNKNOWN | Not stated. |
| Shipment and tracking | UNKNOWN | Not stated. |
| Dropshipping | NOT_AVAILABLE | The shop says goods are not shipped to end customers. |
| Minimum order | UNKNOWN | Not published. |
| Geography | UNKNOWN | An export list exists as a separate title and was not opened. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | Business registration before downloads. |

Registered customers are told they can obtain DATANORM and price lists. This pass did not obtain them.

## Adam Hall GmbH

German pages only. North American dropshipment and dealer-volume rules are not applied to Adam Hall GmbH.

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Business registration and a licence check. |
| Direct ordering | DOCUMENTED | B2B web shop. |
| Reseller prices | DOCUMENTED | Personal prices after the registration is checked. No export file named. |
| Catalogue | UNKNOWN | No reseller export named. |
| Identifiers | UNKNOWN | EAN in an export not stated. |
| Attributes | DOCUMENTED | Shop shows product information. Field list not published. |
| Stock and price | DOCUMENTED | Real-time stock and personal prices in the shop. |
| API | UNKNOWN | No German reseller API named. |
| Formats | UNKNOWN | XML, CSV, TXT, EDI, and DATANORM not named. |
| Order acknowledgement | UNKNOWN | Not stated. |
| Shipment and tracking | UNKNOWN | Not stated on the cited German pages. |
| Dropshipping | UNKNOWN | Not stated for the German company. |
| Minimum order | UNKNOWN | No German minimum published. |
| Geography | DOCUMENTED | Group export to 111 countries is stated in the brochure. |
| Update frequency | DOCUMENTED | Shop stock is described as real time. No file interval. |
| Onboarding | DOCUMENTED | Registrations are checked. |

## Kaemingk B.V.

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Registered company with a VAT identification number, for resale only. |
| Direct ordering | DOCUMENTED | Showroom, fair, or Your Kaemingk. |
| Reseller prices | UNKNOWN | Not described in the download. |
| Catalogue | DOCUMENTED | GS1- and EDI-compatible article data from an order summary. |
| Identifiers | UNKNOWN | EAN not named. |
| Attributes | DOCUMENTED | Photos, videos, product data, and commercial texts are offered. |
| Stock and price | UNKNOWN | Not described as a live feed. |
| API | UNKNOWN | Not named. |
| Formats | DOCUMENTED | GS1 and EDI compatibility. Exact file type not named. |
| Order acknowledgement | UNKNOWN | Not stated. |
| Shipment and tracking | UNKNOWN | Not stated. |
| Dropshipping | UNKNOWN | Not stated. |
| Minimum order | DOCUMENTED | A value exists and varies by region. The amount is not published. |
| Geography | DOCUMENTED | Seasonal delivery windows, January to June and July to December. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | B2B account. |

The purchasing page also uses the phrase direct from the factory. The collection page calls Kaemingk a wholesaler. Own manufacture stays unknown.

## SPECK Pumpen Verkaufsgesellschaft GmbH

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Business-customer terms. Partnership through sales. |
| Direct ordering | DOCUMENTED | The order is an offer. Acceptance is a written confirmation or shipment. |
| Reseller prices | UNKNOWN | Set in the confirmation. No file was taken. |
| Catalogue | DOCUMENTED | Open Datacheck in the common formats, plus OXOMI catalogues behind login. |
| Identifiers | UNKNOWN | EAN not named. |
| Attributes | DOCUMENTED | Data sheets, dimensions, and media. |
| Stock and price | UNKNOWN | Planned availability is described. A feed is not. |
| API | UNKNOWN | OXOMI is not an API. |
| Formats | DOCUMENTED | Common formats, unnamed. |
| Order acknowledgement | DOCUMENTED | Written confirmation or shipment. |
| Shipment and tracking | UNKNOWN | Prices are ex works unless the confirmation says otherwise. |
| Dropshipping | UNKNOWN | Not stated. |
| Minimum order | UNKNOWN | Not on the cited HTML pages. |
| Geography | DOCUMENTED | German business terms. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | Sales agrees the assortment and conditions. |

## Bresser GmbH

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Entrepreneurs only. A trade-register extract or trade licence may be requested. |
| Direct ordering | DOCUMENTED | Shop order is the offer. Contract partner is Bresser GmbH. |
| Reseller prices | UNKNOWN | No price file. Shipping is calculated from the account after review. |
| Catalogue | UNKNOWN | No file format named. |
| Identifiers | UNKNOWN | Not stated. |
| Attributes | UNKNOWN | Not stated. |
| Stock and price | UNKNOWN | No stable feed found. |
| API | UNKNOWN | Not named. |
| Formats | UNKNOWN | Not named. |
| Order acknowledgement | DOCUMENTED | Immediate email, then acceptance within two days by email, shipment, or payment. |
| Shipment and tracking | DOCUMENTED | Named carriers. No tracking file. |
| Dropshipping | UNKNOWN | Ships to the checkout address. Pickup and Packstation are excluded. |
| Minimum order | UNKNOWN | Not published. |
| Geography | DOCUMENTED | Cost depends on the destination country. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | Entrepreneur status. |

## Gebr. FALLER GmbH

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Terms for entrepreneurs. Dated March 2017 and still published. |
| Direct ordering | DOCUMENTED | FALLER may accept within two weeks. Dealers are invited to order at faller.de. |
| Reseller prices | UNKNOWN | Binding only when confirmed in writing. |
| Catalogue | DOCUMENTED | Shop and novelty catalogues. No machine-readable feed. |
| Identifiers | UNKNOWN | EAN file not named. |
| Attributes | UNKNOWN | Not named. |
| Stock and price | UNKNOWN | Not named. |
| API | UNKNOWN | Not named. |
| Formats | UNKNOWN | Not named. |
| Order acknowledgement | DOCUMENTED | Acceptance within two weeks. |
| Shipment and tracking | DOCUMENTED | Ex warehouse. About seven working days if no date is agreed. |
| Dropshipping | UNKNOWN | Another address can be requested at the buyer's cost. |
| Minimum order | UNKNOWN | 150 euro net is a German freight-free threshold, not a stated minimum. |
| Geography | DOCUMENTED | Freight-free inside Germany. Actual freight elsewhere. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | Entrepreneur status. |

## VAUDE Sport GmbH & Co. KG

| Capability | Level | Evidence |
| --- | --- | --- |
| B2B eligibility | DOCUMENTED | Specialist retailers. New dealers apply. The portal asks for a customer number. |
| Direct ordering | DOCUMENTED | Orders to the matching branch. |
| Reseller prices | UNKNOWN | Not published. |
| Catalogue | UNKNOWN | No file format. |
| Identifiers | UNKNOWN | Not stated. |
| Attributes | UNKNOWN | Not stated. |
| Stock and price | DOCUMENTED | In-stock articles are shown. Prices are not described. |
| API | UNKNOWN | Not named. |
| Formats | UNKNOWN | Not named. |
| Order acknowledgement | UNKNOWN | Not stated. |
| Shipment and tracking | DOCUMENTED | Branch delivery. No tracking file. |
| Dropshipping | UNKNOWN | Not on the current dealer page. |
| Minimum order | UNKNOWN | Not published. |
| Geography | DOCUMENTED | Germany, Austria, and Switzerland for the portal. |
| Update frequency | UNKNOWN | Not stated. |
| Onboarding | DOCUMENTED | Not open to every business. |

A 2026 company post says Lupine lamps will be offered through VAUDE field sales in those three countries, while invoicing and delivery stay with Lupine during 2026. That is not a VAUDE data feed.
