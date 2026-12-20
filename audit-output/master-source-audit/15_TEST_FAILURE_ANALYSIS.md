# 15 Test Failure Analysis

Read-only. Source was not changed to make tests pass.

## Configuration

Vitest config: `/tmp/buzzard-pusat-core-c293/vitest.config.ts`

- include: `server/__tests__/**/*.test.mjs`
- environment: node
- setup: `server/__tests__/setup/isolateTestDb.mjs`, which points `BUZZARD_DB_PATH` at a temp SQLite file when the catalog DB would otherwise be used
- excluded files: part24, part27, part28, part29, part30, part31, part32, part33, part34, part35

Playwright config: `/tmp/buzzard-pusat-core-c293/playwright.config.ts`

- testDir `./e2e`
- webServer `node scripts/e2e-webserver.mjs`
- base URL `http://localhost:3000`
- the web server sets `BUZZARD_DB_PATH=/tmp/buzzard-e2e-gap/app.sqlite` and `BUZZARD_SALES_ENABLED=0`

Python: `intelligence/buzzard_ai_complete/pyproject.toml` sets `pythonpath = [".."]`. Declared intelligence requirements include `requests`, `python-dotenv`, `beautifulsoup4`, `flask`, `fastapi`, `uvicorn`, `pydantic`, `pytest`, and `httpx`.

## Vitest run in this audit

Command: `npx vitest run` in `/tmp/buzzard-pusat-core-c293`

- files collected: 85
- tests: 777
- passed: 774
- failed assertions: 3
- failed files: 6
- skipped: 0
- exit code: 1

### Three failed assertions

1. File `server/__tests__/pusatCoreStabilization.test.mjs`, test `Pusat idempotency returns the previous failed result without creating a new task`. Failure: `TypeError: Cannot read properties of null (reading 'id')` at line 65. The second `schedule()` call replays a failed idempotency record. `beginTaskIdempotency` sets `task` from `prior.taskId`. The failed record stored by `failSync` contains an error code and no `taskId`, so `again.task` is null.
2. File `server/__tests__/pusatCouncil.test.mjs`, test `Pusat council and research wires durable council actions through Pusat without money writes`. Failure: `Cannot find module '../lib/pusat/runtime.js'`.
3. File `server/__tests__/pusatIdempotency.test.mjs`, test `pusat idempotency service wraps Pusat read-only dispatch without enabling sales or exclusive SoT`. Failure: `Cannot find module '../lib/pusat/runtime.js'`.

### Six failed files

| File | First error | Dependency chain |
|---|---|---|
| `buzzardNative17AgentCouncil.test.mjs` | Cannot find module `../lib/buzzardNative/core/council17.js` | test load -> `council17.js`. The same file also requires `../lib/pusat/runtime.js`. Both files are absent from the Pusat worktree and present on phases-33-50 `b698fd6b`. |
| `items36to55Pusat.test.mjs` | Cannot find module `../lib/pusat/runtime` | test load -> `server/lib/pusat/runtime.js`. Absent on Pusat, present on phases-33-50. |
| `pusatOrchestrator.test.mjs` | Cannot find module `../lib/commerce/connectedWorkflow.js` | test load -> `connectedWorkflow.js`. The file also imports `runtime.js`. `connectedWorkflow.js` is absent on Pusat and present on phases-33-50. |
| `pusatCouncil.test.mjs` | assertion failure above | test body -> `require("../lib/pusat/runtime.js")` |
| `pusatIdempotency.test.mjs` | assertion failure above | test body -> `import("../lib/pusat/runtime.js")` |
| `pusatCoreStabilization.test.mjs` | assertion failure above | `schedule()` -> idempotency replay -> missing `taskId` -> null task |

The 10 excluded Vitest files were not executed. They remain outside this run.

## Playwright

Status: BLOCKED. The suite was not executed.

Required environment: Node, `@playwright/test`, Chromium, API on port 3001, Next on port 3000, isolated SQLite, sales flag `0`.

Why blocked:

- `commerce-storefront.spec.ts` and `commerce-security.spec.ts` POST cart, checkout start, checkout validate, and checkout complete.
- `commerce-readiness.spec.ts` POSTs `/api/commerce/checkout/attempt` and `/api/admin/login`.
- `admin.spec.ts` and `storefront-bridge.spec.ts` submit the admin login form.
- `customer-journey.spec.ts` adds a product to the cart through the storefront.

Those actions are checkout, login, or cart writes. The audit rule forbids starting a real order or commercial write. Read-only page specs exist, but the configured suite includes the blocked specs, so the suite was not run.

Playwright files present: 9. Executed: 0.

## Python

First run: `python3 -m pytest` over the 68 files (`67` `test_*.py` plus `smoke_test.py`, excluding the `buzzard_ki_gesamt/aktiv` symlink copies). Collection stopped with 3 errors. Cause: `intelligence/live_connectors/amazon_creators.py` imports `requests`, and `requests` was not installed. Exit code 2. No test executed.

That missing package is a declared dependency in `intelligence/requirements.txt` and is an environment fault. One retry was allowed.

Before the retry, these declared modules were also absent: `python-dotenv`, `beautifulsoup4`, `flask`, `uvicorn`. They were installed into the user environment. Source files were not edited.

Second and final run: 322 passed, 1 skipped, 0 failed. Exit code 0.

Skipped test: `intelligence/buzzard_ai_complete/tests/test_category_audit_maximal.py:57`, reason `Angebote & Sonderkollektionen ist aktuell nicht als L1 im Shop-Katalog`.

The live-connector tests parse local fixtures. `test_bey_runtime.py` uses FastAPI `TestClient` against the local app. No supplier purchase, payment, or outbound phone call was started.

## Safety

- Sales remained disabled.
- Vitest used the isolated test DB setup.
- Main database hash stayed `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`.
