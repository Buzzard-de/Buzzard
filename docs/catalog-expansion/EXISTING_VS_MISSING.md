# Existing versus missing category infrastructure

This file records whether a catalog node exists in Buzzard. It does not claim that attributes, filters, or supplier feeds are implemented.

| Status | Meaning |
| --- | --- |
| YES | Live `cat-*` node. Its children are not only generic placeholders, and it is not the merchandising tree. |
| PARTIAL | Live id preserved. The node is generic, copied, merchandising, or a parent whose product children are still a proposal. |
| NO | `prop-*` node. Not in `data/buzzard_categories.json`. |

Per-node fields live on every object in `BUZZARD_MEGA_CATEGORY_CATALOG.json`: existing category id, implementation location, required technical work, supplier sourcing potential, proposed filters, integration readiness, and the unassigned supplier template.

Attribute schemas in `server/lib/pim/attributeSchema.js` are database-backed. This catalog does not open `server/data/buzzard.db`, so no attribute schema is marked implemented.

Navigation location for a live node is `data/buzzard_categories.json`, loaded by `lib/categories/source.ts`, at `/kategorie/{slug path}`. Visibility overlays and the separate KFZ and `bz.*` trees are not merged into these ids.

| Id | Live or proposed name | Main status | YES | PARTIAL | NO |
| --- | --- | --- | ---: | ---: | ---: |
| `cat-01` | Textil | YES | 59 | 20 | 223 |
| `cat-02` | Kosmetik & Körperpflege | YES | 30 | 20 | 139 |
| `cat-03` | Reinigung & Hauspflege | YES | 1 | 40 | 128 |
| `cat-04` | Büro, Schule & Schreibwaren | YES | 1 | 30 | 96 |
| `cat-05` | Automotive & Kfz | YES | 42 | 30 | 201 |
| `cat-06` | Haustier & Tierpflege | YES | 41 | 20 | 160 |
| `cat-07` | Garten & Gartenbau | YES | 30 | 30 | 171 |
| `cat-08` | Arbeitskleidung & Arbeitsschutz | YES | 8 | 45 | 162 |
| `cat-09` | Werkzeuge & Werkstatt | YES | 34 | 15 | 132 |
| `cat-10` | Haus & Haushalt | YES | 1 | 48 | 128 |
| `cat-11` | Möbel & Wohnen | YES | 1 | 35 | 112 |
| `cat-12` | Elektronik & Unterhaltungselektronik | YES | 29 | 15 | 117 |
| `cat-13` | Haushaltsgeräte | YES | 1 | 36 | 96 |
| `cat-14` | Sport & Outdoor | YES | 47 | 16 | 160 |
| `cat-15` | Schuhe | YES | 13 | 30 | 126 |
| `cat-16` | Taschen, Koffer & Accessoires | YES | 9 | 32 | 114 |
| `cat-17` | Baby & Kinderzimmer | YES | 10 | 35 | 136 |
| `cat-18` | Spielzeug & Spiele | YES | 1 | 35 | 112 |
| `cat-19` | Hobby & Freizeit | YES | 1 | 35 | 112 |
| `cat-20` | Landwirtschaft & Agrar | YES | 1 | 36 | 96 |
| `cat-21` | Heimwerken, Bau & Konstruktion | YES | 1 | 35 | 112 |
| `cat-22` | Beleuchtung & Lampen | YES | 25 | 15 | 108 |
| `cat-23` | Wasser, Heizung & Sanitär | YES | 7 | 30 | 111 |
| `cat-24` | Küche & Kochen | YES | 18 | 20 | 106 |
| `cat-25` | Lebensmittel & Supermarkt | YES | 1 | 35 | 112 |
| `cat-26` | Tierfutter | YES | 1 | 36 | 96 |
| `cat-27` | Gesundheit & Wellness | YES | 1 | 25 | 80 |
| `cat-28` | Industrie & Gewerbebedarf | YES | 1 | 35 | 112 |
| `cat-29` | Verpackung & Versand | YES | 1 | 35 | 112 |
| `cat-30` | Industrie & Gewerbebedarf | YES | 1 | 30 | 96 |
| `cat-31` | Smart Home & Sicherheit | YES | 7 | 25 | 95 |
| `cat-32` | Reisen & Mobilität | YES | 5 | 26 | 89 |
| `cat-33` | Outdoor, Camping & Abenteuer | YES | 1 | 30 | 96 |
| `cat-34` | Saisonale & Festtagsartikel | YES | 1 | 30 | 96 |
| `cat-35` | Wohndekoration | YES | 1 | 30 | 96 |
| `cat-36` | Mobil & Telekommunikation | YES | 1 | 30 | 96 |
| `cat-37` | Foto & Video | YES | 1 | 30 | 96 |
| `cat-38` | Computer & IT | YES | 1 | 30 | 96 |
| `cat-39` | Fahrzeug & Mobilität | YES | 1 | 25 | 80 |
| `cat-40` | Heizung, Klima & Energie | YES | 16 | 20 | 100 |
| `cat-41` | Allgemeine Produkte & Marktplatz | PARTIAL | 0 | 36 | 112 |
| `cat-42` | Heimtextilien | YES | 1 | 16 | 64 |
| `cat-43` | Schmuck & Uhren | YES | 1 | 16 | 64 |
| `cat-44` | Körperpflege | YES | 1 | 16 | 64 |
| `cat-45` | Apotheke & Medizinprodukte | YES | 1 | 16 | 64 |
| `cat-46` | Getränke | YES | 1 | 16 | 64 |
| `cat-47` | Kinder & Schule | YES | 1 | 16 | 64 |
| `cat-48` | Musik & Musikinstrumente | YES | 1 | 16 | 64 |
| `cat-49` | Bücher, Medien & Unterhaltung | YES | 1 | 16 | 64 |
| `cat-50` | Geschenke, Blumen & Anlässe | YES | 1 | 16 | 64 |
| `cat-51` | Kunsthandwerk, Nähen & DIY | YES | 1 | 16 | 64 |
| `cat-52` | Pool, Spa & Wellness-Ausstattung | YES | 1 | 16 | 64 |
| `cat-53` | Luxus, Sammlerstücke & Wertvolles | YES | 1 | 16 | 64 |
| `prop-cat-54` | Optical and eyewear | NO | 0 | 0 | 86 |
| `prop-cat-55` | Marine and boating | NO | 0 | 0 | 86 |
| `prop-cat-56` | HoReCa supplies | NO | 0 | 0 | 86 |
| `prop-cat-57` | Printing, labels, and retail supplies | NO | 0 | 0 | 69 |
| `prop-cat-58` | Laboratory supplies, non-medical | NO | 0 | 0 | 69 |
