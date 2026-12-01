# Phase 32 closeout

Status: COMPLETE. Remaining failures are classified below. Phase 33 was not started. PR #518 and PR #515 were not merged.

Times are Europe/Berlin on 1 December 2026.

## Baseline

- Branch: `cursor/phase-32-test-recovery-c293`.
- Baseline commit: `40f6a24b62eb8800cc7e761030117be485a231d1` ("Stabilize the Phase 32 test baseline without opening sales.").
- Closeout implementation commit: `a4679da5a249c364be416e54b5e3a121ea719638`.
- That commit is a descendant of Phase 31 `05023ee1` and of PR #515.
- PR #518 is OPEN. Base is `cursor/237-morning-status-c293`. It is stacked on PR #515.
- The working tree was clean before this closeout. No reset was used.

## Sales lock

Sales stayed closed.

- `server/lib/salesMode.js` and `server/lib/salesSafetyGate.js` are not in this diff.
- With `BUZZARD_SALES_ENABLED=0` and the gate bypass removed, `isSalesEnabled()` is false and `evaluateSalesGate()` is `LOCKED` / `allowed: false`.
- The Vitest config still injects `BUZZARD_SALES_GATE_BYPASS=1` for the unit runner. That line was not added or removed.
- Playwright ran with `BUZZARD_SALES_ENABLED=0`. The commercial checkout spec expects `salesEnabled: false` and passed.
- No deploy, no merge, no production credential, and no live supplier call from this closeout.

## Full Vitest

| Run | Passed | Failed | Skipped | Notes |
| --- | ---: | ---: | ---: | --- |
| Previous closeout baseline | 2295 | 17 | 1 | 13 files, 4 worker timeouts, 496.77s, exit 1 |
| Recorded run after these fixes | 2309 | 3 | 1 | 2 files, 3 worker `onTaskUpdate` timeouts, 463.57s, exit 1 |

Command: `npx vitest run`

Recorded run started 21:19 and ended 21:26. Exit 1. Log: the suite that matches this commit's timeouts (the later suite that raised the lock-test timeout to 200s was not kept, because that wait made other voice tests time out).

## Issue results

| Issue | Class | What was done |
| --- | --- | --- |
| Checkout identity in `masterIntegrationPhase3` | FIXED | The identity and snapshot code already run after a customer-owned checkout. The tests called `startCheckout` with no customer, so the IDOR guard returned before the conflict check. The tests now use one synthetic customer and still expect a guest start to be `auth_required`. Sales stay false and payment stays uncaptured. `npx vitest run server/__tests__/masterIntegrationPhase3.test.mjs`: 7 passed. |
| Phase 1 integrity score | BLOCKED | `evaluatePhase1CoreIntegrity()` scores 91.7 because 11 of 12 checks pass. `CORE_PROTECTED_DATA` fails: gitignored `server/data/buzzard.db` is present and its SHA-256 does not match the checkpoint, so the other protected files are `UNEXPECTEDLY_MISSING` rather than `ABSENT_IN_CLEAN_CHECKOUT`. The scorer is doing what the tests describe. The database was not deleted and the baseline was not rewritten. |
| Council speech | FIXED | Pusat has `data/models/avatars/pusat.glb`, so that clip is `is3d: true` and `assetStatus: PARTIAL`. The other voiced clips stay `BLOCKED_ASSET`. The convene assertion now matches the asset check already in the same file. The specialist test passed in 159.47s and again inside the full suite. |
| Pusat transcript (`Buzard`) | VERIFIED | `npx vitest run server/__tests__/pusatTalk.test.mjs -t "hears Antalia"` passed. The transcript contained `buzzard`. No post-hoc replacement was added. The same test passed inside the recorded full suite. |
| `rtc.exchange` export | FIXED | `exchange` and `reconnect` are exported. They send the real wav through the existing loopback peer and set `mediaVerified` only when that exchange returns `ok`, the byte count matches, and `internet` is false. An empty input stays `mediaVerified: false`. `ice` on the loopback result used by `councilLive` is still the connection state string. Staff media test passed in 2.12s. The WebRTC loopback test passed. |
| Webhook state on `/api/health` | FIXED | The public health body now includes `commercial.webhooks` from `describeConfiguration()`. `configured` is true only when every scope has a usable secret. Secret values are not included. `webhookSecurity`, `productionStartup`, and `diagnosticGetAuth`: 197 passed. |
| Playwright isolation | FIXED | `/api/health` reports `adminData.isolated` from the same temporary-directory check as `isolated`. It does not include the database path. The runner checks the API process environment for this run's `BUZZARD_DATA_DIR` and `BUZZARD_DB_PATH`. Authenticated commerce specs: 6 passed, exit 0, 21:40–21:41. `server/data` SHA-256 unchanged (1 file). `data/` unchanged (203 files). Network: loopback only. |
| Full-suite timeouts | VERIFIED for the two named tests; UNRESOLVED for the lock waiter | `automationFlow` (voice) now allows 120s. Each command-catalog hearing test allows 300s because the shared heavy-process lock queues Whisper and Piper. Alone: 7 passed, catalog halves 33.8s and 38.4s. Both passed in the recorded full suite. `councilCompletion` "releases the heavy process lock" still uses the 15s default. Alone it passed in 2ms. In the full suite it timed out while another worker held the lock. Raising that timeout to 200s was tried and reverted: the next full suite then timed out the 120s catalog-voice test and the 240s council speech test, and one Whisper transcript missed `ankara\|pusat\|fiyat`. |
| Marketplace registry | VERIFIED | 11 sandbox channels, including Trendyol. `snapshot().anyLive` is false. `productionReady` is false. The count tests passed in the recorded full suite. |
| `POST /api/pusat/talk` | VERIFIED | Still classified `local` in the admin route matrix. The matrix file passed in the recorded full suite. |
| PR CI | VERIFIED on PR #518; UNRESOLVED for PR #515 | `.github/workflows/ci.yml` quality job now runs on every `pull_request`. `push` stays limited to `main`. The job is lint, typecheck, `test:unit:ci`, build, render preflight, and security check. No deploy step and no new secret. On commit `1c39c221` the `quality` check completed successfully (GitHub Actions run 46740832321, 21:43–21:45 Europe/Berlin). PR #515's head does not contain this file, so that pull request still has no checks. It was not retargeted and was not merged. |
| Integrity pack `6e9d1926` | BLOCKED | Not copied. That tree deletes `salesSafetyGate.js`. |

