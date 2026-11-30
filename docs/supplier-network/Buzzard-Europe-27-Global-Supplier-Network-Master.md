# Buzzard Europe-27 and global supplier network

Researched 30 November 2026 (Europe/Berlin). Research and architecture only.

Sales remain closed. PR #515 stays open. Nothing was deployed. No production database was written. No supplier account was created and no supplier order was sent. No supplier in this package is `LIVE_CONNECTION_VERIFIED`.

## Executive summary

- Authoritative main categories: **50** (`data/taxonomy/buzzard_master_50_main_categories.json`).
- Shop tree: **53** level-1, **345** level-2, **1469** level-3 nodes.
- Supplier candidates researched from official or named sources: **13**.
- Main categories with two or more independent candidates: **3**.
- Main categories meeting the floor of three: **2**.
- Main categories with ten verified candidates: **0**.
- EU member states in the coverage matrix: **27**.
- Markets in `data/buzzard_europe_countries.json`: **42**.
- GCC and Egypt: **not in that file**, and not added.
- Documented connectivity: **12** of 13 candidates. Eleven are supplier APIs or file feeds (TecDoc, Inter Cars, Icecat, TD SYNNEX, Ingram Micro, ALSO, Farnell, Conrad seller, BigBuy, Qogita, ETIM). GS1 GDSN is a public message standard. LKQ has no verified public API in this pass.
- Account, contract or a paid licence is required before use for **12** candidates. The GDSN PDF itself is public; joining a data pool still requires an account. LKQ's access state is UNKNOWN.
- Server countries publicly verified: **0**.
- Operating warehouse addresses publicly verified: **0**.
- Research gaps recorded: **24**.

## Category tree

The master list is the authority. The shop tree and the mapping drift are in `docs/supplier-network/Buzzard-Category-Inventory.md`.

| Code | Slug | Name | Independent candidates | Status |
| --- | --- | --- | ---: | --- |
| `bz.01` | `automotive-kfz` | Automotive & Kfz | 3 | PARTIAL_MINIMUM_OF_3_MET |
| `bz.02` | `garten-gartenbau` | Garten & Gartenbau | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.03` | `werkzeuge-werkstatt` | Werkzeuge & Werkstatt | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.04` | `heimwerken-bau-konstruktion` | Heimwerken, Bau & Konstruktion | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.05` | `haus-haushalt` | Haus & Haushalt | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.06` | `moebel-wohnen` | Möbel & Wohnen | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.07` | `wohndekoration` | Wohndekoration | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.08` | `heimtextilien` | Heimtextilien | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.09` | `kueche-kochen` | Küche & Kochen | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.10` | `bad-sanitaer` | Bad & Sanitär | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.11` | `reinigung-hauspflege` | Reinigung & Hauspflege | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.12` | `elektronik-unterhaltungselektronik` | Elektronik & Unterhaltungselektronik | 2 | BELOW_MINIMUM |
| `bz.13` | `computer-it` | Computer & IT | 3 | PARTIAL_MINIMUM_OF_3_MET |
| `bz.14` | `mobil-telekommunikation` | Mobil & Telekommunikation | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.15` | `smart-home-sicherheit` | Smart Home & Sicherheit | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.16` | `haushaltsgeraete` | Haushaltsgeräte | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.17` | `mode-bekleidung` | Mode & Bekleidung | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.18` | `schuhe` | Schuhe | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.19` | `taschen-koffer-accessoires` | Taschen, Koffer & Accessoires | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.21` | `beauty-kosmetik` | Beauty & Kosmetik | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.22` | `koerperpflege` | Körperpflege | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.23` | `gesundheit-wellness` | Gesundheit & Wellness | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.24` | `apotheke-medizinprodukte` | Apotheke & Medizinprodukte | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.27` | `baby-kinderzimmer` | Baby & Kinderzimmer | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.28` | `kinder-schule` | Kinder & Schule | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.29` | `spielzeug-spiele` | Spielzeug & Spiele | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.30` | `sport-fitness` | Sport & Fitness | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.31` | `outdoor-camping-abenteuer` | Outdoor, Camping & Abenteuer | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.32` | `hobby-freizeit` | Hobby & Freizeit | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.33` | `musik-musikinstrumente` | Musik & Musikinstrumente | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.34` | `buecher-medien-unterhaltung` | Bücher, Medien & Unterhaltung | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.35` | `buero-schule-schreibwaren` | Büro, Schule & Schreibwaren | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.36` | `haustier-tierpflege` | Haustier & Tierpflege | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.37` | `landwirtschaft-agrar` | Landwirtschaft & Agrar | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.38` | `industrie-gewerbebedarf` | Industrie & Gewerbebedarf | 1 | BELOW_MINIMUM |
| `bz.39` | `arbeitskleidung-arbeitsschutz` | Arbeitskleidung & Arbeitsschutz | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.40` | `reisen-mobilitaet` | Reisen & Mobilität | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.41` | `geschenke-blumen-anlaesse` | Geschenke, Blumen & Anlässe | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.42` | `kunsthandwerk-naehen-diy` | Kunsthandwerk, Nähen & DIY | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.43` | `beleuchtung-lampen` | Beleuchtung & Lampen | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.44` | `heizung-klima-energie` | Heizung, Klima & Energie | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.45` | `pool-spa-wellness-ausstattung` | Pool, Spa & Wellness-Ausstattung | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.46` | `saisonale-festtagsartikel` | Saisonale & Festtagsartikel | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.47` | `luxus-sammlerstuecke-wertvolles` | Luxus, Sammlerstücke & Wertvolles | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.48` | `allgemeine-produkte-marktplatz` | Allgemeine Produkte & Marktplatz | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.51` | `tierfutter` | Tierfutter | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.52` | `fahrzeug-mobilitaet` | Fahrzeug & Mobilität | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.53` | `verpackung-versand` | Verpackung & Versand | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.49` | `fahrrad-e-bike` | Fahrrad & E-Bike | 0 | NOT_ADEQUATELY_RESEARCHED |
| `bz.50` | `erneuerbare-energie` | Erneuerbare Energie | 0 | NOT_ADEQUATELY_RESEARCHED |

