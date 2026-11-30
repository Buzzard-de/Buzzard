# Buzzard Europe-27 and global supplier network

Phase 3 continuation, 30 November 2026, 19:40 Europe/Berlin. Phase 1 and phase 2 evidence stays in the registry. This is not a live connection and not a second architecture.

Sales remain closed. PR #515 stays open. Nothing was deployed. No production database was written. No supplier account was created and no order was sent. No record is LIVE_CONNECTION_VERIFIED.

## Executive summary

- Active main categories: **50**. Retired codes bz.20, bz.25 and bz.26 stay out.
- Shop tree, unchanged: 53 / 345 / 1,469.
- Supplier records: **57**.
- Categories with at least two independent operators: **35**.
- Categories with at least three: **18**.
- Categories with ten: **0**.
- Categories with none: **1** (`bz.47`).
- EU-27 cells: **1,350**. Presence: NOT_VERIFIED 1306, PARTIALLY_VERIFIED 19, VERIFIED 25.
- Configured markets, unchanged: **42**.
- Verified server countries: **0**.
- Open research gaps: **20**.

Size was not a filter. APC-NCC, KippersHobby, Wurm and Schardt are in the registry because they can fill a category, not because they are large.

## Count by main category

| Code | Name | Independent operators |
| --- | --- | ---: |
| `bz.01` | Automotive & Kfz | 4 |
| `bz.02` | Garten & Gartenbau | 2 |
| `bz.03` | Werkzeuge & Werkstatt | 5 |
| `bz.04` | Heimwerken, Bau & Konstruktion | 4 |
| `bz.05` | Haus & Haushalt | 1 |
| `bz.06` | Möbel & Wohnen | 1 |
| `bz.07` | Wohndekoration | 4 |
| `bz.08` | Heimtextilien | 2 |
| `bz.09` | Küche & Kochen | 3 |
| `bz.10` | Bad & Sanitär | 2 |
| `bz.11` | Reinigung & Hauspflege | 5 |
| `bz.12` | Elektronik & Unterhaltungselektronik | 3 |
| `bz.13` | Computer & IT | 4 |
| `bz.14` | Mobil & Telekommunikation | 2 |
| `bz.15` | Smart Home & Sicherheit | 2 |
| `bz.16` | Haushaltsgeräte | 1 |
| `bz.17` | Mode & Bekleidung | 3 |
| `bz.18` | Schuhe | 1 |
| `bz.19` | Taschen, Koffer & Accessoires | 2 |
| `bz.21` | Beauty & Kosmetik | 4 |
| `bz.22` | Körperpflege | 1 |
| `bz.23` | Gesundheit & Wellness | 4 |
| `bz.24` | Apotheke & Medizinprodukte | 4 |
| `bz.27` | Baby & Kinderzimmer | 3 |
| `bz.28` | Kinder & Schule | 1 |
| `bz.29` | Spielzeug & Spiele | 1 |
| `bz.30` | Sport & Fitness | 1 |
| `bz.31` | Outdoor, Camping & Abenteuer | 1 |
| `bz.32` | Hobby & Freizeit | 2 |
| `bz.33` | Musik & Musikinstrumente | 1 |
| `bz.34` | Bücher, Medien & Unterhaltung | 2 |
| `bz.35` | Büro, Schule & Schreibwaren | 3 |
| `bz.36` | Haustier & Tierpflege | 1 |
| `bz.37` | Landwirtschaft & Agrar | 2 |
| `bz.38` | Industrie & Gewerbebedarf | 4 |
| `bz.39` | Arbeitskleidung & Arbeitsschutz | 6 |
| `bz.40` | Reisen & Mobilität | 1 |
| `bz.41` | Geschenke, Blumen & Anlässe | 2 |
| `bz.42` | Kunsthandwerk, Nähen & DIY | 2 |
| `bz.43` | Beleuchtung & Lampen | 2 |
| `bz.44` | Heizung, Klima & Energie | 2 |
| `bz.45` | Pool, Spa & Wellness-Ausstattung | 3 |
| `bz.46` | Saisonale & Festtagsartikel | 2 |
| `bz.47` | Luxus, Sammlerstücke & Wertvolles | 0 |
| `bz.48` | Allgemeine Produkte & Marktplatz | 3 |
| `bz.51` | Tierfutter | 1 |
| `bz.52` | Fahrzeug & Mobilität | 2 |
| `bz.53` | Verpackung & Versand | 2 |
| `bz.49` | Fahrrad & E-Bike | 1 |
| `bz.50` | Erneuerbare Energie | 2 |

## Catalogue mapping

- Qogita is mapped to beauty and health because the homepage says so. The category list and the GTIN export were not downloaded.
- BigBuy's taxonomy call is documented. The tree was not downloaded. One sample name in the public guide was not used as a mapping.
- Icecat's category file is documented. The manual says a request without credentials returns 401. The Notebooks example was not used as a mapping.
- Ankorstore, Orderchamp and Unite are mapped from the departments named on their own pages. Their product files were not downloaded. Food departments were not mapped onto retired codes.

## Compliance

Medical products from HARTMANN and Bauerfeind, cosmetics from the beauty platforms, children's furniture from Schardt, and pool equipment from BEHNCKE and Speck are not cleared for every EU country. Certificates and professional-buyer rules were not checked per SKU. The VAT snapshot in the repository was not changed.

## Architecture reused

No engine was duplicated. Future adapters still implement `BaseSupplierAdapter`. Selection still refuses a stock purchase without a customer order. `quotePrice` and the sales lock were not edited.

`emptyProduct` already has sku, ean, gtin, name, brand, categoryId, description, images, price, currency, stock, availability, supplierId and raw. It does not have separate fields for manufacturer SKU, attributes, variants, dimensions, weight, documents, warehouse, shipping cost, VAT, delivery estimate, data source or last synchronization time. Those can sit in `raw` until a migration note exists. They were not added to the code.

## Next phase

Open the operator's own page where this pass used a dealer list or left the legal form blank. Download no catalogue and create no account until a later approved read-only test. Luxury remains empty on purpose.

The network is not complete. None of the 50 categories has ten sourced operators. One category has none.

