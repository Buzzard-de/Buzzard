# Category to supplier mapping

Mappings use main category ids from the proposal catalog at commit `e912bf7b`. A mapping means the supplier's published range touches that family. It does not mean a subcategory, a level-4 variant, or a live product feed exists.

`cat-41` Allgemeine Produkte & Marktplatz is merchandising. It has no supplier mapping.

| Catalog id | Family | Candidates |
| --- | --- | --- |
| cat-01 | Textiles and apparel | sup-024 trigema, sup-025 FALKE, sup-038 Strauss, sup-039 MASCOT |
| cat-02 | Cosmetics and personal care, hair only | sup-017 Henkel |
| cat-03 | Cleaning | sup-004 Lyreco, sup-005 RAJA, sup-010 Kärcher, sup-017 Henkel |
| cat-04 | Office, school, and stationery | sup-004 Lyreco, sup-005 RAJA, sup-044 STAEDTLER |
| cat-05 | Automotive | sup-003 Inter Cars, sup-009 Bosch, sup-014 MANN+HUMMEL |
| cat-06 | Pets | sup-023 Vitakraft |
| cat-07 | Garden | sup-009 Bosch, sup-019 STIHL |
| cat-08 | Workwear and safety | sup-002 Hoffmann, sup-004 Lyreco, sup-005 RAJA, sup-012 uvex, sup-038 Strauss, sup-039 MASCOT |
| cat-09 | Tools and workshop | sup-001 Würth, sup-002 Hoffmann, sup-009 Bosch, sup-022 KNIPEX |
| cat-10 | Household goods | sup-040 Leifheit |
| cat-11 | Furniture | sup-004 Lyreco, sup-005 RAJA, sup-028 JAB ANSTOETZ |
| cat-12 | Electronics | sup-006 TD SYNNEX, sup-007 ALSO |
| cat-13 | Appliances | sup-009 Bosch, sup-010 Kärcher, sup-011 BSH |
| cat-14 | Sport | sup-012 uvex, sup-046 VAUDE |
| cat-15 | Footwear | sup-029 BIRKENSTOCK, sup-030 RICOSTA, sup-038 Strauss, sup-039 MASCOT |
| cat-16 | Bags and luggage | sup-031 deuter, sup-032 ORTLIEB, sup-046 VAUDE, sup-047 RIMOWA |
| cat-17 | Baby, toys only | sup-016 HABA |
| cat-18 | Toys and games | sup-016 HABA |
| cat-19 | Hobby, optics and observation instruments only | sup-045 BRESSER |
| cat-20 | Agriculture | sup-008 BayWa, sup-019 STIHL |
| cat-21 | Construction and DIY | sup-001 Würth, sup-008 BayWa, sup-017 Henkel |
| cat-22 | Lighting | sup-033 ERCO, sup-034 TRILUX, sup-042 Adam Hall |
| cat-23 | Sanitary and plumbing | sup-035 Geberit, sup-036 Hansgrohe, sup-037 Viega |
| cat-24 | Kitchen | sup-011 BSH, sup-021 RATIONAL, sup-036 Hansgrohe |
| cat-25 | Food | sup-008 BayWa, sup-013 METRO |
| cat-26 | Pet food | sup-008 BayWa, sup-023 Vitakraft |
| cat-27 | Health and wellbeing, non-medicine lines only | sup-048 Beurer |
| cat-28 | Industrial supplies | sup-001 Würth, sup-002 Hoffmann |
| cat-29 | Packaging | sup-005 RAJA, sup-015 Smurfit Westrock |
| cat-30 | Industrial supplies, duplicate live name | sup-001 Würth, sup-002 Hoffmann |
| cat-31 | Smart home and security, building automation only | sup-009 Bosch |
| cat-32 | Travel luggage | sup-047 RIMOWA |
| cat-33 | Camping, sleeping bags only | sup-031 deuter |
| cat-34 | Seasonal goods | sup-043 Kaemingk |
| cat-35 | Decoration | sup-043 Kaemingk |
| cat-36 | Mobile and telecom | sup-006 TD SYNNEX |
| cat-37 | Photo and optics | sup-032 ORTLIEB, sup-045 BRESSER |
| cat-38 | Computers and IT | sup-006 TD SYNNEX, sup-007 ALSO |
| cat-39 | Vehicles and mobility | sup-003 Inter Cars, sup-009 Bosch, sup-014 MANN+HUMMEL |
| cat-40 | Heating, climate, and energy | sup-008 BayWa, sup-009 Bosch, sup-020 SMA, sup-049 SPECK |
| cat-42 | Home textiles | sup-026 ESTELLA, sup-027 CAWÖ, sup-028 JAB ANSTOETZ |
| cat-44 | Personal care, hair only | sup-017 Henkel |
| cat-47 | Children and school, play and education only | sup-016 HABA |
| cat-48 | Music and event equipment | sup-042 Adam Hall |
| cat-49 | Books and media | sup-041 Libri |
| cat-50 | Gifts, glass gifts and trade glass only | sup-050 Ritzenhoff |
| cat-51 | Crafts, writing and drawing instruments | sup-044 STAEDTLER |
| cat-52 | Pool and spa equipment | sup-049 SPECK |
| prop-cat-54 | Optical and eyewear, protective and leisure eyewear only | sup-012 uvex |
| prop-cat-56 | HoReCa | sup-013 METRO, sup-021 RATIONAL, sup-050 Ritzenhoff |
| prop-cat-57 | Printing, labels, and retail supplies | sup-004 Lyreco, sup-006 TD SYNNEX, sup-007 ALSO |
| prop-cat-58 | Laboratory, non-medical | sup-018 Eppendorf |

## No candidate yet

cat-43 jewelry, cat-45 pharmacy, cat-46 beverages, cat-53 luxury, prop-cat-55 marine. Flowers inside cat-50 still have no candidate.

## Brands and ranges

Named brands are only those printed on the cited company pages. They are stored on each supplier in `SUPPLIER_REGISTRY.json`. This batch does not attach a brand to a subcategory slug.
