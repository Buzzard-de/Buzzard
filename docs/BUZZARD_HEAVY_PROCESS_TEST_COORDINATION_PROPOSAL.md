# Heavy-process test coordination

Status: implemented. The production lock path and the 180-second wait are unchanged. The measured run is in `docs/BUZZARD_MASTER_COMPLETION_REPORT.md`.

Baseline: report commit `1f69c114` on `cursor/phases-33-50-completion-c293`. PR #519 is open. Sales stay closed. `server/data/buzzard.db` was not opened or modified.

## Root cause

The full Vitest run starts many worker processes. Piper, Whisper, Zipformer, and Llama all take one file lock, `/tmp/buzzard-heavy-process.lock`. The lock allows one heavy process at a time. It does not schedule tests, and it does not stop a test's clock while that test waits.

A test that finds the lock busy spins for up to 180 seconds. If the holder is still alive, `withHeavyProcess` returns `PROCESS_LOCK_TIMEOUT` and does not run the model. The caller treats that object like a failed spawn. `speakCatalog` then returns no `productVoice`, so the catalog assertion sees `undefined` instead of `false`. `measureReasoning` has the same 180 second test budget as that one wait, so any time spent behind another worker uses up the test before the 21 model calls finish.

Separate lock files do not fix this. They let Piper and Llama run at the same time, which the lock exists to prevent. On 2 December 2026 that overlap stretched the language measurement from about 40 seconds to 164.9 seconds, and the following full-suite attempt also pushed the Antalia hearing tests past their 120 second budgets.

## Lock architecture

`server/lib/buzzardNative/thinking/localProcessLock.js`

- The default path is `path.join(os.tmpdir(), "buzzard-heavy-process.lock")`. `BUZZARD_HEAVY_PROCESS_LOCK` can point somewhere else. Production callers do not set it.
- Acquisition is `open` with the `wx` flag. The file body is the worker PID. There is no job id and no queue.
- A dead PID is removed and the caller tries again. A live PID is waited on for 100 milliseconds at a time, up to 180 seconds.
- The synchronous wait uses `Atomics.wait`, so that worker runs nothing else. The async wait uses a timer.
- Release closes the descriptor and deletes the file only when the stored PID is still this process. There is no re-entry. A second acquire from the same live PID waits as if another worker held it.
- Waiters do not line up. Whoever sees the file disappear first takes it.
- A Vitest timeout does not kill the child process and does not run the lock's `finally` until that child returns. The worker can still hold the lock after the test has already failed.

Callers, all through that same lock:

| Caller | What it runs | Where |
| --- | --- | --- |
| `speakCatalog` | Canora Piper, one phrase | `server/lib/voice/turkishCatalog.js` |
| `speakNatural` | Piper | `server/lib/voice/naturalSpeech.js` |
| `recognizeNatural` | Whisper, one clip | `server/lib/voice/naturalSpeech.js` |
| `runHearing` / `hearTurkish` | Zipformer, and Piper again while the ear cache is built | `server/lib/voice/commandHearing.js` |
| `spawnCollected` / `inferLanguage` | `llama-cli` | `server/lib/buzzardNative/thinking/localLanguageModel.js` |
| `inferLanguageAsync` / `measureReasoning` / `askGrounded` | `llama-cli`, one call at a time | same file |
| `modelGate` | `inferLanguage` when a local model file is present | `server/lib/buzzardNative/thinking/modelGate.js` |

`councilFloor`, Pusat talk, and `createTtsEngine().speak` reach the lock through those functions. They do not take a second lock.

Vitest 3.2, `vitest.config.ts`, sets `testTimeout` to 15 seconds and does not set `maxWorkers` or `fileParallelism`. Files therefore run in parallel across workers. In this version `maxWorkers` and `fileParallelism` are not project options (`NonProjectOptions` in `node_modules/vitest/dist/chunks/reporters.d.BuRON0I0.d.ts`). A project can set `poolOptions.forks.singleFork`. Projects started by one `vitest run` still overlap.

The heavy files and the budgets already in the tests:

