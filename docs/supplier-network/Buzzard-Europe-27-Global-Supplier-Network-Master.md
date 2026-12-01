# Buzzard Europe-27 and global supplier network

Phase 30, 01 December 2026, 19:46 Europe/Berlin. Phase 8 counts are kept below. A model number is not a GTIN. A brochure is not a trade catalogue. A reseller barcode was not copied.

Sales remain closed. PR #515 stays open.

## Counts

Phase 7 ended at 89 records, one retrieved catalogue and no GTIN. This phase parses that catalogue and two Victorinox catalogues.

- Supplier records: **90**
- New operator: S.K. Polymer, Thailand. Its file is a brochure.
- Categories with at least three: **36**. At least two: **50**. Exactly two: **14**. Ten: **0**.
- Product rows parsed in Phase 8: **10**. Rows with a GTIN in Phase 8: **2**.
- Shop mappings completed in Phase 8: **0**. Phase 9 changes these three figures. See the Phase 9 section.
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

Phase 8 left HPL806 as both 135×102×52 mm and 136×102×52 mm, and left HPL810 with HPL811 on one line. Phase 9 resolves those points below.

The 2017 Victorinox catalogue prints 7611160040169 under item 0.6221.26. The 2020 supplement prints 7611160063199 in the row for 0.6223.942. Both check digits are valid. The current product pages confirm the item numbers and do not repeat the GTINs. Prices in the 2020 extract were not copied.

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



## Phase 9 addition — 30 November 2026, 20:31 Europe/Berlin

The public catalogue index links three 2026 PDFs. All three files were opened.

- Container, `2026_CT.pdf`, 266 pages. Cookware, `2026_CW.pdf`, 27 pages. Beverageware, `2026_BW.pdf`, 87 pages. Beverageware was not turned into rows.
- The 2021 container PDF, 86 pages, was also opened.
- Supplier records stay **90**. No new operator. EU cells stay NOT_VERIFIED 1282, PARTIALLY_VERIFIED 13, VERIFIED 55.
- Product rows: **33**. Catalogue GTINs: **3**. Shop second level mapped: **30**. Shop third level mapped: **0**.

HPL806 standalone size is 135×102×52 mm in the 2021 item block, the 2022 item block and a consecutive 2026 block. The 136×102×52 mm figure remains only on set lines and is not the product size.

HPL810 and HPL811 are separate products. HPL810 is 360 ml, 151×108×45 mm. HPL811 is 600 ml, 151×108×69 mm. The old shared line is retired. A 1.3 L token that the 2026 extractor placed beside HPL810 was rejected.

Victorinox item 0.6203, Classic, 7 functions, has catalogue GTIN 7611160000453 on the same 2017 line. The check digit is valid. The current page confirms the item number and does not print the GTIN. The 2026 corporate-gifts file repeats 0.6221.26 and does not repeat either stored GTIN. A 100-piece line in that file is a scale-personalisation cell, not a general wholesale minimum.

Food containers map to master bz.09 and shop `cat-24-03` Aufbewahrung Behälter. Suit SAGE cookware maps to shop `cat-24-01` Topf & Pfannen. Third-level shop nodes stay unmapped. Pocket knives stay shop-unmapped. JAKO's FCA term was not changed. No supplier was approved.


## Phase 10 addition — 30 November 2026, 20:43 Europe/Berlin

Eleven operators were added from pages those companies publish. A brand name is not a supplier. No GTIN was added. Product rows stay at 33. Shop mappings stay at 30 second-level and 0 third-level.

- Suppliers: **101**. At least three operators: **38**. Exactly two: **12**. Categories at ten or more: **2**.
- EU presence after the legal-entity updates: {'NOT_VERIFIED': 1261, 'VERIFIED': 78, 'PARTIALLY_VERIFIED': 11}. A legal street is not a warehouse.
- Wholesalers: Kramp and GRANIT / Wilhelm Fricke SE. Sales evidence is a dealer or trade shop, not an opened account.
- Tyre manufacturers: Continental Reifen Deutschland GmbH, Michelin, Bridgestone Europe NV/SA, Goodyear Germany GmbH, Balkrishna Industries (BKT), and Yokohama TWS for Mitas and Trelleborg agricultural tyres.
- Parts manufacturers: Robert Bosch GmbH, ZF Friedrichshafen AG, MANN+HUMMEL GmbH.
- Kramp documents EDI. No call was made. BigBuy, Qogita and Icecat remain without credentials.

