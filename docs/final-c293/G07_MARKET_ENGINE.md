# G07 Market Engine — final completion wave

Group: 07 Market Engine  
Branch: `cursor/g07-market-final-c293`  
Worktree: `/tmp/buzzard-final-c293/g07-market`  
Live: **false**  
Dry run: **true**  
Production approval: **WITHHELD**

This note records remaining local market integration for EU-27, GCC-6, Egypt, VAT sources, customs, currency, shipping, sanctions, trade rules, marketplace eligibility, and the `/api/final-wave/markets` plugin. It is not a sales approval and not a live tax, customs, or sanctions filing.

## Safety

- `live: false`, `dryRun: true` on public results
- `vatVerified: false`, `chargeable: false`
- `customsVerified: false`, `liveCustomsApi: false`
- Sanctions never return `CLEAR`
- EE/RO/SK VAT source conflicts stay unresolved (`vatRate: null`)
- Protected databases are refused, including any path whose basename is `buzzard.db`
- Isolated SQLite only, through `server/lib/finalWave/isolatedStore.js`
- Sales stay closed. `STOCK_BUY` stays `BLOCKED`

## What closed locally

### Country coverage
EU-27, GCC-6 (`SA`, `AE`, `QA`, `KW`, `BH`, `OM`), and Egypt remain configured from local country files. Country configuration, currency profiles, and shipping rules stay estimate-only. Cross-currency conversion still returns `EXTERNAL ACCESS REQUIRED`.

### VAT source system
`getVatSource()`, `listVatSources()`, and `getVatSourceSystemStatus()` expose overlay and `standard-vat.json` snapshots. Matching local sources still stay unverified. Conflicting EE/RO/SK sources keep both rates visible and select neither.

### Customs bridge
`bridgeCustomsAndCompliance()` joins local customs classification, the sanctions hook, and trade rules. Duty and import VAT stay `null`.

### Sanctions hook
`screenMarketSanctions()` calls `server/lib/security/esatBeySanctions.js` when that helper can be imported. If it cannot, a local fail-closed wrapper is used. Claimed `CLEAR` is rewritten to a hold.

### Trade rules and marketplace eligibility
`getCountryTradeRules()` keeps commercial trade closed and production approval withheld. `getMarketplaceEligibility()` can mark a channel sandbox-supported for a country and still keeps `eligibleForPublish: false`.

### HTTP
`server/plugins/finalWaveG07MarketsPlugin.js` registers `/api/final-wave/markets` and related dry-run routes. The plugin uses `lib/market-engine/finalWaveRuntime.js` because the API process loads CommonJS.

### Database guard
The wave-1 test no longer requires `BUZZARD_DB_PATH` to be unset. It asserts that protected paths are refused and never opened.

## Tests

```bash
npx vitest run --config lib/market-engine/vitest.completion.config.ts
```

Wave-1 market completion remains 16/16, including when `BUZZARD_DB_PATH` ends with `buzzard.db`.

## Not done

Official VAT verification, live FX, live customs, an official sanctions list, marketplace credentials, and production approval remain outstanding. **LIVE** is not used.