## Category findings

### bz.01 Automotive & Kfz

Slug `automotive-kfz`. Status `PARTIAL_MINIMUM_OF_3_MET`. Independent candidates counted toward the floor of three: 3.

- **tecalliance-tecdoc** — catalogue-data-provider, priority A, role catalogue, confidence HIGH, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official vehicle and parts catalogue documentation exists. This is a data source, not a parts warehouse.
- **inter-cars** — distributor, priority A, role distributor, confidence HIGH, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official customer API and CSV documentation for an automotive distributor. Access requires an Inter Cars customer activation.
- **lkq-europe** — distributor, priority C, role distributor, confidence MEDIUM, integration `RESEARCH_ONLY`.
  - Independent automotive distributor identity is supported by a UK trade catalogue and an integrator case study. Official API documentation was not verified.

Inter Cars is one distributor. TecDoc is one catalogue. LKQ is a third operator, with weaker public evidence. Ten automotive candidates were not verified. PartsLink24 and Autodoc were not added from third-party scraper pages.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.02 Garten & Gartenbau

Slug `garten-gartenbau`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.03 Werkzeuge & Werkstatt

Slug `werkzeuge-werkstatt`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.04 Heimwerken, Bau & Konstruktion

Slug `heimwerken-bau-konstruktion`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

- **etim** — classification-standard, priority B, role classification, confidence MEDIUM, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official classification API. ETIM does not sell products.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.05 Haus & Haushalt

Slug `haus-haushalt`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.06 Möbel & Wohnen

Slug `moebel-wohnen`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.07 Wohndekoration

Slug `wohndekoration`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.08 Heimtextilien

Slug `heimtextilien`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.09 Küche & Kochen

Slug `kueche-kochen`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.10 Bad & Sanitär

Slug `bad-sanitaer`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.11 Reinigung & Hauspflege

Slug `reinigung-hauspflege`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.12 Elektronik & Unterhaltungselektronik

