# Buzzard Europe-27 and global supplier network

Phase 8, 30 November 2026, 20:19 Europe/Berlin. A model number is not a GTIN. A brochure is not a trade catalogue. A reseller barcode was not copied.

Sales remain closed. PR #515 stays open.

## Counts

Phase 7 ended at 89 records, one retrieved catalogue and no GTIN. This phase parses that catalogue and two Victorinox catalogues.

- Supplier records: **90**
- New operator: S.K. Polymer, Thailand. Its file is a brochure.
- Categories with at least three: **36**. At least two: **50**. Exactly two: **14**. Ten: **0**.
- Product rows parsed: **10**. Rows with a GTIN: **2**.
- Shop mappings completed: **0**.
- EU cells unchanged: NOT_VERIFIED 1282, PARTIALLY_VERIFIED 13, VERIFIED 55.

## Parsed rows

| Code | Name | Identifier | GTIN | Source class |
| --- | --- | --- | --- | --- |
| 0.6221.26 | Classic SD Alox | MANUFACTURER_ITEM_NUMBER | PRINTED_IN_THE_2017_CATALOG | TRADE_CATALOG |
| 0.6223.942 | Classic SD Printed, navy camouflage | MANUFACTURER_ITEM_NUMBER | PRINTED_IN_THE_2020_SUPPLEMENT | TRADE_CATALOG |
| HPL808H | Classic rectangular container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL805 | Classic rectangular container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL809 | Rectangular airtight container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL806 | Classic rectangular container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL807 | Rectangular airtight container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL808 | Classic rectangular container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL816 | Rectangular airtight container | MANUFACTURER_ITEM_CODE | NOT_FOUND | TRADE_CATALOG |
| HPL810 and HPL811 | Classic rectangular containers printed on one shared line | SHARED_CATALOG_LINE | NOT_FOUND | TRADE_CATALOG |

HPL806 is printed as 135×102×52 mm on its own block and 136×102×52 mm in the set lines. Both figures are kept. HPL810 and HPL811 share one size line, so that size was not split.

The 2017 Victorinox catalogue prints 7611160040169 under item 0.6221.26. The 2020 supplement prints 7611160063199 in the row for 0.6223.942. Both check digits are valid. The current product pages confirm the item numbers and do not repeat the GTINs. Prices in the 2020 extract were not copied.

The 2026 LocknLock files were not downloaded.

## Count by main category

| Code | Name | Operators |
| --- | --- | ---: |
| `bz.01` | Automotive & Kfz | 4 |
| `bz.02` | Garten & Gartenbau | 3 |
| `bz.03` | Werkzeuge & Werkstatt | 8 |
| `bz.04` | Heimwerken, Bau & Konstruktion | 4 |
| `bz.05` | Haus & Haushalt | 3 |
| `bz.06` | Möbel & Wohnen | 3 |
| `bz.07` | Wohndekoration | 4 |
| `bz.08` | Heimtextilien | 2 |
| `bz.09` | Küche & Kochen | 14 |
| `bz.10` | Bad & Sanitär | 2 |
| `bz.11` | Reinigung & Hauspflege | 7 |
| `bz.12` | Elektronik & Unterhaltungselektronik | 3 |
| `bz.13` | Computer & IT | 4 |
| `bz.14` | Mobil & Telekommunikation | 2 |
| `bz.15` | Smart Home & Sicherheit | 3 |
| `bz.16` | Haushaltsgeräte | 9 |
| `bz.17` | Mode & Bekleidung | 3 |
| `bz.18` | Schuhe | 3 |
| `bz.19` | Taschen, Koffer & Accessoires | 4 |
| `bz.21` | Beauty & Kosmetik | 5 |
| `bz.22` | Körperpflege | 2 |
| `bz.23` | Gesundheit & Wellness | 4 |
| `bz.24` | Apotheke & Medizinprodukte | 4 |
| `bz.27` | Baby & Kinderzimmer | 3 |
| `bz.28` | Kinder & Schule | 2 |
| `bz.29` | Spielzeug & Spiele | 3 |
| `bz.30` | Sport & Fitness | 3 |
| `bz.31` | Outdoor, Camping & Abenteuer | 3 |
| `bz.32` | Hobby & Freizeit | 2 |
| `bz.33` | Musik & Musikinstrumente | 2 |
| `bz.34` | Bücher, Medien & Unterhaltung | 2 |
| `bz.35` | Büro, Schule & Schreibwaren | 3 |
| `bz.36` | Haustier & Tierpflege | 2 |
| `bz.37` | Landwirtschaft & Agrar | 2 |
| `bz.38` | Industrie & Gewerbebedarf | 4 |
| `bz.39` | Arbeitskleidung & Arbeitsschutz | 6 |
| `bz.40` | Reisen & Mobilität | 3 |
| `bz.41` | Geschenke, Blumen & Anlässe | 2 |
| `bz.42` | Kunsthandwerk, Nähen & DIY | 3 |
| `bz.43` | Beleuchtung & Lampen | 3 |
| `bz.44` | Heizung, Klima & Energie | 3 |
| `bz.45` | Pool, Spa & Wellness-Ausstattung | 3 |
| `bz.46` | Saisonale & Festtagsartikel | 2 |
| `bz.47` | Luxus, Sammlerstücke & Wertvolles | 3 |
| `bz.48` | Allgemeine Produkte & Marktplatz | 3 |
| `bz.51` | Tierfutter | 3 |
| `bz.52` | Fahrzeug & Mobilität | 2 |
| `bz.53` | Verpackung & Versand | 3 |
| `bz.49` | Fahrrad & E-Bike | 3 |
| `bz.50` | Erneuerbare Energie | 2 |

Exactly two operators: `bz.08`, `bz.10`, `bz.14`, `bz.22`, `bz.28`, `bz.32`, `bz.33`, `bz.34`, `bz.36`, `bz.37`, `bz.41`, `bz.46`, `bz.52`, `bz.50`.

