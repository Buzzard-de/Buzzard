# 18 Final Reconciliation

MASTER_AUDIT_STATUS = COMPLETE

This reconciliation was read-only. Reports 00-11 were not modified. Source code changes: 0. Commit: 0. Push: 0. Merge: 0. Deploy: 0.

## Acceptance scores

| # | Criterion | Score | Evidence |
|---|---|---|---|
| 1 | Prior 4,413 unique blob count reproduced | PASS | Prior programming CSV, same exclusions, unique blobs = 4413. See report 12. |
| 2 | Prior 1,241,906 source-code lines reproduced | PASS | Same method, unique-blob code lines = 1241906. See report 12. |
| 3 | Every reference file is in the inventory | PASS | phases-33-50 tree 5118 paths, openai-realtime 3581, HEAD 3719: 0 missing from `02_COMPLETE_FILE_INVENTORY.csv`. |
| 4 | The 110-path gap is fully explained | PASS | 3425+1693+357+4751 = 10226. Union 10336. Difference 110. All 110 are bucket OTHER. See report 13. |
| 5 | All reachable branch and worktree sources were scanned | PASS | 455 branch refs scanned, 0 unreadable, 10215 branch paths all present in the prior inventory. 20 worktrees listed. Dirty worktree paths enumerated. 4123 unique dirty worktree paths are outside the prior union and are listed in report 14. |
| 6 | Git LFS, submodule, and missing-history status explained | PASS | Not shallow. No submodules. LFS file count 0. 11 unreachable objects recorded as UNKNOWN. See report 14. |
| 7 | Test failure causes determined | PASS | Three assertion names, six failed files, Playwright block reasons, and Python collection fault plus retry result are in report 15. |
| 8 | API routes listed | PASS | Pusat Express literal routes 746, Next GET routes 2, phases-only routes 32, dirty-worktree routes absent from those sets 241. Inventory rows: 1021. Nonliteral Express registrations on Pusat: 0. See report 16. |
| 9 | Safe health checks completed | PASS | 35 public GET health/status endpoints returned 200. Admin Pusat health GET returned 401. Write methods were not called. See report 17. |
| 10 | Main workspace and database unchanged | PASS | Workspace dirty paths 185, porcelain SHA-256 `885beae5050d373051b057f7fca081e01f843925c29a38847f6b247cc9534335`. Main DB SHA-256 `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`. Prior reports 00, 02, and 11 hashes unchanged: True. |

## Scope difference

The reproduced 4,413 / 1,241,906 count belongs to HEAD `682e3a5c` plus the 13 December missing-path set. It does not belong to current phases-33-50 alone.

Current phases-33-50 recount with the same method: 2,401 unique programming blobs and 224,104 code lines.

Current openai-realtime recount: 1,953 unique programming blobs and 155,997 code lines.

Current HEAD recount: 1,837 unique programming blobs and 154,934 code lines.

These lower current totals are scope differences. They were not normalized to 1,241,906.

## 110-path arithmetic

3,425 + 1,693 + 357 + 4,751 = 10,226.

Reported union: 10,336.

Difference: 110.

All 110 paths are bucket `OTHER` in the prior inventory. 104 are untracked workspace files. 6 are ignored workspace files. None of the 110 is in the prior programming-code count. Two of them, `ga.json` and `lb.json`, also exist on other branches with different blobs. They were excluded from `OTHER_BRANCH_ONLY` because that bucket required the path to be absent from the workspace.

## Locks

- Workspace `render.yaml` `BUZZARD_SALES_ENABLED` remains `"0"`.
- Runtime commerce health reported sales disabled.
- `STOCK_BUY` remains blocked in `commerceRiskGates.js` and `pusatCorePlugin.js`.
- `PUSAT_RUNTIME_HEALTHY` was not created.

## Side effect

The unauthenticated GET to `/api/admin/pusat/health` appended one denial row to the Pusat worktree security log. The main workspace database and the 185 dirty workspace paths were unchanged.

## Stop

One audit pass and one verification of the recorded counts were completed. No new development phase was started.

