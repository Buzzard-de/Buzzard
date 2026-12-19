# 11 Unresolved Items

Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Active Pusat branch: `cursor/pusat-orchestrator-core-c293` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace branch: `cursor/maltese-ui-catalog-76fd` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`

MASTER_AUDIT_STATUS = INCOMPLETE

No source file was changed. Required follow-up is listed only as audit evidence. This audit does not start that work.

## Missing from Pusat worktree, present on reference

| Path | Source branch | Active branch | Missing link | Reason | Evidence | Required work |
|---|---|---|---|---|---|---|
| `server/lib/pusat/runtime.js` | `phases-33-50` | Pusat worktree | Runtime entry | File absent | Tests fail with `Cannot find module '../lib/pusat/runtime'` | Integrate only after a later approved development task |
| `server/lib/exceptionBus.js` | `phases-33-50` | Pusat worktree | Exception management to orchestrator | File absent | Reference worktree has the file; Pusat and workspace do not | Same |
| `server/lib/commerce/connectedWorkflow.js` | `phases-33-50` | Pusat worktree | Orchestrator test workflow | File absent | `pusatOrchestrator.test.mjs` cannot load it | Same |
| `server/lib/productService.js` | `phases-33-50` | Pusat worktree | Product engine | File absent | Reference missing list | Same |
| `server/lib/productSot.js` | `phases-33-50` | Pusat worktree | Product source of truth | File absent | Reference missing list | Same |
| `server/lib/buzzardNative/core/council17.js` | `phases-33-50` | Pusat worktree | 17-agent council runner | File absent | Test cannot find `council17.js` | Same |
| `server/lib/voice/personalVoice.js` | `phases-33-50` | Pusat worktree | Orchestrator speech | File absent | Lazy require in `orchestrator.js` | Same |
| `server/lib/voice/naturalSpeech.js` | `phases-33-50` | Pusat worktree | Council speech | File absent | Lazy require in `orchestrator.js` | Same |
| `server/lib/voice/turkishCatalog.js` | `phases-33-50` | Pusat worktree | Council catalog | File absent | Lazy require in `orchestrator.js` | Same |
| `server/lib/pusat/automationHealth.js` | `phases-33-50` | Pusat worktree | Runtime health module | File absent | Present only on reference worktree | Same |
| `server/lib/finance/pspCaptureRefundGate.js` | `phases-33-50` | Pusat worktree | Refund gate | File absent | Reference has the file | Same |
| `server/lib/logistics/v5/trackingNormalize.js` | `phases-33-50` | Pusat worktree | Tracking engine | File absent | Reference has the file | Same |
| `server/lib/buzzardNative/core/tax/vatEngine.js` | `phases-33-50` | Pusat worktree | VAT engine | File absent | Reference has the file | Same |
| `server/lib/buzzardNative/engines/digitalHumanAdapter.js` | `phases-33-50` | Pusat worktree | Digital human adapter | File absent | Reference has the file | Same |
| `public/council/pusat-office/desk.png` | reference worktree | Pusat worktree | Office asset | File absent | Reference listing | Same |
| `public/council/pusat-office/sheet.png` | reference worktree | Pusat worktree | Office asset | File absent | Reference listing | Same |

The full reference-missing path list is in `03_MISSING_FILES.md` and contains 1693 paths.

## Partial or blocked links

| Item | Source | Active | Missing link | Reason | Evidence | Required work |
|---|---|---|---|---|---|---|
| Orchestrator → Council | Pusat worktree | Pusat worktree | `council.js` call | `holdCouncil` uses durable meeting store only | No `require("./council")` in orchestrator | Later integration review |
| Orchestrator → Esat | Pusat worktree | Pusat worktree | Direct Esat call | Esat is reached through dispatch and Aslan, not orchestrator require | `orchestrator.js` require list | Later integration review |
| Exception Management → Orchestrator | Reference | Pusat worktree | `exceptionBus.js` | File missing and no orchestrator call | File absence | Later integration review |
| CategoryExperts runtime from orchestrator | Pusat worktree | Pusat worktree | Orchestrator call | Module exists and uses shared memory, orchestrator does not load it | Require search | Later integration review |
| Amelia/Adrian/Mira/Leon media | Identity registry | Pusat worktree | Portraits, models, voices | Assets absent | `public/council` listing | Later asset task |
| Payment engine live use | `render.yaml` | Pusat and workspace | Sales unlock | Sales flag remains `"0"` | `render.yaml` and `salesMode.js` | Leave locked |
| `pusatCoreStabilization.test.mjs` | Pusat worktree | Pusat worktree | Failed assertion | `Cannot read properties of null (reading 'id')` | Vitest result | Later defect review |

## Workspace-only files not on Pusat worktree

These exist on the dirty workspace and were not treated as Pusat integration:

- `server/lib/commerce/competitorPriceNotes.js`
- `server/lib/siteContact.js`
- `server/lib/customer/customerPrivacyControl.js`

## Not executed

| Item | Status | Why unresolved |
|---|---|---|
| Playwright 9 specs | NOT_RUN | Audit did not start browser tests |
| Python tests, 68 files | NOT_RUN | Pass/fail count UNKNOWN |
| 10 excluded Node test files | NOT_RUN | Excluded by `vitest.config.ts` |
| Live `/api/health` and Pusat health | NOT_RUN | No service listening |
| Full API route enumeration | UNKNOWN | Plugin files exist; every route was not listed |
| Paid provider live status | UNKNOWN | No credential purchase or live call |

## Other-branch code

4751 paths exist only on other scanned branches. They are not active integration. Samples are in `10_BRANCH_COMPARISON.md` and the CSV column `other_branches_sample`.

## Counts that remain unknown

- Python passed/failed/skipped: UNKNOWN
- Playwright passed/failed/skipped: UNKNOWN
- Live health result: UNKNOWN
- Exact API route total: UNKNOWN

Unknown values are not reported as zero.
