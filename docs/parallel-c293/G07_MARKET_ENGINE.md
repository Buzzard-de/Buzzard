# G07 Market Engine — local completion

Group: 07 Market Engine  
Branch: `cursor/g07-market-engine-c293`  
Worktree: `/tmp/buzzard-parallel-c293/g07-market`  
Wave: parallel c293  
Live: **false**  
Dry run: **true**

This note records the local market-engine completion for EU-27, GCC, Egypt, country configuration, VAT, currency, shipping rules, and customs/compliance. It is not a sales approval and not a live tax or customs filing.

## Contract

Public functions that belong to this wave return:

```ts
{ ok, code?, live: false, dryRun: true, data?, error? }
```

Market snapshots expose `countryCode`, `currency`, `vatRate`, and `vatVerified`.

Commercial side effects stay blocked. No live customs API is called. No shipping label is purchased. No FX feed is called.

## Local sources (read only)

- `data/global/global_countries_35.json` — 35 country configurations, including EU-27, GCC, and Egypt
- `data/global/market_country_overlay.json` — local tax snapshots and delivery windows
- `data/global/market_engine_extensions.json` — shipping, payment, legal, and supplier regions
- `data/standard-vat.json` — local EU standard VAT percent snapshot (`EL` for Greece)

Shared data files were not rewritten.

## What the engine now does

### EU-27
All 27 EU markets in the 35-country registry are listed by `listEuMarkets()` and `listEu27MarketSnapshots()`. Greece is `GR` in market data and `EL` in `standard-vat.json`.

### GCC
Saudi Arabia, United Arab Emirates, Qatar, Kuwait, Bahrain, and Oman are listed by `listGccMarkets()` and `listGccMarketSnapshots()`. Shipping and payment region is `GCC`. Text direction is RTL. Kuwait, Bahrain, and Oman use 3 decimal currency digits.

### Egypt
Egypt is `EG`, currency `EGP`, shipping region `MENA`, RTL. Snapshot helper: `getEgyptMarketSnapshot()`.

### Country configuration
`getCountryConfiguration()` and `listCountryConfigurations()` assemble country, language, currency, timezone, VAT flags, shipping region, and legal region from local files. A configuration is complete only when required fields exist and local VAT sources do not conflict.

### VAT rules
`resolveLocalVat()` reads local snapshots and never invents a rate.

- Matching overlay and `standard-vat.json` values are still `vatVerified: false` and `chargeable: false`.
- GCC, Egypt, and Türkiye use the overlay snapshot only, still unverified and non-chargeable.
- Unknown countries return `vatRate: null`.
- Estonia, Romania, and Slovakia have conflicting local sources (`0.22`/`24`, `0.19`/`21`, `0.20`/`23`). Those conflicts stay unresolved: `vatRate: null`, `vatVerified: false`, `chargeable: false`.
- Qatar and Kuwait overlay rate `0` is treated as a known local snapshot, not as a verified zero-rate filing.

`getVatContext()` now returns `vatVerified`, `chargeable`, and `rateKnown`. Unknown markets return `UNKNOWN_MARKET` instead of an invented 20% fallback.

### Currency
`getCurrencyProfile()` returns the local currency, symbol, locale, and decimal digits. Same-currency conversion is local. Cross-currency conversion returns `EXTERNAL ACCESS REQUIRED` because this wave does not invent FX rates and does not call a live FX API.

### Shipping rules
`getShippingRule()` returns the local shipping region, capabilities, overlay delivery window, and whether customs is required from the default seller (`DE`). Quotes stay estimates. `labelPurchased` is always `false`. `live` is always `false`.

### Customs and compliance
`assessCustomsAndCompliance()` classifies:

- same country or intra-EU: `CUSTOMS_NOT_REQUIRED`
- EU to GCC, Egypt, Türkiye, or any other third country: `CUSTOMS_REVIEW_REQUIRED`
- unknown market: `CUSTOMS_BLOCKED`

Duty and import VAT estimates stay `null`. `liveCustomsApi` is always `false`.

## Tests

```bash
npx vitest run --config lib/market-engine/vitest.completion.config.ts lib/market-engine/marketEngine.completion.test.ts
```

The repository root `vitest.config.ts` includes only `server/__tests__/**/*.test.mjs`. That file is coordinator-owned, so the group test is executed with the local config under `lib/market-engine/`. The tests do not open `buzzard.db`.

## Safety

- `BUZZARD_SALES_ENABLED` remains closed by coordinator policy.
- Display prices return `chargeable: false`.
- VAT snapshots are not treated as filed or official rates.
- No live customs, payment, or carrier call is made.

## Completion label

Local dry-run market behavior: **COMPLETE AND VERIFIED** for the covered code paths and passing completion tests.

Official VAT verification, live FX, and live customs: **EXTERNAL ACCESS REQUIRED**.

**LIVE** is not used.