John Deere, Fendt, Massey Ferguson, New Holland, CLAAS and the other example brands were not given records, because their own pages were not opened in this pass.


## Phase 11 addition — 30 November 2026, 20:53 Europe/Berlin

Twelve operators and 19 brand records were added from official pages. A brand is not an extra supplier. Product rows stay at 33. Catalogue GTINs stay at 3. Shop mappings stay at 30 second-level and 0 third-level.

- Suppliers: **113**. Brands in the new brand list: **19**. At least three operators: **41**. Exactly two: **9**. Categories at ten or more: **3**.
- EU presence: {'NOT_VERIFIED': 1257, 'VERIFIED': 82, 'PARTIALLY_VERIFIED': 11}. New marks are legal entities. Nokian's factory wording was not stored as a verified warehouse.
- Cosmetics and personal care: Beiersdorf (NIVEA), L'Oréal, Weleda, and Henkel haircare.
- Cleaning: Henkel laundry brands and Kärcher equipment.
- Footwear and textiles: adidas as brand owner, Birkenstock Europe GmbH as the shop operator. No Nike wholesale channel was opened.
- Agriculture: CLAAS and John Deere as machinery brand owners. They are not spare-parts wholesalers. Kramp and GRANIT remain the parts wholesalers.
- Tyres: Nokian Tyres plc. No size row was extracted.
- Bathroom and writing: Hansgrohe and Faber-Castell.
- Categories with no new brand or supplier this phase: 37.

Fendt, Massey Ferguson, New Holland, Case IH, Deutz-Fahr, Kubota and Valtra were not given records.


## Phase 12 addition — 30 November 2026, 21:00 Europe/Berlin

Eight commercial operators were added: Dibella, Herweck, Bepco, Kolibri 360, Hunter International, IBC SOLAR, MUSIK MEYER and BOLTZE. Supplier records moved from 113 to 121. Brand records moved from 19 to 27. Categories with at least three operators moved from 41 to 49. bz.28 remains the only category with exactly two. Categories with at least ten moved from 3 to 4 because bz.37 reached 10.

Dibella's 2025 catalogue contributed four readable bed-linen names and no article number or GTIN. The catalogue was not fully parsed. Three Faber-Castell Grip 2001 item numbers came from official product pages. A reseller EAN was seen and not stored. Product rows moved from 33 to 40. Catalogue GTINs stay at 3. Shop second-level mappings stay at 30. Third-level mappings stay at 0.

Bepco supplies independent replacement parts it describes as suitable for John Deere, CLAAS, Fendt, Massey Ferguson, New Holland, Case IH, Valtra, Landini and McCormick. That wording is not an authorization. Deutz-Fahr appeared only in a 2013 guide and was not recorded as a current claim. Kubota was not on the current page. No tyre size, load index, speed index or tyre GTIN was extracted.

EU-27 cells stay at 1,350. Presence is 1,253 not verified, 10 partially verified and 87 verified. The previous phase was 1,257, 11 and 82. Warehouse-verified cells stay at zero. Live connections stay at zero. Sales remain closed.


## Phase 13 addition — 30 November 2026, 21:18 Europe/Berlin

Lyreco and Pelikan Vertriebsgesellschaft were added. bz.28 now has at least three operators. Four griffix lines carry catalogue GTINs. Two Nokian Hakkapeliitta 01 sizes were taken from the official size table and have no GTIN. Dibella bed linen maps to shop level 2 Bettwäsche. Faber-Castell pencils map to shop level 2 Schreibwaren. The winter-tyre rows map to shop level 3. AGCO Corporation is the recorded owner of Fendt, Massey Ferguson and Valtra. SDF S.p.A. is the recorded owner of Deutz-Fahr. Kubota Corporation is the recorded owner of Kubota. No tractor part number was extracted. EU presence: 1253 not verified, 10 partial, 87 verified. Warehouse-verified cells stay at zero.


## Phase 14 addition — 30 November 2026, 21:25 Europe/Berlin

