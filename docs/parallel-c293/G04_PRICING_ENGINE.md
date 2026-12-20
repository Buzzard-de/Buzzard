# G04 Pricing Engine

Local dry-run completion of Buzzard pricing. Live price writes, live tax authority calls, and chargeable VAT stay blocked.

## Scope

Worktree: `/tmp/buzzard-parallel-c293/g04-pricing`  
Branch: `cursor/g04-pricing-engine-c293`  
Write paths: `lib/pricing-engine/**`, `docs/parallel-c293/G04_PRICING_ENGINE.md`

## Completed local behavior

| Area | Local behavior |
|---|---|
| Supplier cost | Trusted offer cost is required. Missing, non-finite, or non-positive cost blocks quoting. Unknown currency blocks quoting. |
| Shipping cost | Fixture, region table, Turkey/`NON_EU` mapping, or configured supplier-direct default. Invalid or unconvertible shipping blocks quoting. No live carrier call. Supplier registry is not opened. |
| Marketplace fees | Channel and payment schedules from local tables. Unknown channel or payment method blocks quoting. Fixed/min/max fees convert from schedule currency. |
| VAT | Local overlay snapshot may estimate VAT. Existing local data does not mark any rate `vatVerified`. Quotes stay `chargeable: false`. Unknown country does not inherit a default 20% rate. No live tax authority call. |
| Return reserve | Local return/refund/damage reserve is included in variable cost. Missing reserve inputs or FX block quoting. |
| Minimum profit | Contribution margin plus absolute minimum net profit (`0.50 EUR`, converted to market currency). |
| Dynamic pricing | Optional local competitor observations can recommend an undercut. The recommendation cannot break the minimum margin or minimum profit floor. No live crawl and no price write. |

## Public quote shape

`quotePrice()` returns:

```ts
{
  ok: boolean
  code?: string
  live: false
  dryRun: true
  data?: {
    currency, net, vat, gross,
    chargeable: false,
    vatVerified: boolean,
    liveTaxService: false,
    pricingStatus,
    breakdown
  }
  error?: string
}
```

`calculatePrice()` remains available for Product Engine and Order Engine callers and now also stamps `live: false`, `dryRun: true`, and `chargeable: false`.

## Safety

- `live` is always `false`.
- Sales stay closed. This engine does not write prices, capture payment, or buy stock.
- VAT estimates are not chargeable in this wave.
- Unknown cost blocks calculation instead of inventing a commercial value.

## Tests

```bash
npx vitest run --config lib/pricing-engine/vitest.completion.config.ts lib/pricing-engine/pricingEngine.completion.test.ts
```

The repository root `vitest.config.ts` includes only `server/__tests__/**/*.test.mjs`. That shared config is coordinator-only, so the unadorned `npx vitest run lib/pricing-engine/pricingEngine.completion.test.ts` command finds no files until the coordinator widens `include`.

The completion tests do not open `buzzard.db`.

## Completion label

`COMPLETE AND VERIFIED` for local dry-run pricing.  
Not `LIVE`. Chargeable VAT and live price writes remain blocked pending verified tax data and coordinator integration.
