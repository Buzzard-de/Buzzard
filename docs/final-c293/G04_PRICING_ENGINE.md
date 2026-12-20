# G04 Pricing Engine — final completion wave

Local dry-run pricing integration. Live price writes, live FX, live tax, chargeable VAT, and marketplace publication stay blocked.

## Scope

Worktree: `/tmp/buzzard-final-c293/g04-pricing`  
Branch: `cursor/g04-pricing-final-c293`  
Write paths: `lib/pricing-engine/**`, `server/plugins/finalWaveG04*.js`, `docs/final-c293/G04*`

## Integrated local behavior

| Area | Local behavior |
|---|---|
| Supplier cost | Trusted offer cost is required. Unknown or non-positive cost blocks quoting. |
| Shipping | Local fixture, region, or configured default. Unknown shipping blocks quoting. No live carrier call. |
| Marketplace fee | Local channel and payment schedules. Unknown channel blocks quoting. |
| VAT | Local snapshots may estimate VAT. `vatVerified` stays `false`. `chargeable` stays `false`. EE/RO/SK overlay vs `standard-vat.json` conflicts stay unresolved; neither rate is selected. |
| Return reserve | Local return/refund reserve is included in variable cost. |
| Minimum net profit | Contribution margin and absolute minimum net profit stay enforced, including after dynamic pricing. |
| Dynamic pricing | Local competitor observations only. No live crawl and no price write. |
| Country quote | `quotePriceForCountry()` prices in the market local currency. |
| Currency | Local fixture rates only. `liveFx: true` is refused with `EXTERNAL ACCESS REQUIRED`. Missing local rates block conversion. |
| Marketplace payload | Quote payload includes `published: false`, `live: false`, `chargeable: false`. |
| HTTP | Plugin `finalWaveG04PricingPlugin.js` serves `GET` and `POST /api/final-wave/pricing/quote`. |
| Persistence | Successful quotes can store snapshots in isolated SQLite via `server/lib/finalWave/isolatedStore.js`. Protected catalogs stay closed. |

## Safety

- `live: false`, `dryRun: true`
- Sales stay closed. `STOCK_BUY` stays `BLOCKED`.
- Unknown costs block quotes.
- Client cannot mark a quote published, chargeable, live, or VAT-verified.

## Tests

```bash
npx vitest run --config lib/pricing-engine/vitest.completion.config.ts \
  lib/pricing-engine/pricingEngine.completion.test.ts \
  lib/pricing-engine/pricingEngine.final.test.ts
```

Wave-1 completion tests remain 19/19. Final-wave tests cover country quotes, live FX refusal, EE/RO/SK conflicts, unpublished marketplace payloads, isolated snapshots, and the HTTP plugin.

## Label

Local dry-run integration only. **Not LIVE.**