No new supplier ID. Case IH's German parts catalogue is published by CNH Industrial Deutschland GmbH, HRB 100407, VAT DE145763447. Landini and McCormick are named by Argo Tractors S.p.A., Via Giacomo Matteotti 7, Fabbrico, VAT 02291970354. Bepco stays independent aftermarket. One Continental EPREL record was stored. Two Pelikan Ineo lines were read and not stored, because the item number sits after the next barcode. Product rows 47. Catalogue GTINs 8. EU cells unchanged: 1,253 not verified, 10 partial, 87 verified. Warehouse-verified cells stay at zero.


## Phase 15 addition — 30 November 2026, 21:31 Europe/Berlin

Six official tyre size rows were stored from EPREL information sheets: Michelin Primacy 4, Bridgestone Turanza T005, Goodyear EfficientGrip, Goodyear KMAX T, Continental Regional-Traffic HTR2+, and Nokian Tyres Powerproof 2. No GTIN was printed on those sheets. Registration numbers were not stored as article numbers. The Goodyear sheets name Goodyear S.A. Innovation Center, which was not merged with Goodyear Germany GmbH. A Nokian page that names Kumho as supplier was not used. Product rows 53. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 16 addition — 30 November 2026, 21:36 Europe/Berlin

Three product rows were stored. BKT Agrimax Elos 420/85 R 28 uses the printed US code 94040810 and load index 139 A8/B. Mitas HC 2000 VF 420/85 R 28 uses service description 151 D from the 2023 US databook. John Deere part BL16933 is an LED high-beam headlight for 6M and 6R tractors. No GTIN was printed. Trelleborg still has no size row. CLAAS Parts Doc is named in a public brochure and was not opened. Bepco stays independent aftermarket. Product rows 56. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 17 addition — 30 November 2026, 21:41 Europe/Berlin

One Trelleborg TM1000 High Power size was stored: IF 900/60R42, load index 180, speed symbol D. The 2013 official range list prints no GTIN and no article number. The magazine publisher, Trelleborg Wheel Systems España S.A. in Barcelona, was not merged with Yokohama TWS Czech Republic a.s. The German Fendt parts page confirms that AGCO Parts Books needs a sales-partner login. It states 12 months warranty on original parts and their installation. Fendt24 names a central warehouse and gives no street. No Fendt part number was extracted. Bepco stays independent aftermarket. Product rows 57. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 18 addition — 30 November 2026, 21:47 Europe/Berlin

The six remaining TM1000 High Power sizes from the 2013 range line were stored: IF 600/70R30 159D, IF 650/60R34 159D, IF 650/65R34 161D, IF 710/60R34 164D, IF 710/70R42 179D and IF 710/75R42 176D. None has an article number or a GTIN. Together with IF 900/60R42 180D, that is the whole printed line. It is not a full catalogue. The forestry and TH400 lists in the same magazine were not stored. No new tractor part number was found. Fendt Parts Books still needs partner access. Product rows 63. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 19 addition — 30 November 2026, 21:52 Europe/Berlin

Two CLAAS Parts Shop articles were read in public: Zusatzgewicht 00 2157 209 2 and AGRISHIFT SYN FE 75W-90 00 0560 576 1. Neither page prints a machine, a GTIN or a price. Parts Doc was not opened. John Deere parts BL16934 and BL17006 were taken from the same public LED page as BL16933. Seven TH400 sizes were stored from the Trelleborg visual folder where the service description agrees or is not contradicted. Sizes 480/80R26 and 400/70R24 were left out because the brochure prints two different service descriptions. Product rows 74. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 20 addition — 30 November 2026, 21:57 Europe/Berlin

Four genuine John Deere part numbers were stored from the public series-5 electronics page: BSJ10638, BSJ10478, BSJ10516 and RE573609. BSJ10640 was left out because the page prints two different model lists for it. Two more CLAAS Parts Shop articles were read without a login: Frontgewicht 00 2152 871 1, concrete, 650 kg, and COATEX 1400-2200-16µ, article 00 0148 065 0. Neither page prints a machine or a GTIN. Parts Doc was not opened. No new tyre row was added. Product rows 80. Catalogue GTINs 8. EU cells unchanged. Warehouse-verified cells stay at zero.


## Phase 21 addition — 01 December 2026, 18:50 Europe/Berlin

Four manufacturers were added from their own pages: KNIPEX-Werk C. Gustav Putsch KG in Wuppertal, Paulmann Licht GmbH in Springe, Deuter Sport GmbH in Gersthofen, and STAEDTLER SE in Nuremberg. Supplier records are 126. Brand records are 35. No product row and no GTIN were added. Named group companies were not registered. EU cells stay 1,253 / 10 / 87. Warehouse-verified cells stay at zero.