| File | Heavy tests | Budget |
| --- | --- | --- |
| `server/__tests__/commandCatalog.test.mjs` | two hearing tests, each phrase is Piper then Whisper | 300 seconds each |
| `server/__tests__/councilSystem.test.mjs` | 21 Llama calls, then one staff TTS call in the next test | 180 seconds, then 60 seconds |
| `server/__tests__/antaliaCommands.test.mjs` | Zipformer hearing | 120 seconds each |
| `server/__tests__/councilLive.test.mjs` | Piper and Whisper, including the specialist meeting | 60 to 240 seconds |
| `server/__tests__/councilFloor.test.mjs` | shared-engine speech | 180 seconds |
| `server/__tests__/councilCompletion.test.mjs` | catalog Piper plus Whisper; the release test uses its own lock file | 120 seconds for the voice test |
| `server/__tests__/personalVoice.test.mjs` | Antalia speech | 60 seconds |
| `server/__tests__/realLocalModel.test.mjs` | several Llama calls | default 15 seconds unless a test sets its own |

`commandCatalog` "hears the first half" alone is about nine Piper calls and nine Whisper calls. `councilSystem` "measures Turkish, German, and English" is 21 Llama calls with a 20 second per-call limit. Those calls are already serial inside one test. The suite failure is other workers holding the same lock, or, when the lock is bypassed, those models running together.

## Evidence

Completed full suite, detached checkout of `1ab755b5` without `buzzard.db`, 2 December 2026, 19:06–19:12 Europe/Berlin: 2327 passed, 2 failed, 1 skipped, exit 1, wall time 380.06 seconds. Failures:

- `commandCatalog` "hears the first half of the catalog without rewriting it". `productVoice` was `undefined` because catalog speech returned no audio. Alone at 19:13 it passed in 29.2 seconds. Repeated at 19:23 in 30.2 seconds.
- `councilSystem` "measures Turkish, German, and English reasoning without hiding failed checks". Runner timeout at 180 seconds. Alone it passed in 48.4 seconds, then again in 40.4 seconds.

Both together, still on the shared lock behavior of separate overrides:

- Different lock file per file, 19:24: both passed, but the catalog took 134.9 seconds and the measurement took 164.9 seconds. Piper and Llama ran together.
- One side lock shared only by those two files, 19:27: catalog 29.6 seconds, measurement 68.4 seconds, wall 68.7 seconds. Nothing else heavy was running.

Full suite with that side lock, started 19:28, stopped after these failures. No completed count:

- The language measurement timed out at 180 seconds.
- Both Antalia hearing tests timed out at 120 seconds. They had passed in the 19:06 suite, when every heavy job used the one lock.
- "runs Süleyman's task, the council meeting, and the safety gates" timed out at 60 seconds. It sits in the same file as the measurement and calls `createTtsEngine().speak`.

