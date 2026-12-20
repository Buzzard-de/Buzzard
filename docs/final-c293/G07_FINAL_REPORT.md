# G07 Market Engine final report

Date: 20 December 2026  
Group: 07 Market Engine  
Branch: `cursor/g07-market-final-c293`  
Worktree: `/tmp/buzzard-final-c293/g07-market`  
Base: `cursor/g00-integration-controller-c293` plus coordinator isolated-store helpers @ `b481cf2f`

This report is honest. Local dry-run market integration was extended. Nothing in this group is LIVE. VAT, customs, and sanctions are not verified. Production approval stays withheld.

## Status

| Item | State |
| --- | --- |
| Local dry-run market integration | Extended and retested |
| LIVE | **false / NOT LIVE** |
| VAT verified | **false** |
| Customs verified | **false** |
| Sanctions verified | **false** |
| Sanctions CLEAR | never returned |
| EE/RO/SK VAT conflict | unresolved, no winner selected |
| Production approval | **WITHHELD** |
| Sales | closed |
| Stock buy | BLOCKED |
| Push | not performed |

## What was closed locally

- EU-27, GCC-6, and Egypt configuration remain available from local country files.
- VAT source system reads overlay and `standard-vat.json` snapshots and keeps `vatVerified: false` and `chargeable: false`.
- Customs bridge classifies local origin/destination pairs and leaves duty and import VAT unset.
- Currency profiles stay local. Cross-currency conversion still returns `EXTERNAL ACCESS REQUIRED`.
- Shipping rules stay estimates. No label is purchased.
- Sanctions hook calls `esatBeySanctions.screenSanctions` when importable and otherwise uses a local fail-closed wrapper. Claimed CLEAR is rejected.
- Country trade rules keep commercial trade closed.
- Marketplace eligibility can list sandbox-supported channels and still forbids publish.
- HTTP plugin `server/plugins/finalWaveG07MarketsPlugin.js` serves `/api/final-wave/markets`.
- Isolated SQLite persistence uses `server/lib/finalWave/isolatedStore.js` and refuses protected paths.

## Brittle test fix

Wave-1 previously asserted that `BUZZARD_DB_PATH` does not end with `buzzard.db`. That assertion failed in coordinator environments whose isolated path used that filename.

The engine now refuses protected database paths, including any basename `buzzard.db`. The test asserts path refusal and that the store is not opened. It no longer requires the env var to be unset.

Retest with:

- `BUZZARD_DB_PATH` unset
- `BUZZARD_DB_PATH=/tmp/buzzard-final-c293/isolated-db/buzzard.db`
- `BUZZARD_DB_PATH=/workspace/server/data/buzzard.db`

All three runs passed. The main DB was not opened. SHA-256 remained `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`.

## Tests

```bash
npx vitest run --config lib/market-engine/vitest.completion.config.ts
```

| Suite | Result |
| --- | --- |
| Wave-1 `marketEngine.completion.test.ts` | 16/16 passed |
| Final-wave `marketEngine.finalWave.test.ts` | 8/8 passed |
| Combined group config | 24/24 passed |
| Parallel integration dry-run | 9/9 passed |

Wave-1 market tests stayed green, including the rewritten protected-path assertion.

## Files

Modified:

- `lib/market-engine/customs.ts`
- `lib/market-engine/engine.ts`
- `lib/market-engine/index.ts`
- `lib/market-engine/marketEngine.completion.test.ts`
- `lib/market-engine/types.ts`
- `lib/market-engine/vitest.completion.config.ts`

Added:

- `lib/market-engine/customsBridge.ts`
- `lib/market-engine/dbGuard.ts`
- `lib/market-engine/finalWaveRuntime.js`
- `lib/market-engine/marketEngine.finalWave.test.ts`
- `lib/market-engine/marketplaceEligibility.ts`
- `lib/market-engine/sanctions.ts`
- `lib/market-engine/store.ts`
- `lib/market-engine/tradeRules.ts`
- `lib/market-engine/vatSource.ts`
- `server/plugins/finalWaveG07MarketsPlugin.js`
- `docs/final-c293/G07_MARKET_ENGINE.md`

## Remaining gaps

- Official VAT authority data: EXTERNAL ACCESS REQUIRED
- Live FX: EXTERNAL ACCESS REQUIRED
- Live customs API: EXTERNAL ACCESS REQUIRED
- Official sanctions list: EXTERNAL ACCESS REQUIRED
- Marketplace credentials and publish: EXTERNAL ACCESS REQUIRED
- EE/RO/SK local VAT sources still conflict
- Production approval withheld
- Coordinator still owns `server/server.js`; this group only added a plugin file

## Label

Local dry-run market behavior: extended and retested.  
**NOT LIVE.**  
VAT, customs, and sanctions: **not verified.**  
Production: **not COMPLETE AND VERIFIED.**
