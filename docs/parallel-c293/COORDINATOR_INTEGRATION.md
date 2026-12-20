# Coordinator integration

Branch: `cursor/g00-integration-controller-c293`  
Base: `6f1482616235178625f4e327bd3925e480937943`

All 10 group branches merged with `--no-ff` and no conflicts.

## Test commands

```bash
env -u BUZZARD_DB_PATH BUZZARD_SALES_ENABLED=0 STOCK_BUY=BLOCKED \
  npx vitest run --config vitest.parallel-completion.config.ts

env -u BUZZARD_DB_PATH BUZZARD_SALES_ENABLED=0 STOCK_BUY=BLOCKED \
  node --test server/lib/pusat/pusat.completion.test.js \
  server/lib/security/esatBey.completion.test.js \
  server/lib/commerce/providers/paymentLogistics.completion.test.js
```

Root `vitest.config.ts` was not changed. Lib completion tests are collected by `vitest.parallel-completion.config.ts`.

## Locks

- `BUZZARD_SALES_ENABLED=0`
- `STOCK_BUY=BLOCKED`
- `live: false`
- No protected database open
- No real payment, purchase, or shipping label

See `MASTER_COMPLETION_REPORT.md`.
