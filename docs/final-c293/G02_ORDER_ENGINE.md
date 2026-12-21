# G02 Order Engine — final completion wave c293

Local dry-run order engine for the final completion wave. Sales stay closed. Isolated SQLite only. `live` is always `false`. This is not LIVE.

## Scope

Allowed writes:

- `lib/order-engine/**`
- `server/plugins/finalWaveG02*.js`
- `docs/final-c293/G02*`

This group did not edit `server/server.js`, `server/lib/db.js`, `server/lib/finalWave/**`, `package.json`, sales gates, payment adapters, or other engines.

## Wave-1 preserved

In-memory dry-run create, validation, management, cancel, return, and refund from the parallel wave remain. Existing suites still pass:

- `lib/order-engine/orderEngine.test.ts` — 32 tests
- `lib/order-engine/orderEngine.completion.test.ts` — 22 tests

## Gaps closed in this wave

### Isolated persistence

`attachOrderPersistence` opens SQLite only through `server/lib/finalWave/isolatedStore.js`. Protected catalogs, including any `buzzard.db`, are refused. Default store path:

`/tmp/buzzard-final-c293/g02-order/.isolated-order-store/orders.sqlite`

Orders, refunds, returns, idempotency fingerprints, and price snapshots survive a memory clear and reload. When the isolated G03 store has the offer, dry-run reservations are written there. Otherwise wave-1 in-memory reservations remain. The order store keeps reservation snapshots for inspection after reload.

### HTTP plugin

`server/plugins/finalWaveG02OrderPlugin.js` registers `/api/final-wave/orders`:

- `POST /` dry-run create
- `GET /:orderId` get
- `GET /:orderId/status` status
- `POST /:orderId/cancel`
- `POST /:orderId/return`
- `POST /:orderId/refund`
- `POST /checkout` dry-run checkout
- `POST /commercial` always `SALES_DISABLED`

Every public result keeps `live: false`, `dryRun: true`, `realMoneyMovement: false`.

### Checkout bridge

`bridgeCheckout` and `refuseCommercialCheckout` refuse commercial checkout with `SALES_DISABLED` while sales are closed. Dry-run checkout still creates a local dry-run order.

### Engine links

In-process links use existing APIs only:

- inventory: G03 `getPersistentReservation` when the persistent reservation exists, otherwise wave-1 `getReservation`
- payment: `paymentService.createPaymentIntent({ dryRun: true })` plus the order payment record
- supplier credit: `trackSupplierCredit`, `getSupplierCreditBalance`, `recordSupplierCreditNote`

No real payment, refund money, stock purchase, or shipping label.

### Errors

Failures return structured codes (`ORDER_NOT_FOUND`, `SALES_DISABLED`, `VALIDATION_FAILED`, and the rest of the order error set) with HTTP status mapping.

## Tests

```bash
npx vitest run --config vitest.isolated-lib.config.ts \
  lib/order-engine/orderEngine.finalWave.test.ts \
  lib/order-engine/orderEngine.completion.test.ts \
  lib/order-engine/orderEngine.test.ts
```

Result after the 21 December G03 bind: foundation 32, completion 22, final wave 11.

## Safety

- `BUZZARD_SALES_ENABLED` stays off for commercial placement.
- No real customer order, payment, or refund money.
- Isolated store only. Main DB and Hub DB stay closed.

## Label

`COMPLETE AND VERIFIED` for this local dry-run final wave.

`LIVE` is not claimed.
