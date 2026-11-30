# Buzzard Europe-27 and global supplier network

Phase 4, 30 November 2026, 19:49 Europe/Berlin. Phase 1 to phase 3 evidence stays. No live connection was opened.

Sales remain closed. PR #515 stays open. Nothing was deployed. No account was created. No catalogue file was downloaded.

## Category-code reconciliation

The authoritative file `data/taxonomy/buzzard_master_50_main_categories.json` has 50 active categories. The phrase “bz.01 through bz.50” is not a contiguous list.

Retired and still excluded: `bz.20`, `bz.25`, `bz.26`.

Active codes that sit outside that phrase:

- `bz.51` Tierfutter, position 46
- `bz.52` Fahrzeug & Mobilität, position 47
- `bz.53` Verpackung & Versand, position 48

Positions 49 and 50 are `bz.49` Fahrrad & E-Bike and `bz.50` Erneuerbare Energie.

The research matrix already contained exactly these 50 codes and 1,350 EU cells. No row was removed. The taxonomy file was not edited. The shop tree was not edited and remains 53 / 345 / 1,469.

## Counts after reconciliation

Phase 3 baseline was 57 records. This phase adds Leifheit AG and verifies eight identities that previously lacked a legal form or an own-site address.

- Supplier records: **58**
- Categories with at least two operators: **36**
- Categories with at least three: **18**
- Categories with ten: **0**
- Categories with none: **1** (`bz.47`)
- Records with one operator: **13** (bz.06, bz.16, bz.18, bz.22, bz.28, bz.29, bz.30, bz.31, bz.33, bz.36, bz.40, bz.51, bz.49)
- Records with two operators: **18**
- EU-27 cells: **1,350**. Presence: NOT_VERIFIED 1,299, PARTIALLY_VERIFIED 19, VERIFIED 32.
- Configured markets: **42**. Unchanged.
- Verified server countries: **0**. APC-NCC discloses EU hosting without a country.

## Count by main category

| Code | Name | Independent operators |
| --- | --- | ---: |
| `bz.01` | Automotive & Kfz | 4 |
| `bz.02` | Garten & Gartenbau | 2 |
| `bz.03` | Werkzeuge & Werkstatt | 5 |
| `bz.04` | Heimwerken, Bau & Konstruktion | 4 |
| `bz.05` | Haus & Haushalt | 2 |
| `bz.06` | Möbel & Wohnen | 1 |
| `bz.07` | Wohndekoration | 4 |
| `bz.08` | Heimtextilien | 2 |
| `bz.09` | Küche & Kochen | 3 |
| `bz.10` | Bad & Sanitär | 2 |
| `bz.11` | Reinigung & Hauspflege | 6 |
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

## Identities verified on 30 November 2026

| Record | Legal entity | What is still unknown |
| --- | --- | --- |
| KOMSA | KOMSA GmbH, KOMSA Allee 1, 09232 Hartmannsdorf. HRB 38399. Formerly KOMSA AG. | Warehouse. aetka GmbH is a related company and is not a second supplier. |
| Wurm | G. Wurm GmbH + Co. KG, August-Horch-Straße 17, 51149 Köln. HRA 28161. | A warehouse separate from the showroom. Export countries. |
| Rayher | Rayher Hobby GmbH, Fockestrasse 15, 88471 Laupheim. HRB 640972. | Minimum order and any feed. |
| travelite | travelite GmbH + Co. KG, Merkurring 70-72, 22143 Hamburg. HRA 63382. | Warehouse. The 52 countries in its brochure are points of sale, not stock. |
| APC-NCC | APC-NCC Lederwaren GmbH, Im Weidig 18, 63785 Obernburg. HRB 13249. | Whether the seat is the stock room. Shop mail was still not fully live. |
| HARTMANN | PAUL HARTMANN AG, Paul-Hartmann-Straße 12, 89522 Heidenheim. HRB 661090. | Warehouse street. `shop.hartmann.info` is a hostname, not a server country. |
| Bauerfeind | Bauerfeind AG, Triebeser Straße 16, 07937 Zeulenroda-Triebes. HRB 206561. | Warehouse street. Fifteen subsidiaries are unnamed. |
| Fluidra | Fluidra Deutschland GmbH, Bauhofstr. 18D, 63762 Großostheim. HRB 3701. Own imprint. | Street of the Lauchhammer and Langenfeld pickup warehouses. |
| Leifheit | Leifheit AG, Leifheitstraße 1, 56377 Nassau. HRB 2857. Added in this phase. | Minimum order. Factory shops in Nassau and Zuzenhausen are consumer outlets. |

Wurm’s minimum order of 285 euro is the only newly confirmed minimum. Other minimums stay UNKNOWN.

## Catalogue levels

| Platform | Homepage | Official taxonomy docs | File retrieved | Product catalogue | Product-level map | Live |
| --- | --- | --- | --- | --- | --- | --- |
| BigBuy | Not used as a map | Yes, GET /rest/catalog/taxonomies.json | No | No | No | No |
| Qogita | Beauty and health only | Yes, categories filter and GTIN export | No | No | No | No |
| Icecat | Not a Buzzard map | Yes, CategoriesList.xml.gz, anonymous call documented as 401 | No | No | No | No |

No credential for these three platforms is present. None was created. The calls were not made.

## Architecture

No engine was edited. `emptyProduct` is unchanged. Commercial, compliance and final scores stay null. A technical score is not an approval, and company size is not a penalty.

The network is not complete. Luxury is empty. No category has ten operators. Nothing is LIVE_CONNECTION_VERIFIED.