Slug `elektronik-unterhaltungselektronik`. Status `BELOW_MINIMUM`. Independent candidates counted toward the floor of three: 2.

- **farnell-element14** — distributor, priority A, role electronic-components, confidence MEDIUM, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official REST product-search API for electronic components, with a documented per-country storeInfo.id list.
- **conrad-seller-mirakl** — b2b-marketplace, priority B, role marketplace-seller-api, confidence MEDIUM, integration `DOCUMENTED`.
  - Official seller API exists for merchants uploading offers to Conrad. It is not a buyer purchasing API.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.13 Computer & IT

Slug `computer-it`. Status `PARTIAL_MINIMUM_OF_3_MET`. Independent candidates counted toward the floor of three: 3.

- **td-synnex-eu** — distributor, priority A, role distributor, confidence MEDIUM, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official European reseller catalogue API documents product search, stock and price flags.
- **ingram-micro** — distributor, priority A, role distributor, confidence MEDIUM, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official reseller API overview documents a product catalogue with price, availability and a sandbox.
- **also** — distributor, priority A, role distributor, confidence HIGH, integration `SUPPLIER_CONTRACT_REQUIRED`.
  - Official ICT product-data terms document an FTP file of product and price data for resellers.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.14 Mobil & Telekommunikation

Slug `mobil-telekommunikation`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.15 Smart Home & Sicherheit

Slug `smart-home-sicherheit`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.16 Haushaltsgeräte

Slug `haushaltsgeraete`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.17 Mode & Bekleidung

Slug `mode-bekleidung`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.18 Schuhe

Slug `schuhe`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.19 Taschen, Koffer & Accessoires

Slug `taschen-koffer-accessoires`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.21 Beauty & Kosmetik

Slug `beauty-kosmetik`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.22 Körperpflege

Slug `koerperpflege`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.23 Gesundheit & Wellness

Slug `gesundheit-wellness`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.24 Apotheke & Medizinprodukte

Slug `apotheke-medizinprodukte`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.27 Baby & Kinderzimmer

Slug `baby-kinderzimmer`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.28 Kinder & Schule

Slug `kinder-schule`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.29 Spielzeug & Spiele

Slug `spielzeug-spiele`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.30 Sport & Fitness

Slug `sport-fitness`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.31 Outdoor, Camping & Abenteuer

Slug `outdoor-camping-abenteuer`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.32 Hobby & Freizeit

Slug `hobby-freizeit`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.33 Musik & Musikinstrumente

Slug `musik-musikinstrumente`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.34 Bücher, Medien & Unterhaltung

Slug `buecher-medien-unterhaltung`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.35 Büro, Schule & Schreibwaren

Slug `buero-schule-schreibwaren`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.36 Haustier & Tierpflege

Slug `haustier-tierpflege`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.37 Landwirtschaft & Agrar

Slug `landwirtschaft-agrar`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.38 Industrie & Gewerbebedarf

Slug `industrie-gewerbebedarf`. Status `BELOW_MINIMUM`. Independent candidates counted toward the floor of three: 1.

- **farnell-element14** — distributor, priority A, role electronic-components, confidence MEDIUM, integration `SUPPLIER_AUTHENTICATION_REQUIRED`.
  - Official REST product-search API for electronic components, with a documented per-country storeInfo.id list.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.39 Arbeitskleidung & Arbeitsschutz

Slug `arbeitskleidung-arbeitsschutz`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.40 Reisen & Mobilität

Slug `reisen-mobilitaet`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.41 Geschenke, Blumen & Anlässe

Slug `geschenke-blumen-anlaesse`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.42 Kunsthandwerk, Nähen & DIY

Slug `kunsthandwerk-naehen-diy`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.43 Beleuchtung & Lampen

Slug `beleuchtung-lampen`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.44 Heizung, Klima & Energie

Slug `heizung-klima-energie`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.45 Pool, Spa & Wellness-Ausstattung

Slug `pool-spa-wellness-ausstattung`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.46 Saisonale & Festtagsartikel

Slug `saisonale-festtagsartikel`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.47 Luxus, Sammlerstücke & Wertvolles

