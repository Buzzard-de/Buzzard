# 06 Pusat Integration Map

Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Active Pusat worktree: `cursor/pusat-orchestrator-core-c293` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace: Pusat modules absent

SHA-256:

- `orchestrator.js` `a961a7c9a48ecc6fc42f2aa6ee76abe31658cc6f9468dc7bdaea6fa863dfb343`
- `durableTaskQueue.js` `0b367a572569dac96f40b11795ab510997ef90471f20aac324f5158deb9dad86`
- `idempotencyService.js` `5b9353612aebd4a20da399aab749a9d8904da0aa1ead0b4addde74310f76468b`
- `memory.js` `87e76c598a4cd29138a363c98e3fb7e5b39e0254a0119141d11981ea4b9e04e3`
- `humanApproval.js` `6a95e9edcd6af6307c1305bbcf3c379344ff2fc4b67461f538b89f5e4386b62c`
- `esatBey.js` `37b3c9e9e39f6aa32e01acf33f7ad4dd4504e734b84a74637df9511330d7dc4e`

## Module presence

| Module | Pusat worktree | Workspace | Reference |
|---|---|---|---|
| `orchestrator.js` | Present | Absent | Present |
| `durableTaskQueue.js` | Present | Absent | Present |
| `idempotencyService.js` | Present | Absent | Present |
| `memory.js` | Present | Absent | Present |
| `humanApproval.js` | Present | Absent | Present |
| `meetings.js` | Present | Absent | Present |
| `categoryExperts.js` | Present | Absent | Present |
| `council.js` | Present | Absent | Present |
| `identityRegistry.js` | Present | Absent | Present |
| `permissionEngine.js` | Present | Absent | Present |
| `specialistDispatch.js` | Present | Absent | Present |
| `dispatchVerify.js` | Present | Absent | Present |
| `esatBey.js` | Present | Absent | Present |
| `exceptionBus.js` | Absent | Absent | Present |
| `runtime.js` | Absent | Absent | Present |
| `automationHealth.js` | Absent | Absent | Present |
| Task recovery | `queue.recoverOnStartup` in orchestrator construction | Absent | Present |
| Shared memory | `memory.putShared` / `readShared` | Absent | Present |
| Personal memory | `memory.putPersonal` / `getPersonal` | Absent | Present |
| Audit logging | Esat `securityAudit` path and general `audit.js` | General audit present | Present |
| Runtime health | `orchestrator.status()` and `/api/admin/pusat/health` | Absent | `automationHealth.js` also present on reference |

## Call chains

Import alone was not treated as integration. The chain below is from function calls in the Pusat worktree source.

| # | Link | Result | Evidence |
|---|---|---|---|
| 1 | Orchestrator → Idempotency | Connected | `createOrchestrator` opens SQLite and calls `createIdempotencyService`. `schedule` calls `beginSync`. Completion and failure call `completeSync` / `failSync`. |
| 2 | Orchestrator → Durable Queue | Connected | `createDurableTaskQueue({ dbPath })` at construction. Tasks are queued and ticked through that queue. |
| 3 | Orchestrator → Personal Memory | Connected | `rememberTask` calls `memory.putPersonal("pusat", ...)` and reads back. Write failure returns `MEMORY_WRITE_FAILED` or `MEMORY_STATE_MISMATCH`. |
| 4 | Orchestrator → Shared Memory | Connected | After a completed task, `memory.putShared` writes a `TASK_RESULT`. Failure calls `queue.failClosed`. |
| 5 | Orchestrator → Human Approval | Connected | `createApprovalCenter` at construction. `HUMAN_GATE_REQUIRED` calls `approvalCenter.submit` and blocks the task. Approval DB failure returns `APPROVAL_DB_BLOCKED`. |
| 6 | Orchestrator → Specialist Dispatch | Connected | `executeTask` calls `dispatch({ agentId, kind, input })`, then `verifyDispatch`. |
| 7 | Orchestrator → Council | Partial | `holdCouncil` opens `${dbPath}.meetings` through `openDurableFile`. Orchestrator does not require `council.js` or `meetings.js`. `analyzeCouncil` is a local language-model helper, not the council roster. |
| 8 | Orchestrator → Esat Security | Not connected | `orchestrator.js` does not require `esatBey`. Esat is called from `specialistDispatch` for `SECURITY_STATUS` and from `aslanBey`. |
| 9 | Council → Shared Memory | Connected inside council module | `createCouncilMemory` creates a memory store and `readShared` calls `store.readShared`. Orchestrator does not call `createCouncilMemory`. |
| 10 | CategoryExperts → Shared Memory | Connected inside category module | `createCategoryExperts` creates a memory store and `readShared` calls `store.readShared`. Orchestrator does not require `categoryExperts.js`. |
| 11 | Task Recovery → Durable Queue | Connected | Construction calls `queue.recoverOnStartup`. Failure closes stores and throws `RECOVERY_FAILED`. |
| 12 | Exception Management → Orchestrator | Not connected | `exceptionBus.js` is absent. `esatBey.watchException` exists, but orchestrator does not call it. |

## Error behavior observed in source

- Missing memory DB during construction closes the queue and rethrows.
- Approval DB failure closes memory and queue and throws `APPROVAL_DB_BLOCKED`.
- Recovery failure closes memory, approval, idempotency, and queue, then throws `RECOVERY_FAILED`.
- `STOCK_BUY` dispatch returns `BLOCKED` and `purchased: false`.
- Voice paths lazily require missing files `personalVoice.js`, `naturalSpeech.js`, and `turkishCatalog.js`. Those calls fail if speech is requested.
- `holdCouncil` refuses a path ending in `buzzard.db` with `PRODUCTION_DB_LOCKED`.

## HTTP surface

`server/server.js` loads every `server/plugins/*.js` file that exports `register`. `pusatCorePlugin.js` registers:

- `GET /api/admin/pusat/health`
- `POST /api/admin/pusat/route`

The plugin reports `live: false`, `voiceIntegrated: false`, and `runtimeHealthyClaimed: false`. `PUSAT_RUNTIME_HEALTHY` was unset in this environment. The API process was not listening during the audit, so these routes were not called.

## Classification

Pusat core on the Pusat worktree is PARTIAL. It is absent from the workspace checkout.
