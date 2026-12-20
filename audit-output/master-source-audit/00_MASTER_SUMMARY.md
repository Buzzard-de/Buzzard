# 00 Master Summary

MASTER_AUDIT_STATUS = INCOMPLETE

This audit is read-only. Source files were not modified. Reports were written only under `audit-output/master-source-audit/`.

## Commits and branches

| Role | Ref | Commit |
|---|---|---|
| Reference | `origin/cursor/phases-33-50-completion-c293` | `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3` |
| Secondary reference | `origin/cursor/openai-realtime-provider-stack-c293` | `3287e0a9a560d53a2be87ce0024981508aeb383a` |
| Pusat worktree branch | `cursor/pusat-orchestrator-core-c293` | `76c3d80373b93af45cd3fdf77642afae0372c5d6` |
| Workspace checkout | `cursor/maltese-ui-catalog-76fd` | `76c3d80373b93af45cd3fdf77642afae0372c5d6` |

Both named reference branches exist. No substitute branch was used.

Workspace dirty paths at audit time: 185. Pusat worktree HEAD is the same commit as the workspace checkout, but the Pusat worktree contains uncommitted Pusat files that the workspace checkout does not have.

## Numeric totals

| Measure | Count |
|---|---|
| Reference `phases-33-50` files | 5118 |
| Secondary reference `openai-realtime` files | 3581 |
| Git HEAD `76c3d803` files | 3719 |
| Workspace worktree files, excluding skipped dirs | 3814 |
| Pusat worktree files, excluding skipped dirs | 3782 |
| Union of inventoried paths | 10336 |
| Reference paths also in Pusat worktree | 3425 |
| Reference paths missing from Pusat worktree | 1693 |
| Pusat worktree paths not in reference | 357 |
| Reference paths missing from workspace worktree | 1763 |
| Paths only on other branches | 4751 |
| Paths with different versions | 502 |
| Local branches | 36 |
| Remote branches | 419 |
| Tags | 2 |
| Worktrees | 19 |
| Unreachable scanned refs | 0 |
| Pusat `server/__tests__/*.test.mjs` on disk | 95 |
| Vitest files collected | 85 |
| Vitest files excluded by config | 10 |
| Vitest tests executed | 777 |
| Vitest passed | 774 |
| Vitest failed assertions | 3 |
| Vitest failed files | 6 |
| Vitest skipped/pending | 0 |
| Playwright files present | 9 |
| Playwright executed this audit | 0 |
| Python tests executed this audit | 0 |

Skipped walk directories: `.git`, `node_modules`, `.next`, `out`, `coverage`, `test-results`, `__pycache__`, `.turbo`. Those directories are not included in worktree file counts.

`OTHER` bucket count is 110. These paths are in the union but are not reference-and-Pusat, reference-missing, Pusat-only, or other-branch-only. Sample paths include workspace locale pages such as `app/[locale]/kontakt/page.tsx`. They are workspace or secondary-reference paths that are not in the Pusat worktree.

CSV SHA-256: `52554c969c04bb8e6a5319873f8598983fcb191d34472668707faea6d51d0f41`

Pusat worktree file count is 3782. SHA-256 was recorded for 3781 of those files. The path without a file hash is the symlink `intelligence/buzzard_ki_gesamt/snapshots/latest`.

## Module classification totals

From the 50 requested systems: COMPLETE 0, PARTIAL 16, CODE_ONLY 26, BLOCKED 1, MISSING 4, NOT_IMPLEMENTED 3.

## What is actually present

The Pusat worktree contains `server/lib/pusat/orchestrator.js`, `durableTaskQueue.js`, `idempotencyService.js`, `memory.js`, `humanApproval.js`, `meetings.js`, `categoryExperts.js`, and `council.js`.

The workspace checkout does not contain `server/lib/pusat` or `server/lib/buzzardNative`.

The reference tree contains `server/lib/pusat/runtime.js`, `server/lib/exceptionBus.js`, `server/lib/productService.js`, `server/lib/productSot.js`, and `server/lib/commerce/connectedWorkflow.js`. Those files are absent from both the Pusat worktree and the workspace checkout.

## Test result from this audit

Command: `npx vitest run` in `/tmp/buzzard-pusat-core-c293`.

- `pusatGroupB.test.mjs`: 7 passed
- `pusatGroupC.test.mjs`: 9 passed
- `pusatGroupD.test.mjs`: 55 passed
- Failed files: `buzzardNative17AgentCouncil.test.mjs` missing `council17.js`; `items36to55Pusat.test.mjs` missing `runtime.js`; `pusatOrchestrator.test.mjs` missing `connectedWorkflow.js`; `pusatCouncil.test.mjs` one failed assertion because `runtime.js` is missing; `pusatIdempotency.test.mjs` one failed assertion because `runtime.js` is missing; `pusatCoreStabilization.test.mjs` one failed assertion.

Playwright and Python suites were not executed. Their results are not treated as passed.

## Why the audit status is INCOMPLETE

- Every API route was not enumerated.
- Playwright, Python, and live service health were not executed.
- Some module filenames required a second filename search because the first probe name was absent.
- Runtime behavior of modules that exist only as files was not fully executed.

Named gaps are listed in `11_UNRESOLVED_ITEMS.md`. No development work was started.
