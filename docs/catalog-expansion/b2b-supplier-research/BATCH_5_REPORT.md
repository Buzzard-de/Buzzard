# Batch 5 research report

Research date: 2 December 2026 (Europe/Berlin). This batch deepened the five priority companies and added three candidates, `sup-048` through `sup-050`. Existing ids were kept. No account was opened, no file was downloaded, and no live category id was changed. Every record stays `PARTIALLY_VERIFIED`.

## Commercial readiness

None of these channels is an approved Buzzard integration. A shop or a documented file still needs a person, an account, and a technical specification before any connection.

| Rank | Company | Why it ranks here | Still unknown |
| --- | --- | --- | --- |
| 1 | Libri GmbH | Wholesaler to retailers. Terms name a customer portal, Libri XML orders, a daily ONIX catalog, and an hourly TXT Inventory Feed with purchase price and stock. Direktversand to an end-customer address is defined. | Own manufacture. A downloaded file. The destination list. A general minimum order. |
| 2 | Adam Hall GmbH | Manufacturer and direct seller. Business-only registration, real-time stock, and personal prices in the shop. Own brands and distribution brands are both stated. | A German feed protocol. Which articles are made in-house. German dropshipping and a German minimum order. |
| 3 | Kaemingk B.V. | Resale-only B2B account, seasonal ordering, and GS1- and EDI-compatible article data from the order summary. A minimum order exists and varies by region. | Own manufacture. The minimum amount. Whether the article file contains stock or prices. |
| 4 | SPECK Pumpen Verkaufsgesellschaft GmbH | States manufacture in Germany and agrees wholesaler conditions through sales. Product data is offered through Open Datacheck. Covers the empty pool category. | A price file. The plant address separate from the sales office. A self-service portal. |
| 5 | Bresser GmbH | Business-only shop. Shipping cost and payment come from the customer account after the order is checked. | The share made by Bresser. A stable public stock page. A feed protocol. |
| 6 | VAUDE Sport GmbH & Co. KG | Dealer portal shows stock and accepts orders from specialist retailers in Germany, Austria, and Switzerland. Bags are made in Tettnang. | Reseller prices. A feed protocol. Apparel production. The portal is not open to every business. |
| 7 | Beurer GmbH | Five own plants and B2B conditions for entrepreneurs, with stated supply to retail. | Feed format. Medical-device lines are outside the usable scope. |
| 8 | Ritzenhoff Cristal GmbH | Glass manufacture in Marsberg and supply to industry customers, including a trade collection. | A portal, a price file, and a minimum order. |

### Adam Hall

The shop registration is limited to businesses and asks for a business licence. The general conditions apply to entrepreneurs and cover goods Adam Hall manufactures and goods it purchases. The pricing page says retailer registrations are checked, retailers receive a non-binding recommended price, and professional rental and installation customers buy directly. The North American shop, under a New Jersey address, states a 5,000 US dollar annual dealer volume and dropshipment rules. Those rules stay with that company. No German API, XML, CSV, or EDI feed was named.

### VAUDE

The dealer page still limits supply to specialist retailers in Germany, Austria, and Switzerland, with stock display and branch delivery. A separate portal address did not return readable terms in this pass. No current feed, price file, or dropshipping offer was found. The Tettnang factory page still covers bags and packs.

### BRESSER

The dealer shipping page says the shop calculates shipping from the customer account after reviewing the order, and uses the payment method stored there. A product URL that had shown an article number and a stock line later returned an error, so stock visibility stays unknown. No feed protocol was named.

### Kaemingk

The customer page says supply is only for commercial resale. Orders can be placed in a showroom, at a trade fair, or in the webshop. Your Kaemingk offers article data that complies with GS1 and EDI standards, downloaded from an order summary. That is not a documented live stock API. The minimum order amount was not published. Own manufacture stays unknown.

### Libri

The terms say Libri sells to retailers for resale. Ordering uses the retailer's system, the customer portal, or Libri's interfaces, after an account, a credit line, and a security. The trade pages document ONIX catalog data for more than 10 million records, Libri XML order files and a web-service availability check, and an hourly TXT Inventory Feed with EAN, selling price, purchase price, stock, and weight. The terms also define Direktversand to the retailer's end customer. Libri does not state that it prints the books. No file was downloaded.

## New candidates

| Id | Company | Mains | Manufacturer | Direct B2B |
| --- | --- | --- | --- | --- |
| sup-048 | Beurer GmbH | cat-27 | true | true |
| sup-049 | SPECK Pumpen Verkaufsgesellschaft GmbH | cat-40, cat-52 | true | true |
| sup-050 | Ritzenhoff Cristal GmbH | cat-50, prop-cat-56 | true | true |

Beurer states five own plants and sells to entrepreneurs. Part of the range is medical devices. Those lines are recorded and are not cleared. SPECK tells pool and building-services wholesalers that common series are made in Germany and that sales agrees the conditions. Ritzenhoff states glass manufacture in Marsberg, the Ritzenhoff Professional trade collection, and supply to beverage and glass-industry customers. The showroom also presents Maxwell & Williams.

## Coverage

50 candidates, all `PARTIALLY_VERIFIED`. Thirteen companies are both a manufacturer and a direct B2B supplier. The three new ones are Beurer, SPECK, and Ritzenhoff.

52 of 57 sourcing mains have at least one candidate. Five have none: jewelry, pharmacy, beverages, luxury, and marine. Flowers inside gifts still have no candidate.

## Next research

Flowers, pool equipment beyond pumps and filters, sports apparel with a stated factory, and hobby ranges beyond observation optics. Marine equipment only inside the existing approval limits. Jewelry, pharmacy, beverages, and luxury stay behind `HUMAN_APPROVAL.md`.
