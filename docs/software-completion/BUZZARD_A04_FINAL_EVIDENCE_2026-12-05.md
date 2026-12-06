# A-04 final evidence, 5 December 2026

This record is the run on HEAD `c6dc210c6f865cc4d394ef8a86126afd093ee39f`. It does not replace the earlier A-04 note. No package was installed or upgraded. No product code changed. Phase percents were not changed. No phase is `VERIFIED_COMPLETE`.

**Measured HEAD:** `c6dc210c6f865cc4d394ef8a86126afd093ee39f`  
**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)

The 18 files are the ten `node:test` scripts in `package.json` and the eight files in `vitest.heavy.config.ts`. Those are the same eighteen paths negated by `vitest.config.ts`. The list was not guessed. All eighteen files exist and the names are unique.

## Node tests, 5 December 2026, 21:05 Europe/Berlin

Each file ran with `node --test`, in order, on its own SQLite file under `/tmp/buzzard-a04-final/node/`. `BUZZARD_SALES_ENABLED=0`. Node filesystem, libc, and inotify monitors stayed on. Start 21:05:32 Europe/Berlin. End 21:05:43 Europe/Berlin. Wall time 11 seconds. Every file exited 0. Group exit code 0.

| File | Tests | Passed | Failed | Skipped | Exit | Elapsed |
|---|---:|---:|---:|---:|---:|---:|
| `server/__tests__/part24ProductionReleaseReadiness.test.mjs` | 10 | 10 | 0 | 0 | 0 | 0.205s |
| `server/__tests__/part27OperationalFinalization.test.mjs` | 18 | 18 | 0 | 0 | 0 | 0.204s |
| `server/__tests__/part28FinalGoLiveReadiness.test.mjs` | 24 | 24 | 0 | 0 | 0 | 0.607s |
| `server/__tests__/part29FinalPreLaunchAudit.test.mjs` | 36 | 36 | 0 | 0 | 0 | 5.666s |
| `server/__tests__/part30FinalOperationalReadiness.test.mjs` | 22 | 22 | 0 | 0 | 0 | 0.203s |
| `server/__tests__/part31FinalLaunchGovernance.test.mjs` | 24 | 24 | 0 | 0 | 0 | 0.204s |
| `server/__tests__/part32FinalControlRecovery.test.mjs` | 15 | 15 | 0 | 0 | 0 | 0.204s |
| `server/__tests__/part33FinalPreLaunchControl.test.mjs` | 21 | 21 | 0 | 0 | 0 | 0.608s |
| `server/__tests__/part34FinalLaunchControl.test.mjs` | 26 | 26 | 0 | 0 | 0 | 1.418s |
| `server/__tests__/part35FinalProductionGovernance.test.mjs` | 25 | 25 | 0 | 0 | 0 | 1.417s |
| Total | 221 | 221 | 0 | 0 | 0 | 11s wall |

Raw output: `docs/software-completion/BUZZARD_A04_NODE_RAW_2026-12-05T2105.txt`.

## Heavy Vitest, 5 December 2026, 21:06 Europe/Berlin

Command: `npm run test:unit:heavy`, which is `vitest run --config vitest.heavy.config.ts --maxWorkers=1 --no-file-parallelism`. Vitest 3.2.7. `BUZZARD_DB_PATH=/tmp/buzzard-a04-final/heavy/catalog.sqlite`. `BUZZARD_SALES_ENABLED=0`. One worker. Files in sequence. Start 21:06:02 Europe/Berlin. Duration 418.26s. Process elapsed 418.828s. End 21:13:01 Europe/Berlin. Exit code 0.

| File | Tests | Result |
|---|---:|---|
| `server/__tests__/councilLive.test.mjs` | 6 | passed |
| `server/__tests__/commandCatalog.test.mjs` | 3 | passed |
| `server/__tests__/councilSystem.test.mjs` | 3 | passed |
| `server/__tests__/antaliaCommands.test.mjs` | 3 | passed |
| `server/__tests__/councilCompletion.test.mjs` | 8 | passed |
| `server/__tests__/councilFloor.test.mjs` | 1 | passed |
| `server/__tests__/realLocalModel.test.mjs` | 4 | passed |
| `server/__tests__/personalVoice.test.mjs` | 6 | passed |
| Total | 34 | 8 files passed, 0 failed |

Raw output: `docs/software-completion/BUZZARD_A04_HEAVY_RAW_2026-12-05T2106.txt`.

## Monitors and locks

Both groups used the same rules. A Node `fs` wrapper throws before the syscall. A libc preload returns `EPERM` and logs `open`, `stat`, and `access`. inotify watches `server/data` and records `buzzard.db`, `buzzard.db-wal`, and `buzzard.db-shm`. No exception was added.

| Check | Node group | Heavy group |
|---|---:|---:|
| `server/data/buzzard.db` | 0 | 0 |
| WAL / SHM | 0 | 0 |
| `/var/data` | 0 | 0 |
| Node filesystem log bytes | 0 | 0 |
| libc preload log bytes | 0 | 0 |
| inotify catalog events | 0 | 0 |

Synthetic catalog SHA-256 before and after: `b74bfba15ae2b43a695d4db81fc68913aaf74f4f0dcbe069af4793d7ef17516e`. Unchanged.

After both groups: sales `LOCKED`, egress `EXTERNAL_AI_EGRESS_DENIED` (`allowed` false), `productionReady` false, `anyLive` false. The lock probe did not add a monitor event.

## Result

18 files ran. 255 tests passed (221 + 34). 0 failed. 0 skipped. Both group exit codes are 0. Monitors are clean. The evidence is this HEAD.

**A-04 = VERIFIED**