The three `vitest-worker` `onTaskUpdate` timeouts in the recorded run did not add a fourth failing assertion. They are UNRESOLVED runner warnings.

## Other commands

| Command | Result |
| --- | --- |
| `npx vitest run server/__tests__/masterIntegrationPhase3.test.mjs` | 7 passed |
| `npx vitest run server/__tests__/councilLive.test.mjs -t "lets every specialist reason"` | 1 passed, 5 skipped, 159.47s |
| `npx vitest run server/__tests__/councilLive.test.mjs -t "carries audio over a local WebRTC"` | 1 passed, 5 skipped |
| `npx vitest run server/__tests__/pusatTalk.test.mjs -t "hears Antalia"` | 1 passed, 2 skipped |
| `npx vitest run server/__tests__/staffMedia.test.mjs -t "keeps realtime"` | 1 passed, 3 skipped |
| `npx vitest run server/__tests__/webhookSecurity.test.mjs server/__tests__/productionStartup.test.mjs server/__tests__/diagnosticGetAuth.test.mjs` | 197 passed |
| `npx vitest run server/__tests__/automationFlow.test.mjs server/__tests__/commandCatalog.test.mjs` | 7 passed, 72.55s |
| `npx vitest run server/__tests__/councilCompletion.test.mjs -t "releases the heavy process lock"` | 1 passed, 7 skipped |
| `npm run lint` | No ESLint warnings or errors. Exit 0. 21:38. |
| `npx tsc --noEmit` | Exit 0. 21:38. |
| `npx next build` | Exit 0. Compiled and exported 2073 pages. 21:38. `npm run build` was not used, so taxonomy artifacts were not republished. |
| `scripts/isolated/e2e.sh -- e2e/commerce-security.spec.ts --project=api` | 6 passed, exit 0 |

## Changed files

- `.github/workflows/ci.yml`
- `e2e/commerce-security.spec.ts`
- `scripts/isolated/e2e.sh`
- `server/__tests__/automationFlow.test.mjs`
- `server/__tests__/commandCatalog.test.mjs`
- `server/__tests__/councilLive.test.mjs`
- `server/__tests__/diagnosticGetAuth.test.mjs`
- `server/__tests__/masterIntegrationPhase3.test.mjs`
- `server/__tests__/productionStartup.test.mjs`
- `server/__tests__/staffMedia.test.mjs`
- `server/lib/voice/rtcMedia.js`
- `server/plugins/aiAutomationPlugin.js`
- `docs/buzzard-master-completion/00_PROGRESS.md`
- `docs/buzzard-master-completion/01_TASK_REGISTRY.json`
- `docs/buzzard-master-completion/02_PHASE_32_CLOSEOUT.md`
