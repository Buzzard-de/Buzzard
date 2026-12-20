# 01 Reference vs Active

Reference commit: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3` (`origin/cursor/phases-33-50-completion-c293`)
Secondary reference: `3287e0a9a560d53a2be87ce0024981508aeb383a` (`origin/cursor/openai-realtime-provider-stack-c293`)
Pusat worktree: `/tmp/buzzard-pusat-core-c293` on `cursor/pusat-orchestrator-core-c293` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace: `/workspace` on `cursor/maltese-ui-catalog-76fd` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`

The Pusat branch and the workspace branch point at the same commit. Their working trees are not the same.

## Presence answers

| Question | Result |
|---|---|
| Reference source exists | Yes. Both named reference branches resolved. |
| Workspace contains Pusat orchestrator | No. `/workspace/server/lib/pusat` does not exist. |
| Pusat worktree contains Pusat orchestrator | Yes. Uncommitted files under `server/lib/pusat/`. |
| Other local branches | 36 local branches were scanned. |
| Other remote branches | 419 remote branches were scanned. |
| Other worktrees | 19 worktrees were listed. |
| Integrated into workspace checkout | No. Workspace lacks `server/lib/pusat` and `server/lib/buzzardNative`. |
| Executable | Partial. Vitest ran in the Pusat worktree. Several Pusat suites fail because required modules are missing. |
| Tested | Partial. 85 Vitest files ran. 10 configured test files, 9 Playwright files, and Python tests were not run. |
| Test result verified | Yes for the Vitest run recorded in this audit: 774 passed, 3 failed assertions, 6 failed files. |

## File buckets

Active comparison uses the Pusat worktree filesystem, not the workspace checkout.

| Bucket | Count |
|---|---|
| Reference and Pusat worktree | 3425 |
| Reference missing from Pusat worktree | 1693 |
| Pusat worktree not in reference | 357 |
| Other-branch only | 4751 |
| Different versions | 502 |
| Other union remainder | 110 |

`OTHER` bucket: 110 paths. These are mainly workspace locale and page files that are not in the Pusat worktree.

HEAD commit comparison, independent of uncommitted worktree files:

| Measure | Count |
|---|---|
| Common to reference and HEAD | 3375 |
| Reference not in HEAD | 1743 |
| HEAD not in reference | 344 |

Secondary reference comparison against Pusat worktree:

| Measure | Count |
|---|---|
| OpenAI reference paths also in Pusat worktree | 3341 |
| OpenAI reference paths missing from Pusat worktree | 240 |

## Critical reference files absent from the Pusat worktree

- `server/lib/pusat/runtime.js`
- `server/lib/exceptionBus.js`
- `server/lib/productService.js`
- `server/lib/productSot.js`
- `server/lib/productSotHttp.js`
- `server/lib/productSotMode.js`
- `server/lib/productSotValidator.js`
- `server/lib/commerce/connectedWorkflow.js`
- `server/lib/voice/personalVoice.js`
- `server/lib/voice/naturalSpeech.js`
- `server/lib/voice/turkishCatalog.js`
- `server/lib/voice/openaiRealtime.js`
- `server/lib/pusat/automationHealth.js`

Presence on another branch is not integration. The full missing list is in `03_MISSING_FILES.md`.
