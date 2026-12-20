# G02 Order Engine — parallel wave c293

Local dry-run completion of Buzzard order-engine behavior. Commercial placement stays blocked. Refunds never move real money. `live` is always `false`.

## Scope

Allowed writes:

- `lib/order-engine/**`
- `docs/parallel-c293/G02_ORDER_ENGINE.md`

This group did not edit sales gates, `package.json`, `server/lib/db.js`, or any `buzzard.db`.

## What was unfinished

The foundation already created dry-run orders, reserved stock, and cancelled pre-shipment orders. Gaps closed in this wave:

- Validation accepted weak emails, missing street/city/postal code, fractional quantities, duplicate lines, unknown channels, and currency/market mismatch.
- Idempotency replayed a key even when the payload changed.
- No sales-lock check for commercial placement.
- Status helpers existed, but there was no management path to confirm, ship, or deliver.
- `SUPPLIER_CONFIRMED` was cancellable in the transition table and not in `isCancellableStatus`.
- Cancellation left captured dry-run payments untouched.
- Returns and refunds were documentation-only (`initReturnRequest`, `documentRefundChain`).

## Behavior now

### Order creation

- `createOrder` still creates in-memory dry-run orders for local software and existing tests.
- Created orders are tagged `orderType: DRY_RUN`, `dryRun: true`, `live: false`, `commercial: false`, `realMoneyMovement: false`.
- `createCommercialOrder` and `commercial: true` / `orderType: COMMERCIAL` are blocked.
- While `BUZZARD_SALES_ENABLED` is not `1`, the block code is `SALES_DISABLED`.
- Even if the sales flag is observed, this wave still returns `COMMERCIAL_BLOCKED`. Live commercial placement is not enabled.

### Validation

`validateCreateOrderInput` now requires a usable email, known channel, integer quantity `1..99`, unique product lines, complete shipping address, ISO-like 2-letter country, and matching market currency when currency is supplied. Reusing an idempotency key with a different payload returns `IDEMPOTENCY_CONFLICT`.

### Order management and status

- `getManagedOrder`, `listManagedOrders`, `updateOrderNotes`
- `transitionManagedOrder`, `confirmSupplierOrder`, `markOrderShipped`, `markOrderDelivered`
- Customers cannot mutate status. Other customers cannot read the order.
- Ship is dry-run only: reservations are consumed, tracking stays `DRY_RUN_NO_LABEL`, no label is purchased.

### Cancellation

- Missing id, missing order, unauthorized customer, and non-cancellable statuses are rejected.
- Repeat cancel is idempotent.
- `SUPPLIER_CONFIRMED` can be cancelled; `SHIPPED` and `DELIVERED` cannot.
- Reservations are released and sandbox supplier orders are marked cancelled.
- Captured dry-run payments trigger a dry-run refund. `realMoneyMovement` stays `false`.

### Returns

`requestReturn` → `approveReturn` → `receiveReturn` → `closeReturn`, plus `rejectReturn`.

Returns are allowed from `SHIPPED` or `DELIVERED` only. A rejected return restores the previous delivered/shipped status.

### Refund workflow

- `requestRefund`, `processRefund`, `refundOrderDryRun`
- Amount must be positive and not exceed the remaining refundable total.
- Partial refunds move the order to `PARTIALLY_REFUNDED`; the remainder can complete `REFUNDED`.
- Processing is idempotent. No payment provider is called. `realMoneyMovement` is always `false`.

## Existing exports

Previous `index.ts` exports remain. New management, return, refund, and safety helpers are additive.

## Tests

Completion suite: `lib/order-engine/orderEngine.completion.test.ts`

The suite uses the in-memory order registry and inventory fixtures. It does not open `buzzard.db`.

Requested command:

```bash
npx vitest run lib/order-engine/orderEngine.completion.test.ts
```

That command does not collect the file because coordinator-owned `vitest.config.ts` includes only `server/__tests__/**/*.test.mjs`.

Passing run used by this group:

```bash
npx vitest run --config vitest.isolated-lib.config.ts lib/order-engine/orderEngine.completion.test.ts lib/order-engine/orderEngine.test.ts
```

Result: 2 files, 54 tests passed (`completion` 22, foundation 32).

## Safety

- `BUZZARD_SALES_ENABLED` remains off for commercial orders.
- No real payment, refund, supplier purchase, or shipping label.
- Shared result helpers return `live: false`, `dryRun: true`, `realMoneyMovement: false`.

## Completion

Local dry-run order-engine behavior for creation, management, status, cancellation, returns, and refunds is implemented and covered by passing tests.

Label: `COMPLETE AND VERIFIED` for this local dry-run wave.

`LIVE` is not claimed.