## Phase 22 addition — 01 December 2026, 19:05 Europe/Berlin

Lindner in Kundl, Zetor in Brno and Antonio Carraro in Campodarsego were added from their own pages. SAME, Lamborghini Trattori, Hürlimann and Grégoire are named on the SDF brands page and have no supplier ID. The ZETOR MAJOR page names MAJOR HS 80 and a 75.3 HP four-cylinder core. No tractor part number was stored. KNIPEX article 87 01 250 and Paulmann article 94471 were stored. No GTIN was added. The Italy agricultural cell is now a legal-entity record. Warehouse-verified cells stay at zero. EU presence counts: NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88.


## Phase 23 addition — 01 December 2026, 19:15 Europe/Berlin

Yanmar Europe B.V. in Almere was added as a Japanese-origin group company. The page says compact tractors are assembled there. No model and no part number were printed. Estella in Neustadt an der Aisch was added from its imprint as a bedding manufacturer. deuter Aircontact Core 50+10 and STAEDTLER Noris article 120-2BK10D were stored. The Lindner parts shop was opened in German and English. The two languages disagree on fitment, so no Lindner article was stored. The official Lindner parts page lists Geotrac and 1000-series model names without article numbers. Zetor's spare-parts page names the UR I, UR II and UR III ranges and prints no part number. EU presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88. Warehouse-verified cells stay at zero.


## Phase 24 addition — 01 December 2026, 19:20 Europe/Berlin

John Deere part AL213203 is stored with the fitment sentence printed on the same German parts page. LVB25110 was not stored. CNH Österreich GmbH is the named operator of the Steyr agriculture site. The German and English imprints do not name the same managing director. The homepage names IMPULS CVT and SPEZIAL F CVT and says the tractors are from Austria. Mahindra & Mahindra Ltd. is named on the Indian tractor contact page. The about page calls the brand Indian and does not name a European model or a part number. EU presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88. Warehouse-verified cells stay at zero.


## Phase 25 addition — 01 December 2026, 19:35 Europe/Berlin

Three John Deere parts were added from German public pages: AL151508, BSJ10455 and combine filter HXE11090. AL213203 was not changed. Steyr kit 73332256 was taken from the Polish genuine-parts table, including the printed CVT order 6185 do 6170. BAŞAK Traktör was added from its about page. No register number, no warehouse and no Basak part number were printed. EU presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88. Warehouse-verified cells stay at zero.


## Phase 26 addition — 01 December 2026, 19:40 Europe/Berlin

Six John Deere OEM rows were added: LV150155, BSJ10592, SJ23950, HXE11091, AH164062 and AXE64212. The five earlier fitment records were not edited. Basak's field-tractor names and the 5120 Red Power specification were stored. No Basak part number was printed. No supplier was added. No master category was added. EU presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88. Warehouse-verified cells stay at zero.


## Phase 27 addition — 01 December 2026, 19:32 Europe/Berlin

Seven John Deere OEM rows were added: RE587791, RE587792, MIU800650, RE198488, AH128449, Z93077 and H229538. Earlier fitment records were not edited. Two printed AbyJD/Vapormatic labels were stored with their OEM rows. No supplier was added. No master category was added. EU presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88. Warehouse-verified cells stay at zero.


## Phase 28 addition — 01 December 2026, 19:36 Europe/Berlin

BELARUS 2103 parts G 130061, 2103-1109020 and 2103-1205010 were stored from the official catalogue. ACROS 550 parts 101422059 and 101141266 were stored from the official parts page. Lovol's company name was stored without a model-linked part. No EU cell and no warehouse were added. Presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88.


## Phase 29 addition — 01 December 2026, 19:42 Europe/Berlin

TORUM 750 air-filter elements AF55318 and AF55024 were stored. 中国一拖集团有限公司 was registered from its contact page without a part number. Mahindra NOVO model names were stored without a part number. No EU cell and no warehouse were added. Presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88.


## Phase 30 addition — 01 December 2026, 19:46 Europe/Berlin

Three TORUM 785 air-filter rows and BELARUS guard 2103-1200020 were stored. No supplier was added. No EU cell and no warehouse were added. Presence counts stay NOT_VERIFIED 1252, PARTIALLY_VERIFIED 10, VERIFIED 88.