Slug `luxus-sammlerstuecke-wertvolles`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.48 Allgemeine Produkte & Marktplatz

Slug `allgemeine-produkte-marktplatz`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.51 Tierfutter

Slug `tierfutter`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.52 Fahrzeug & Mobilität

Slug `fahrzeug-mobilitaet`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.53 Verpackung & Versand

Slug `verpackung-versand`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.49 Fahrrad & E-Bike

Slug `fahrrad-e-bike`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

### bz.50 Erneuerbare Energie

Slug `erneuerbare-energie`. Status `NOT_ADEQUATELY_RESEARCHED`. Independent candidates counted toward the floor of three: 0.

No goods supplier was verified for this category in this pass. Icecat, BigBuy and Qogita might overlap after their brand or taxonomy lists are downloaded. They are not counted here.

Country cells for this category are `NOT_VERIFIED` in `data/research/buzzard-supplier-country-coverage.json`.

## Cross-cutting sources

These were researched and intentionally left off the per-category minimum:

- **Icecat** publishes Open and Full product-content APIs. The brand list was not downloaded.
- **BigBuy** publishes a dropshipping REST API at `https://api.bigbuy.eu`. Taxonomies were not downloaded. An Ecommerce pack is required. No order was sent.
- **Qogita** publishes a buyer API for multi-supplier offers, orders, tracking and invoices. Category codes were not listed.
- **GS1 GDSN** is the GTIN master-data standard. It is not a wholesaler.
- **ETIM** is a classification API. The GDSN announcement supports a construction-data link to `bz.04`. ETIM does not ship goods.

## Country coverage

EU-27 codes follow `server/lib/commerce/ab27Tax.js`: AT, BE, BG, CY, CZ, DE, DK, EE, EL, ES, FI, FR, HR, HU, IE, IT, LT, LU, LV, MT, NL, PL, PT, RO, SE, SI, SK. Greece is `EL` in that file and `GR` in the storefront country file. Standard VAT percentages are the snapshot dated 22 October 2026 in code, sourced from the European Commission VAT rates page. The code marks filing as not live.

Every EU-27 and category pair is `NOT_VERIFIED` for local presence. Where a Farnell `storeInfo.id` matches the country, the cell records an API storefront parameter only.

The storefront file contains 42 markets. Non-EU codes in that file stay in the coverage file and were not given local distributors, apart from Farnell storefront ids for the codes that appear there (GB, CH, NO, TR).

A supplier that can ship to Germany is not recorded as having a French warehouse, a French company, a French API or French stock.

## Technical capabilities

Details are in `docs/supplier-network/Buzzard-API-XML-CSV-EDI-Directory.md` and `data/research/buzzard-supplier-technical-capabilities.json`.

Documented read or exchange channels include TecDoc China OneDB REST, Inter Cars CSV and catalogue route, Icecat XML and JSON, TD SYNNEX EU catalogue, Ingram Micro catalogue overview, ALSO FTP, Farnell REST, Conrad seller Mirakl, BigBuy REST, Qogita REST/CSV, ETIM REST, and the GS1 GDSN standard.

## Scores and priority

Only the API/feed dimension has a number, and each number has evidence and a limitation. Product range, reliability, stock accuracy, shipping and commercial terms were not scored.

Priority A means a documented strategic research candidate: TecDoc, Inter Cars, Icecat, TD SYNNEX, Ingram Micro, ALSO, Farnell. Priority B means a documented alternative or a standard: Conrad's seller API, BigBuy, Qogita, ETIM, GS1. Priority C means LKQ, because the public API evidence was not sufficient. No supplier is on a live connection.

## Architecture

The integration roadmap names the existing registry, adapter, normalization, selection, pricing, approval, exception and tax code. Provider-specific logic stays in an adapter. The selection engine already refuses pre-buy stock and does not submit a live order.

## Limitations

24 gaps are listed in `docs/supplier-network/Buzzard-Supplier-Research-Gaps.md`. The short version: this package is a sourced foundation, and it is not yet a Europe-wide multi-supplier network.

