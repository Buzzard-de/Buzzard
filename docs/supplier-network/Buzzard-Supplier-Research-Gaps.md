# Buzzard supplier research gaps

Researched 30 November 2026 (Europe/Berlin). Count: 24.

- **G01.** 47 of 50 main categories have fewer than three independently verified goods or catalogue operators.
- **G02.** No main category reached ten verified candidates. The markets may support that number. This pass did not verify it, and the count was not padded.
- **G03.** Level 2 and level 3 shop nodes have no supplier mapping.
- **G04.** All 1,350 EU-27 category cells remain NOT_VERIFIED for local presence, warehouse, legal entity, local stock and local fulfillment.
- **G05.** No operating warehouse street address was verified.
- **G06.** No server or data-center country was publicly verified.
- **G07.** The European TecDoc base URL was not on the pages opened. The China OneDB host must not be used as the EU endpoint.
- **G08.** The LKQ AutomotiveCloud portal was not usable documentation. The indexed text was placeholder content.
- **G09.** Genuine-parts catalogues such as PartsLink24 were not verified from the operator's own site.
- **G10.** Autodoc was not added. Third-party scraper APIs are not Autodoc's API.
- **G11.** BigBuy taxonomies were not downloaded, so its category overlap is unknown.
- **G12.** Qogita's category code list was not retrieved.
- **G13.** Icecat's sponsored brand list was not downloaded.
- **G14.** Shop-to-master mapping drifts: retired codes are still mapped, bz.49–bz.53 have no mapping row, and cat-54–cat-56 are not in the shop JSON.
- **G15.** GCC and Egypt are not in data/buzzard_europe_countries.json. They were not added.
- **G16.** Reduced and special VAT rates are NOT_IN_SNAPSHOT in the tax code. Only standard rates from the 22 October 2026 snapshot are present, and that snapshot is marked unverified for filing.
- **G17.** The in-repo Inter Cars adapter does not call the documented Inter Cars host.
- **G18.** Dropshipping terms, MOQ, returns and private-label terms were not read from contracts.
- **G19.** TD SYNNEX and Ingram Micro endpoint paths were not on the overview pages opened.
- **G20.** Configured non-EU markets have no local distributor research, apart from Farnell storefront ids where those ids exist.
- **G21.** Manufacturer and private-label networks were not researched per category.
- **G22.** Compliance sources beyond the Farnell RoHS field, the Inter Cars EPREL column and the ETIM/GS1 classification notes were not researched.
- **G23.** No supplier connection was tested. None is LIVE_CONNECTION_VERIFIED.
- **G24.** Numeric scores exist only for the API/feed dimension. Every other scoring dimension is null.

These gaps are the reason most categories stay `NOT_ADEQUATELY_RESEARCHED`. Filling them requires official pages per candidate, not guessed company lists.

