# Buzzard Europe-27 and global supplier network

Phase 2 continuation, 30 November 2026, 19:25 Europe/Berlin. Phase 1 findings remain in the registry. This is not a new architecture and not a live connection.

Sales remain closed. PR #515 stays open. Nothing was deployed. No production database was written. No supplier account was created and no order was sent. No record is LIVE_CONNECTION_VERIFIED.

## Executive summary

- Active main categories: **50**. Retired codes bz.20, bz.25 and bz.26 stay out of the active list.
- Shop tree, unchanged: 53 / 345 / 1,469.
- Supplier records after the duplicate-group check: **36**.
- Categories with at least two independent operators: **13**.
- Categories with at least three: **7**.
- Categories with ten: **0**.
- EU-27 cells: **1,350**. Presence: NOT_VERIFIED 1329 , PARTIALLY_VERIFIED 19 , VERIFIED 2.
- Configured markets, unchanged: **42**. GCC and Egypt were not added.
- Documented technical channels, suppliers with at least one PUBLIC_DOCUMENTED capability: **19**.
- Records that need an account: **22**. A contract: **8**. A paid licence: **1** (Icecat Full, from phase 1).
- Verified server countries: **0**.
- Warehouse streets verified: **2** pickup counters, both Thommel. Two further warehouse cities are named without a street.
- Open research gaps: **20**.

## Count by main category

| Code | Name | Independent operators |
| --- | --- | ---: |
| `bz.01` | Automotive & Kfz | 4 |
| `bz.02` | Garten & Gartenbau | 1 |
| `bz.03` | Werkzeuge & Werkstatt | 4 |
| `bz.04` | Heimwerken, Bau & Konstruktion | 3 |
| `bz.05` | Haus & Haushalt | 0 |
| `bz.06` | Möbel & Wohnen | 1 |
| `bz.07` | Wohndekoration | 0 |
| `bz.08` | Heimtextilien | 0 |
| `bz.09` | Küche & Kochen | 1 |
| `bz.10` | Bad & Sanitär | 1 |
| `bz.11` | Reinigung & Hauspflege | 3 |
| `bz.12` | Elektronik & Unterhaltungselektronik | 2 |
| `bz.13` | Computer & IT | 3 |
| `bz.14` | Mobil & Telekommunikation | 0 |
| `bz.15` | Smart Home & Sicherheit | 1 |
| `bz.16` | Haushaltsgeräte | 1 |
| `bz.17` | Mode & Bekleidung | 1 |
| `bz.18` | Schuhe | 1 |
| `bz.19` | Taschen, Koffer & Accessoires | 0 |
| `bz.21` | Beauty & Kosmetik | 0 |
| `bz.22` | Körperpflege | 0 |
| `bz.23` | Gesundheit & Wellness | 0 |
| `bz.24` | Apotheke & Medizinprodukte | 2 |
| `bz.27` | Baby & Kinderzimmer | 0 |
| `bz.28` | Kinder & Schule | 1 |
| `bz.29` | Spielzeug & Spiele | 1 |
| `bz.30` | Sport & Fitness | 1 |
| `bz.31` | Outdoor, Camping & Abenteuer | 1 |
| `bz.32` | Hobby & Freizeit | 0 |
| `bz.33` | Musik & Musikinstrumente | 0 |
| `bz.34` | Bücher, Medien & Unterhaltung | 2 |
| `bz.35` | Büro, Schule & Schreibwaren | 1 |
| `bz.36` | Haustier & Tierpflege | 1 |
| `bz.37` | Landwirtschaft & Agrar | 2 |
| `bz.38` | Industrie & Gewerbebedarf | 4 |
| `bz.39` | Arbeitskleidung & Arbeitsschutz | 4 |
| `bz.40` | Reisen & Mobilität | 0 |
| `bz.41` | Geschenke, Blumen & Anlässe | 1 |
| `bz.42` | Kunsthandwerk, Nähen & DIY | 0 |
| `bz.43` | Beleuchtung & Lampen | 1 |
| `bz.44` | Heizung, Klima & Energie | 1 |
| `bz.45` | Pool, Spa & Wellness-Ausstattung | 0 |
| `bz.46` | Saisonale & Festtagsartikel | 0 |
| `bz.47` | Luxus, Sammlerstücke & Wertvolles | 0 |
| `bz.48` | Allgemeine Produkte & Marktplatz | 0 |
| `bz.51` | Tierfutter | 1 |
| `bz.52` | Fahrzeug & Mobilität | 2 |
| `bz.53` | Verpackung & Versand | 1 |
| `bz.49` | Fahrrad & E-Bike | 1 |
| `bz.50` | Erneuerbare Energie | 2 |

Operators and the evidence URLs are in `data/research/buzzard-supplier-registry.json`. The progress note is `docs/supplier-network/Buzzard-Category-Research-Progress.md`.

## What changed in phase 2

Würth, Hoffmann Group, BERNER Group and Hilti were added for tools and construction. BayWa Agrarhandel and AGRAVIS were added as separate agricultural operators. Bunzl, uvex, BERNER and Lyreco cover workwear or PPE to different degrees. Libri and Ravensburger cover books and, for Ravensburger, toys. ZEG covers bicycles. Krannich Solar covers photovoltaic wholesale. NOWEDA covers pharmacy wholesale for member pharmacies. SPORT 2000 is a sports buying group. nobilia is a kitchen manufacturer with a dealer extranet.

## Country findings

Local presence was marked only where a page gave a name and a place.

- Germany, pharmacy `bz.24`: NOWEDA headquarters in Essen. Twenty branches are claimed. Their streets were not copied, so the warehouse field stays unverified.
- Germany, security `bz.15`: Thommel publishes two pickup addresses.
- Germany, books `bz.34`: Libri names the Bad Hersfeld warehouse.
- Germany, bicycles `bz.49`: ZEG names the Cologne central warehouse.
- Germany, agriculture and garden: AGRAVIS headquarters city is Münster. BayWa Agrarhandel names five eastern and northern states.
- Italy, fashion and shoes: IDT S.p.A. registered office in Turin. Not described as a warehouse.
- Austria: Ravensburger's dealer portal accepts dealers seated in Austria. That is eligibility, not an Austrian warehouse.
- Luxembourg and Switzerland: NOWEDA mentions holdings. Switzerland also has a separate Ravensburger dealer portal. Neither is a warehouse.

Farnell `storeInfo.id` values remain API catalogue regions.

## Architecture reused

No engine was duplicated and no supplier adapter was added in code. The existing pieces stay the integration path:

- `server/lib/supplier/supplierRegistry.js`
- `server/lib/supplier/baseAdapter.js`
- `server/lib/supplier/normalizedModels.js`
- `server/lib/supplier/supplierSelectionEngine.js`
- `server/lib/commerce/pricingIntegration.js` (`quotePrice`)
- `server/lib/pusat/humanApproval.js`
- `server/lib/commerce/ab27Tax.js`
- `server/lib/salesMode.js`

`emptyProduct` already has sku, ean, gtin, name, brand, categoryId, description, images, price, currency, stock, availability, supplierId and raw. It does not have separate fields for manufacturer SKU, attributes, variants, dimensions, weight, documents, warehouse, shipping cost, VAT, delivery estimate or last synchronization time. Those stay documented and were not added to the code.

## Next phase

Open official pages for the categories still at zero or one, then download no feed and create no account until a later approved read-only sandbox. Icecat Open and the Farnell product search remain the first documented read paths. Inter Cars and TecDoc stay at authentication required.

