# 10 Branch Comparison

Audit source commits:

- Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
- Secondary reference: `3287e0a9a560d53a2be87ce0024981508aeb383a`
- Pusat and workspace HEAD: `76c3d80373b93af45cd3fdf77642afae0372c5d6`

## Reference branch check

| Requested ref | Resolved commit | Status |
|---|---|---|
| `origin/cursor/phases-33-50-completion-c293` | `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3` | Present |
| `origin/cursor/openai-realtime-provider-stack-c293` | `3287e0a9a560d53a2be87ce0024981508aeb383a` | Present |

Local branch `cursor/phases-33-50-completion-c293` also exists. Local branch `cursor/pusat-orchestrator-core-c293` exists and is checked out at `/tmp/buzzard-pusat-core-c293`.

## Counts

- Local branches: 36
- Remote branches: 419
- Unique commits scanned: 418
- Unreachable refs during scan: 0
- Tags: `catalog-snapshot-2026-08-08` @ `1bed1db7`, `snapshot-2026-08-08-final` @ `bcb0414d`

## Worktrees

| Path | HEAD | Branch |
|---|---|---|
| `/workspace` | `76c3d803` | `cursor/maltese-ui-catalog-76fd` |
| `/tmp/buzzard-pusat-core-c293` | `76c3d803` | `cursor/pusat-orchestrator-core-c293` |
| `/tmp/buzzard-pusat-source-c293` | `b698fd6b` | detached |
| `/tmp/buzzard-head-baseline-c293` | `76c3d803` | detached |
| `/home/ubuntu/buzzard-dh-teams/t0` | `e7f53b2b` | `cursor/dh-t0-coordinator-c293` |
| `/home/ubuntu/buzzard-dh-teams/t1` | `e7f53b2b` | `cursor/dh-t1-character-assets-c293` |
| `/home/ubuntu/buzzard-dh-teams/t2` | `e7f53b2b` | `cursor/dh-t2-avatar-motion-c293` |
| `/home/ubuntu/buzzard-dh-teams/t3` | `e7f53b2b` | `cursor/dh-t3-hearing-stt-c293` |
| `/home/ubuntu/buzzard-dh-teams/t4` | `e7f53b2b` | `cursor/dh-t4-speech-lipsync-c293` |
| `/home/ubuntu/buzzard-dh-teams/t5` | `e7f53b2b` | `cursor/dh-t5-realtime-media-c293` |
| `/home/ubuntu/buzzard-dh-teams/t6` | `e7f53b2b` | `cursor/dh-t6-persona-brain-c293` |
| `/home/ubuntu/buzzard-worktrees/save-full-worktree-c293` | `e7f53b2b` | `cursor/autonomous-dev-system-c293` |
| `/home/ubuntu/buzzard-worktrees/tractor-agri-category` | `ca1a34b6` | `cursor/tractor-agri-card-visuals-c293` |
| `/tmp/buzzard-530-527` | `7f890633` | detached |
| `/tmp/buzzard-integrate-c293` | `682e3a5c` | detached |
| `/tmp/buzzard-phase2-release` | `282e3315` | `cursor/phase2-ui-release-c293` |
| `/tmp/buzzard-phase3` | `3ed5c4f7` | `cursor/phase3-functional-flows-c293` |
| `/tmp/buzzard-phase4` | `e2872323` | `cursor/phase4-security-compliance-c293` |
| `/tmp/buzzard-phase5` | `9825c225` | `cursor/phase5-deploy-isolation-c293` |
| `/tmp/pr-525-526` | `7f890633` | `cursor/phase2-phase3-integrated-c293` |

## Other-branch unique paths

4751 paths exist on at least one scanned branch and do not exist in the reference commit, HEAD commit, workspace worktree, or Pusat worktree.

Largest prefixes:

- `server/lib`: 503
- `public/images`: 477
- `exports/phase2-baseline-freeze-2026-08-22`: 442
- `exports/phase2-p1-komplett-2026-08-22`: 419
- `intelligence/buzzard_ai_complete`: 240
- `server/__tests__`: 201

These paths are `OTHER_BRANCH`. They are not active integration.
