# Market prices implementation

Research date: 3 December 2026 (Europe/Berlin). Isolated database only.

`market_prices` columns: `id`, `product_id`, `country_code`, `retail_amount`, `retail_currency`, `vat_status`, `vat_rate`, `vat_source`, `calculated_at`. Unique on `(product_id, country_code)`.

`vat_status` is `KNOWN`, `UNKNOWN`, or `EXEMPT`. `vat_rate` is stored only for `KNOWN`, including explicit 0. `UNKNOWN` and `EXEMPT` store null. `EXEMPT` requires `exemptEvidence: true`. An empty country is `empty_country`. A country outside `knownCountries` is `unknown_country` and no row is written. Nothing substitutes `DE`.

`resolveCountryVat` reads a caller-supplied fraction table and multiplies by 100 with basis `fraction_to_percent`. It does not read `tax_rates`, `cartCheckout.js`, or `taxProvider.js`. Those production files are unchanged and still default an empty country to Germany.

A market row does not update `pim_core_products.price`.
