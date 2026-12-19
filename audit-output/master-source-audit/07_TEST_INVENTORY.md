# 07 Test Inventory

Reference commit: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Active Pusat worktree branch: `cursor/pusat-orchestrator-core-c293` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace branch: `cursor/maltese-ui-catalog-76fd` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`

This result is from the Vitest run executed during this audit. Older report counts were not reused.

## Current Vitest result

Command: `npx vitest run` in `/tmp/buzzard-pusat-core-c293`

| Measure | Count |
|---|---|
| Test files collected | 85 |
| Tests executed | 777 |
| Passed | 774 |
| Failed assertions | 3 |
| Pending/skipped/todo | 0 |
| Failed files | 6 |
| Disk `server/__tests__/*.test.mjs` | 95 |
| Excluded by `vitest.config.ts` | 10 |
| Playwright specs present | 9 |
| Playwright executed | 0 |
| Python test files found (`test_*.py` / `*_test.py`) | 68 |
| Python tests executed | 0 |

Failed assertions: 3. Three files failed before any assertion ran: `buzzardNative17AgentCouncil.test.mjs`, `items36to55Pusat.test.mjs`, and `pusatOrchestrator.test.mjs`. Those load failures are file failures, not extra passed tests.

## Failed files

- `buzzardNative17AgentCouncil.test.mjs`: status `failed`, assertions 0, passed 0, failed 0. Cannot find module '../lib/buzzardNative/core/council17.js'
- `items36to55Pusat.test.mjs`: status `failed`, assertions 0, passed 0, failed 0. Cannot find module '../lib/pusat/runtime'
- `pusatCoreStabilization.test.mjs`: status `failed`, assertions 7, passed 6, failed 1. 
- `pusatCouncil.test.mjs`: status `failed`, assertions 6, passed 5, failed 1. 
- `pusatIdempotency.test.mjs`: status `failed`, assertions 7, passed 6, failed 1. 
- `pusatOrchestrator.test.mjs`: status `failed`, assertions 0, passed 0, failed 0. Cannot find module '../lib/commerce/connectedWorkflow.js'

## Excluded and not run

- `server/__tests__/part24ProductionReleaseReadiness.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part27OperationalFinalization.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part28FinalGoLiveReadiness.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part29FinalPreLaunchAudit.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part30FinalOperationalReadiness.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part31FinalLaunchGovernance.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part32FinalControlRecovery.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part33FinalPreLaunchControl.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part34FinalLaunchControl.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN
- `server/__tests__/part35FinalProductionGovernance.test.mjs`: present, excluded from Vitest, not executed. Result: NOT_RUN

Playwright files, all NOT_RUN:
- `e2e/account-shell.spec.ts`
- `e2e/admin-pim-core.spec.ts`
- `e2e/admin.spec.ts`
- `e2e/commerce-readiness.spec.ts`
- `e2e/commerce-security.spec.ts`
- `e2e/commerce-storefront.spec.ts`
- `e2e/customer-journey.spec.ts`
- `e2e/gap-closure.spec.ts`
- `e2e/storefront-bridge.spec.ts`

Python tests were not executed. Their pass/fail counts are UNKNOWN, not zero.

## Collected Vitest files

| File | Status | Assertions | Passed | Failed | Pending |
|---|---|---|---|---|---|
| `a01a02AuditPath.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `aiOrchestrator.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `approvedLocalGaps.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `b2bSupplierResearchBoundary.test.mjs` | passed | 11 | 11 | 0 | 0 |
| `batch18PriceModel.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `batch19OfferSchema.test.mjs` | passed | 7 | 7 | 0 | 0 |
| `batch20SandboxIntegration.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `batch21Concurrency.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `batch22OfferIdentity.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `batch23TechnicalRemediation.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `buzzardNative17AgentCouncil.test.mjs` | failed | 0 | 0 | 0 | 0 |
| `categoryVisibility.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `commerceCoupon.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `csrf.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `gapClosure.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `globalAuthMiddleware.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `homeCategoryLocale.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `humanApproval.test.mjs` | passed | 1 | 1 | 0 | 0 |
| `idorGuard.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `internalCompletionLocks.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `items36to55Pusat.test.mjs` | failed | 0 | 0 | 0 | 0 |
| `jobLock.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `jobScheduler.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `kfzAdminLocale.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `localeCatalogs.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `m01m02Approval.test.mjs` | passed | 9 | 9 | 0 | 0 |
| `m03CustomerProjection.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `m04CountryValidation.test.mjs` | passed | 9 | 9 | 0 | 0 |
| `m05OrderConsistency.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `m06MarketRouteClass.test.mjs` | passed | 9 | 9 | 0 | 0 |
| `m07OrderAuditEvent.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `m08MoneyCents.test.mjs` | passed | 17 | 17 | 0 | 0 |
| `m09CountryCodeStatus.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `m10CountryEquality.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `m11ShipmentFindings.test.mjs` | passed | 15 | 15 | 0 | 0 |
| `m11StartupMigration.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `part10Foundation.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `part11Foundation.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `part12Foundation.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `part13Foundation.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `part15ProductCatalog.test.mjs` | passed | 16 | 16 | 0 | 0 |
| `part15RealSupplierConnector.test.mjs` | passed | 21 | 21 | 0 | 0 |
| `part16TechnicalCompletion.test.mjs` | passed | 23 | 23 | 0 | 0 |
| `part17OperationsReadiness.test.mjs` | passed | 19 | 19 | 0 | 0 |
| `part18CustomerStorefrontReadiness.test.mjs` | passed | 23 | 23 | 0 | 0 |
| `part19CustomerExperienceReadiness.test.mjs` | passed | 20 | 20 | 0 | 0 |
| `part20AdminBackofficeReadiness.test.mjs` | passed | 14 | 14 | 0 | 0 |
| `part21SecurityObservabilityReadiness.test.mjs` | passed | 18 | 18 | 0 | 0 |
| `part22ProductQualityHardening.test.mjs` | passed | 23 | 23 | 0 | 0 |
| `part23SupplierIntegrationReadiness.test.mjs` | passed | 35 | 35 | 0 | 0 |
| `part25ProductionNextReadiness.test.mjs` | passed | 20 | 20 | 0 | 0 |
| `part26FinalProductionHardening.test.mjs` | passed | 42 | 42 | 0 | 0 |
| `part5Foundation.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `part6Foundation.test.mjs` | passed | 22 | 22 | 0 | 0 |
| `part7Foundation.test.mjs` | passed | 11 | 11 | 0 | 0 |
| `part8Foundation.test.mjs` | passed | 17 | 17 | 0 | 0 |
| `part9Foundation.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `phase10Boundary.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `phase10Identity.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `phase10Review.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `phase10Suggestion.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `phase11Projection.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `phase12Preview.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `phase13Draft.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `phase14Change.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `phase15Explanation.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `phase9Acceptance.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `phases33to50Local.test.mjs` | passed | 11 | 11 | 0 | 0 |
| `pimCatalogFoundation.test.mjs` | passed | 14 | 14 | 0 | 0 |
| `productLocale.test.mjs` | passed | 4 | 4 | 0 | 0 |
| `pusatCoreStabilization.test.mjs` | failed | 7 | 6 | 1 | 0 |
| `pusatCouncil.test.mjs` | failed | 6 | 5 | 1 | 0 |
| `pusatEsatIdempotency.test.mjs` | passed | 8 | 8 | 0 | 0 |
| `pusatGroupB.test.mjs` | passed | 7 | 7 | 0 | 0 |
| `pusatGroupC.test.mjs` | passed | 9 | 9 | 0 | 0 |
| `pusatGroupD.test.mjs` | passed | 55 | 55 | 0 | 0 |
| `pusatHuman.test.mjs` | passed | 1 | 1 | 0 | 0 |
| `pusatIdempotency.test.mjs` | failed | 7 | 6 | 1 | 0 |
| `pusatOrchestrator.test.mjs` | failed | 0 | 0 | 0 | 0 |
| `rateLimitStore.test.mjs` | passed | 2 | 2 | 0 | 0 |
| `rbac.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `routePermissions.test.mjs` | passed | 6 | 6 | 0 | 0 |
| `securityLog.test.mjs` | passed | 3 | 3 | 0 | 0 |
| `supplierSync.test.mjs` | passed | 5 | 5 | 0 | 0 |
| `teamLocalIntegration.test.mjs` | passed | 17 | 17 | 0 | 0 |

## Suite notes

- `pusatGroupB.test.mjs`: 7 passed. Real Pusat modules, isolated SQLite.
- `pusatGroupC.test.mjs`: 9 passed. Asset and voice-gate checks. Personal ONNX files are absent.
- `pusatGroupD.test.mjs`: 55 passed. Orchestrator, recovery, memory, STOCK_BUY block.
- `pusatEsatIdempotency.test.mjs`: 8 passed.
- Passing tests do not prove missing modules such as `runtime.js`, `council17.js`, or `connectedWorkflow.js`.
- Mock vs real: Pusat group tests call local modules. Provider, payment, and supplier live calls were not observed in this run.