CI `quality` on `3563a65e`, run [46938547725](https://github.com/Buzzard-de/Buzzard/actions/runs/46938547725), 19:19–19:21 Europe/Berlin, succeeded. `npm run test:unit:ci` does not include these files. That run does not show the lock failure and does not clear it.

## Options

### 1. Deterministic scheduler inside the current pool

A custom `sequence.sequencer` can order files. It cannot keep a second worker from running another heavy file at the same time. The test clock would still include lock waits. This does not meet the acceptance criteria.

### 2. One heavy worker after the unit pool has exited

Add a second Vitest config, or a CLI include list, that contains only the heavy files above. Set `--maxWorkers=1` and `--no-file-parallelism` for that process. `poolOptions.forks.singleFork` can express the same one-fork rule. Run it only after the unit process exits:

`vitest run` with those files excluded, then `vitest run --config vitest.heavy.config.ts`.

The unit pool keeps today's parallelism. The heavy process starts with the lock free of other Vitest workers. Inside it, files and tests run one after another, so Piper, Whisper, Zipformer, and Llama stay one at a time on the existing lock. No timeout changes. No assertion changes. No new lock path. Production callers still use `/tmp/buzzard-heavy-process.lock`.

Wall time grows by the sum of the heavy tests instead of overlapping them. The 19:06 suite spent about 380 seconds of wall time and about 1096 seconds of test time. The heavy slice is the long part of that test time. The unit slice can stay near its current wall time.

Risk: a bare `npx vitest run` that still includes every file in one pool remains racy. The suite command that is accepted has to be the sequential pair, and the default config's include list has to match the first command so a bare run does not also launch the heavy files. The second config is the only place those files are included.

### 3. A fair queue inside `withHeavyProcess`

A FIFO would remove the race between waiters. It would not shrink the wait. A test at the back of a multi-minute queue would still pass 180 seconds and either return `PROCESS_LOCK_TIMEOUT` or hit its own test budget. Lengthening the wait is the timeout change this review does not accept. Changing the timeout return shape would also change a production failure result. Not recommended as the suite fix.

### 4. Per-test lock paths or substitute fixtures

Already measured. Separate paths run the models together and make neighboring tests miss their budgets. A fixture that skips the real Piper, Whisper, or Llama process would drop the assertions those tests exist to make. Not acceptable.

### 5. One worker for the entire suite

`maxWorkers: 1` and `fileParallelism: false` on the root config makes one `vitest run` safe and keeps the production lock. It also serializes thousands of tests that never take the lock. That is safer than option 2 only in its simplicity, and slower. It remains a valid fallback if a two-config split proves easy to invoke incorrectly.

## Recommendation

Use option 2. The measurements show the models are fast enough for their current budgets when they are not waiting on another worker and not running beside another model. The production lock already provides that rule. The suite should start only one heavy Vitest process, and only after the other workers have exited.

Option 5 is the fallback if the split include lists drift. Options 1, 3, and 4 do not satisfy the acceptance rules.

## Files a later implementation would touch

- `vitest.config.ts`: stop including the heavy files in the default pool.
- A new `vitest.heavy.config.ts`: those files only, one fork, file parallelism off, same alias and the same `BUZZARD_SALES_GATE_BYPASS` already present. No sales flag change.
- `package.json`: one script that runs the default config, then the heavy config, and returns the first non-zero status.
- This proposal, after the run, with the measured counts.

Would not change:

- `server/lib/buzzardNative/thinking/localProcessLock.js`
- the default lock path or the 180 second lock wait
- test assertions, test names, or test timeouts
- `server/lib/salesMode.js` and `server/lib/salesSafetyGate.js`
- `server/data/buzzard.db`
- `.github/workflows/ci.yml` in the same change. CI can adopt the same script later. The current quality job does not run this suite.

## Safeguards

- The heavy config includes files by name. A new test that calls Piper, Whisper, Zipformer, or Llama has to be added there or it will sit in the parallel pool and can fail the same way.
- The two processes must not overlap. The script uses `&&`, not a background start.
- The heavy config does not set `BUZZARD_HEAVY_PROCESS_LOCK`. The release test in `councilCompletion` may still set it for its own two calls and must restore it before the next test, as it does now.
- Do not raise the 15 second default or the per-test budgets to absorb a queue.
- Do not delete or rewrite the protected database. The heavy tests that need a database already use a temporary SQLite path.
- Sales stay closed. The existing Vitest bypass stays limited to the gate bypass variable already in the config. `BUZZARD_SALES_ENABLED` stays unset.

## Verification plan

Do this only after the proposal is accepted. Do not start it from this document.

1. Diff the lock module and confirm the default path and wait are unchanged.
2. Run the heavy config alone. Every current heavy test should pass, including the two that fail in the full pool.
3. Run the default config and confirm the heavy files are absent and the rest pass.
4. Run the sequential script once. Record passed, failed, skipped, wall time, and exit code. The accepted result is exit 0 with no skipped tests added to hide a failure.
5. During the heavy process, confirm one model child at a time and that the lock file in use is `/tmp/buzzard-heavy-process.lock`.
6. Confirm `server/data/buzzard.db` is the same size and SHA-256 as before the run.
7. Run `npm run lint`, `npx tsc --noEmit`, and `npx next build` on that commit. CI is green only when the quality job for that exact SHA succeeds. The current quality job still will not have run the full suite until the workflow calls the same script.

## Acceptance

The implementation is acceptable only when all of these hold:

- The full sequential suite exits 0.
- No test was removed or newly skipped.
- No assertion was weakened and no timeout was increased.
- Piper, Whisper, Zipformer, and Llama do not run at the same time.
- The production lock path and wait stay as they are.
- The same tests pass alone and in the sequential suite.
- Sales stay closed and the database file is unchanged.

## Measured result

On 2 December 2026, `npm run test:full` in a checkout with no `buzzard.db` exited 0. The unit pool finished at 19:50 Europe/Berlin: 238 files, 2295 passed, 1 skipped, 73.16s. The heavy process started after that process had exited, at 19:51: 8 files, 34 passed, 338.43s, `--maxWorkers=1 --no-file-parallelism`. Combined: 2329 passed, 1 skipped, 0 failed, 2330 tests. `commandCatalog`, `councilSystem`, and `antaliaCommands` passed. The preserved database stayed size 1753088, SHA-256 `82f2075caeee158ccbf2425bee93191787b6e26bb66bed0f76baf86375245892`.
