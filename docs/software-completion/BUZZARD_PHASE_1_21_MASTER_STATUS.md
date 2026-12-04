# Buzzard — Phase 1–21 master status

**Checkpoint:** `9b86c1b7` (`9b86c1b70159c32d644f2596f61ae8388ad401ec`)  
**Branch:** `cursor/save-full-worktree-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/509 (not merged)  
**Audit time:** 21.11.2026, 14:58 Avrupa/Berlin  
**Mode:** Read-only audit of that commit. No source edit, no commit, no push, no merge.

This workspace is currently `cursor/pim-catalog-foundation-c293` at `d413d13a`. The phase code was read from commit `9b86c1b7` via Git, then executed in a detached worktree at `/tmp/bz-9b86`. That worktree was removed after the test. The checkpoint commit was not moved.

Ledger file `data/master/buzzard_ordered_phases.v1.json` at this commit says every phase is `SOFTWARE_PARTIAL`, `gatePercent: 100`, `completeClaim: false`, and quotes an older vitest total of 1949/0/1. Those percentages and the 1949 figure are **not** results of this audit.

## Numbering

Two different lists exist in the same commit.

| List | Where | Count |
|------|--------|------:|
| This report | `data/master/buzzard_ordered_phases.v1.json` and `server/lib/platform/phase1`…`phase21` | 21 |
| Older plan | `BUZZARD_MASTER_DEVELOPMENT_PLAN.md` sections “Phase 1–18” | 18, **different names** |

Example: plan “Phase 8” is TecDoc. Ordered phase 8 is logistics. This report follows the 21-phase ledger only. The plan’s “COMPLETE” cells are not accepted as proof.

## How a status was chosen

`phases6to21Gate.test.mjs` only checks `percentComplete === 100` and `ok === true`. `finalizePhase` drops ids marked blocked, then can still report 100. A passing gate is not `VERIFIED_COMPLETE`.

One status per phase:

| Status | Used when |
|--------|-----------|
| VERIFIED_COMPLETE | Required behavior proved on this commit by a test that checks the behavior |
| PARTIAL | Real local code exists and does part of the job |
| SCAFFOLD_ONLY | The check is a stand-in, not the required system |
| TEST_PENDING | No test was attempted |
| NOT_IMPLEMENTED | No implementation |
| BLOCKED_EXTERNAL | The phase’s own work cannot proceed without an outside account, and local code does not yet do the job |
| BLOCKED_SECURITY | A security defect stops the phase |
| FAILED_VERIFICATION | An assertion about the phase’s behavior failed |

Missing `better-sqlite3` stopped many suites before any assertion. That is recorded as **test not executed**, not as `FAILED_VERIFICATION` of the product rule.

## Test run on this commit

Command, from `/tmp/bz-9b86` at `9b86c1b7`, 21.11.2026 13:58:47 UTC (14:58 Avrupa/Berlin):

`BUZZARD_SALES_ENABLED=0 BUZZARD_DB_PATH=/tmp/buzzard-phase-audit-9b86.db vitest run` on:

- `server/__tests__/phase1CoreIntegrity.test.mjs`
- `server/__tests__/phase2CategoryInfrastructure.test.mjs`
- `server/__tests__/phase3ProductPim.test.mjs`
- `server/__tests__/phase4SupplierAutomation.test.mjs`
- `server/__tests__/phase5PricingProfit.test.mjs`
- `server/__tests__/phase6OrderManagement.test.mjs`
- `server/__tests__/phases6to21Gate.test.mjs`

`better-sqlite3` is not installed in this machine’s `node_modules`. `server/lib/db.js` requires it. Suites that import `db.js` die at load.

| Result | Count |
|--------|------:|
| Test files | 7 failed |
| Tests | **5 passed, 11 failed**, 16 total |
| Duration | 620 ms |
| Skipped | 0 |

Passed (gate-only: `percentComplete === 100`): phase **8, 9, 14, 18, 20**.

Failed before assertion, all `MODULE_NOT_FOUND: better-sqlite3`: phase files 1–6, and gate cases **6, 7, 10, 11, 12, 13, 15, 16, 17, 19, 21**.

No full-suite run was done. The ledger’s 1949 passes are **not** evidence for `9b86c1b7`.

## Locks observed in code at `9b86c1b7`

- `server/lib/salesSafetyGate.js`: sales allowed only if every P0 flag is `"1"` and `BUZZARD_SALES_ENABLED=1`. Default is locked.
- `data/security/egress_policy.v1.json`: `default` is `DENY`.
- Phase evaluators set live checks to `ok: false` with `BLOCKED_EXTERNAL`.
- `DEV_ONLY_CHANGE_ME` is **not** in `dbAuth.js` or `identitySecurity.js` at this commit. Both require `server/lib/jwtSecret.js`.
- `POST /api/orders/dry-rehearsal` is in `server/plugins/ordersPlugin.js` at line 247.
- `server/data/**` is **not** in the commit. Phase 1’s hash check cannot be reproduced from Git alone.

## Master table

| Phase | Title | Status | What the gate actually checks | This commit’s test |
|------:|-------|--------|-------------------------------|--------------------|
| 1 | Core and data integrity | PARTIAL | 11 engines not live, sales locked, egress default DENY, sample egress blocked, config, taxonomy 50, dev-list not FAILED and exactly 6 LIVE_BLOCKED, production lock, no demo admin in production, protected files present | Not executed (sqlite module missing) |
| 2 | Categories, attributes, filters | PARTIAL | Brake alias maps to `automotive/bremssystem`, L2 profile depth, taxonomy 50, 50 L1 templates, 330 L2, 50 hub SEO | Not executed |
| 3 | Product PIM (dry) | PARTIAL | Bind category, EAN, brand, demo media blocked, origin DRY_RUN vs DEMO, dry import, search order | Not executed |
| 4 | Supplier automation | PARTIAL | API/XML/CSV adapters `networkBlocked`, registry size, dry import/sync, selection, dry order, no pre-buy. Live API forced false | Not executed |
| 5 | Pricing and profit | PARTIAL | Sample quote: cost 40, fees, VAT, €0.50 net, undercut, margins 11/7/15, loss blocked, anomaly flag. Live write forced false | Not executed |
| 6 | Order management | PARTIAL | In-memory dry pipeline, reserve/cancel, dry supplier forward, source text contains `/api/orders/dry-rehearsal`. Live submit forced false | Not executed |
| 7 | Payment and finance | PARTIAL | Sandbox auth not captured, capture fails, coupon tamper rejected, dry return, refund not issued, VAT and tax pools, tax connect disconnected. Live capture/refund/filing forced false | Not executed |
| 8 | Logistics | PARTIAL | Carrier list non-empty, shipment not live, tracking not live, address ok, return not live. Live rates forced false | Gate passed. Does not prove a carrier account |
| 9 | Textile AI | PARTIAL | Assessment `liveVerified === false` and `completeClaim === false`, recommendation line, try-on not live. Live vision forced false | Gate passed. Proves the sandbox refuses live |
| 10 | Marketplace | PARTIAL | `Array.isArray(connectors)` **or** count **or** marketplaces non-null; preflight not publishable; `validation != null`. Live publish forced false | Not executed. Predicates can pass without a valid connector |
| 11 | PIM source of truth | PARTIAL | Phase 3 `percentComplete === 100`; origin demo flags; `validation != null` **or** ok; i18n listed ≥ 30. Live publish forced false | Not executed. Does not prove one product database |
| 12 | Customer support | PARTIAL | Intent `order_status`; desk ok **or** response non-null; inbound ok **or** queued. Live inbox forced false | Not executed |
| 13 | Pusat and council | PARTIAL | Health `live === false` and live calls not unblocked; council length > 0; scorecard not live. Voice forced false | Not executed |
| 14 | AI specialists | PARTIAL | Inventory count === 17, unique namespaces, Pusat assign, refunds gated. Live council forced false | Gate passed. Count check only |
| 15 | Storefront | PARTIAL | Hub SEO ok **or** hubs ≥ 48; device `CODE_READY` **and** `completeClaim === false`; ≥ 30 locales; RTL string. CDN forced false | Gate passed. Accepts an unfinished device claim |
| 16 | Tax and compliance | PARTIAL | Sanctions: ok **or** not blocked **or** status non-null; AB27 vat ok and not enabled; DE post ok; Elster not live **or** not filed. Live filing forced false | Not executed. Sanctions predicate is weak |
| 17 | Security | PARTIAL | Readiness `diagnosticOnly`; two safety gates PASS; audit says no secrets; egress **objects exist**. Live restart forced false | Not executed. Object presence is not a deny test |
| 18 | Marketing | PARTIAL | Brand disclosure required; ≥ 2 synthetic identities; campaign draft not publishable. Live ads forced false | Gate passed |
| 19 | Admin reporting | PARTIAL | Integration status sales disabled; operational **or** connectors non-null; finance and hub snapshots non-null. Live BI forced false | Not executed |
| 20 | Performance | SCAFFOLD_ONLY | Sort 2,000 in-memory rows in under 500 ms and `liveIndex === false`. Load test forced false | Gate passed. This is not a load or production test |
| 21 | End-to-end automation | PARTIAL | Synthetic journey step count; sales locked; payment not captured; `orderAutomation` is a boolean **or** true. Production run forced false | Not executed. The automation check cannot fail |

## Totals

| Status | Phases |
|--------|-------:|
| VERIFIED_COMPLETE | **0** |
| PARTIAL | **20** |
| SCAFFOLD_ONLY | **1** (phase 20) |
| TEST_PENDING | **0** (a run was attempted; see test section) |
| NOT_IMPLEMENTED | **0** |
| BLOCKED_EXTERNAL | **0** as the sole status |
| BLOCKED_SECURITY | **0** as the sole status |
| FAILED_VERIFICATION | **0** as the sole status |

External work is still blocked **inside** phases 1, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, and 21. That does not make the whole phase `BLOCKED_EXTERNAL`, because local dry or lock code exists.

No phase is 100 percent. No phase is `VERIFIED_COMPLETE`.

## Per phase

### 1 — PARTIAL

Purpose on the ledger: core system and data integrity. The evaluator checks engine count 11, sales locked, egress DENY, taxonomy of 50, six live-blocked dev-list items, and that protected JSON files plus `buzzard.db` exist. Live API on port 3001 is listed separately and is not applied.

Implemented: those checks and the modules they call. Not in Git: `server/data`. So the hash half cannot be verified from the commit. Test did not run.

### 2 — PARTIAL

Purpose: categories, attributes, filters, 50 L1, brake alias, 330 L2 profiles, hub SEO. Code for those checks is in `phase2CategoryInfrastructure.js`. L2 translated copy is explicitly out of this phase. Test did not run.

### 3 — PARTIAL

Purpose: create and validate a product without live publish. Checks bind, EAN, brand, block demo media, mark dry-run vs demo, dry import, and a two-item sort. There is still a second catalog path (`p1CatalogPlatform`). Test did not run.

### 4 — PARTIAL

Purpose: supplier import and stock without live purchase. Adapters must have `networkBlocked === true`. Selection predicate uses `&&` then `||`, so a fallback object can pass when `picked.ok` is false. Live API is forced false. Test did not run.

### 5 — PARTIAL

Purpose: landed cost, minimum net €0.50, undercut €0.10, category margins, block a loss, report an anomaly. This is calculated on one sample record (`supplier_price` 40). It does not write a live price. Test did not run.

### 6 — PARTIAL

Purpose: order lifecycle without live supplier submit. `runDryOrderPipeline` runs in memory. The HTTP check is `ordersPlugin.js` containing the string `/api/orders/dry-rehearsal`. That route exists at line 247 of this commit. `POST /api/orders` is a different function and is behind the sales gate. Test did not run. `ORD_CANCEL_RULE` is true when no tracked id exists.

### 7 — PARTIAL

Purpose: payment, coupon, return, VAT, tax pools, no live capture or refund. Sandbox authorize must not capture. `capture` and `refundMoney` must fail. This is a lock test, not a payment integration. Test did not run.

### 8 — PARTIAL

Purpose: shipping and tracking. Gate passed. The shipment check accepts `HUMAN_GATE_REQUIRED` **or** `ok === true`, as long as `liveShipment === false`. Live rates are forced false. No carrier account was called.

### 9 — PARTIAL

Purpose: textile recommendation without a live vision model. Gate passed because the sandbox sets `liveVerified` and `completeClaim` to false. That is the opposite of a completed try-on.

### 10 — PARTIAL

Purpose: marketplace listing without live publish. Registry check passes if `connectors` is an array, including an empty one. Validation passes if the object is not null. Test did not run. Live publish is forced false.

### 11 — PARTIAL

Purpose: one product source of truth. The first check is “phase 3 reports 100”. Publish passes if `validation` is not null. That does not prove a single writer. Test did not run.

### 12 — PARTIAL

Purpose: classify and queue support mail. Intent must be `order_status` on the sample. Desk passes if `ok` or any `response`. Live IMAP/SMTP is forced false. Test did not run.

### 13 — PARTIAL

Purpose: Pusat health and council roster, no live voice. Council check is `length > 0`. Health must be not live. Test did not run.

### 14 — PARTIAL

Purpose: 17 specialist identities and gated refunds. Gate passed on `count === 17` and namespace uniqueness. Live LLM council is forced false. No live model call was made.

### 15 — PARTIAL

Purpose: storefront hubs, devices, 30 locales, RTL. Gate passed. Device check **requires** `completeClaim === false`, so an unfinished device claim is a pass. CDN warm is forced false.

### 16 — PARTIAL

Purpose: sanctions screen, AB27 VAT, German posting, Elster dry, no live filing. Sanctions passes if `ok` or `blocked === false` or `status` is not null. Elster passes if not live or not filed. Test did not run.

### 17 — PARTIAL

Purpose: security readiness without restarting the API. `SEC_EGRESS` passes when `egress.api` and `egress.storefront` are truthy, not when a forbidden host is denied. JWT static fallback is absent in this commit; that was read from the file, not proven by this test run. Live process on port 3001 was not restarted and was not probed. Test did not run.

### 18 — PARTIAL

Purpose: brand disclosure and a campaign draft that cannot publish. Gate passed. Paid ads are forced false.

### 19 — PARTIAL

Purpose: admin integration status with sales off, plus finance and SEO snapshots. `operational` **or** `connectors` is enough. Live BI is forced false. Test did not run.

### 20 — SCAFFOLD_ONLY

Purpose on the ledger: performance and resilience. The code sorts 2,000 plain objects and checks the clock. Gate passed. There is no HTTP, database, or load harness. The load-test id is forced false.

### 21 — PARTIAL

Purpose: a full journey with sales locked and no capture. `E2E_ORDER_AUTO` is `auto === true || typeof auto === "boolean"`. `isEnabled()` returns a boolean, so this check is always true. Production rehearsal is forced false. Test did not run.

## External dependencies still required

From the ledger’s critical six, and from the forced-false checks: live TecDoc, live supplier API, payment capture, money refund, Tax Connect filing, live carrier rates. Also live marketplace publish, live inbox, live voice, live vision try-on, live ads, live BI, CDN warm, and a production rehearsal. None of these were called.

## Security

At `9b86c1b7`, customer and identity JWTs use `jwtSecret.js` (random per process when unset). That removes the old `DEV_ONLY_CHANGE_ME` fallback **in this commit**. It does not prove the running API loaded that file. Phase 17’s live-restart check is still false. Port 3000 and 3001 were not touched.

## Database note

`server/data/buzzard.db` is not part of commit `9b86c1b7`. This workspace’s copy is on `cursor/pim-catalog-foundation-c293` and is gitignored. Its SHA-256 was `b07b97c7…` at the start of the audit and changed twice during the hour while this process could not load `better-sqlite3`. The writer was not identified. This audit did not copy, restore, or intentionally write that file. Do not treat any of those hashes as the checkpoint baseline.

## Next recommended task

Install nothing into the product. On a machine where `better-sqlite3` loads, re-run only the seven phase test files with `BUZZARD_DB_PATH` pointed at an empty file under `/tmp`. Then change `phases6to21Gate.test.mjs` so it asserts the behavior (locked sales, no capture, dry supplier, denied publish) instead of `percentComplete === 100`. Do that first for phase 21 and phase 10, where the predicate cannot fail or can pass on an empty array. Do not merge PR #509 as part of that.
