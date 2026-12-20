# G10 Payment and Logistics

Date: 20 December 2026  
Worktree: `/tmp/buzzard-parallel-c293/g10-paylog`  
Branch: `cursor/g10-payment-logistics-c293`  
Base: `6f1482616235178625f4e327bd3925e480937943`

This group completes dry-run payment and logistics behavior only. `live` stays `false`. `realMoneyMovement` stays `false`. `labelPurchased` stays `false`. Nothing in this slice is LIVE.

## Scope

Allowed write paths:

- `server/lib/commerce/providers/**`
- `server/lib/logistics/**`
- `docs/parallel-c293/G10_PAYMENT_LOGISTICS.md`

`paymentService.js`, schema, `package.json`, sales gates, `/workspace`, and catalog databases were not edited.

## Completed dry-run behavior

| Surface | Dry-run result | Live result |
|---|---|---|
| PayPal | Local order record, approval is not capture, capture and refund blocked | Missing credentials = `EXTERNAL_ACCESS_REQUIRED`. Credentials still `LIVE_HTTP_BLOCKED` |
| Deutsche Bank | Local transfer document, IBAN check, no submit | Missing credentials = `EXTERNAL_ACCESS_REQUIRED` |
| SEPA | IBAN checksum, local `pain.001`, collection refused | Submit without credentials = `EXTERNAL_ACCESS_REQUIRED` |
| Payment status | In-memory status, client `paid` is not proof | Provider lookup without credentials = `EXTERNAL_ACCESS_REQUIRED` |
| DHL, DPD, GLS, Hermes, UPS | Local quote and simulated shipment | Carrier HTTP is not called |
| Shipment tracking | Local dry-run events for simulated tracking numbers | Unknown tracking without credentials = `EXTERNAL_ACCESS_REQUIRED` |
| Label generation | Always refused, `labelPurchased: false` | Real labels are never bought |
| Return shipping | Local return record and tracking | Return label refused |

Shared public result fields: `ok`, `code`, `live: false`, `dryRun: true`, plus `realMoneyMovement: false` and `labelPurchased: false`.

## Safety

- `BUZZARD_SALES_ENABLED` remains off in this worktree check (`salesEnabled: false`).
- No PayPal, bank, or carrier HTTP.
- No real shipping label.
- Completion tests do not open `buzzard.db`.
- Payment status and carrier dry-run stores are in-memory.

## Tests

```bash
node --test server/lib/commerce/providers/paymentLogistics.completion.test.js
```

Related existing checks that still passed after the logistics edits:

```bash
npx vitest run server/__tests__/gapClosure.test.mjs server/__tests__/teamLocalIntegration.test.mjs
```

## External access still required

Live PayPal, Deutsche Bank, SEPA, and the five carriers need real credentials and later human approval. Missing credentials are reported as `EXTERNAL_ACCESS_REQUIRED`. They are not treated as paid, captured, delivered, or labelled.

## Completion label

Dry-run software for this group: `COMPLETE AND VERIFIED` for the listed local behaviors and passing tests.  
LIVE: forbidden in this wave.
