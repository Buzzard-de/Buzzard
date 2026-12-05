# A-04 and A-07 evidence, 5 December 2026

This note records evidence that was missing from the repository after the A-group review. It does not run tests, change packages, or close the A group. No official phase is `VERIFIED_COMPLETE`. Phase percents are unchanged. `honestLedger.vitestServer` is unchanged.

**A-01 measured code:** `e4b89029fb30ed11395a321d25b03fed2a45bbbe`  
**Branch HEAD when this note was started:** `6ae39192afb92ac9e4a306cb011c888802cacd9b`  
The commit that adds this file is documentation only. It is not a new Vitest run and it is not a new npm audit.

## A-04 — 18 files excluded from the default Vitest run

These 18 files were not executed for A-04, and they were not part of the A-01 run. A-01 used `npx vitest run --maxWorkers=1 --no-file-parallelism` with `vitest.config.ts`. That config negates every path below. There is no pass/fail result for them on 5 December 2026.

### Ten `node:test` files

Vitest’s default include would otherwise match `server/__tests__/**/*.test.mjs`. These files import `node:test`, so the default Vitest run excludes them. `part25` and `part26` are Vitest files and are not in this list.

| File | Command already in `package.json` |
|---|---|
| `server/__tests__/part24ProductionReleaseReadiness.test.mjs` | `npm run test:part24` |
| `server/__tests__/part27OperationalFinalization.test.mjs` | `npm run test:part27` |
| `server/__tests__/part28FinalGoLiveReadiness.test.mjs` | `npm run test:part28` |
| `server/__tests__/part29FinalPreLaunchAudit.test.mjs` | `npm run test:part29` |
| `server/__tests__/part30FinalOperationalReadiness.test.mjs` | `npm run test:part30` |
| `server/__tests__/part31FinalLaunchGovernance.test.mjs` | `npm run test:part31` |
| `server/__tests__/part32FinalControlRecovery.test.mjs` | `npm run test:part32` |
| `server/__tests__/part33FinalPreLaunchControl.test.mjs` | `npm run test:part33` |
| `server/__tests__/part34FinalLaunchControl.test.mjs` | `npm run test:part34` |
| `server/__tests__/part35FinalProductionGovernance.test.mjs` | `npm run test:part35` |

Each script is `node --test` on that file. `node --test` does not receive Vitest’s test database setup. A future run must set `BUZZARD_DB_PATH` to a new file under `/tmp` before the command. Without that variable, an import of `server/lib/db.js` opens `server/data/buzzard.db`. This note did not trace every transitive import and did not run the files.

### Eight heavy Vitest files

`vitest.config.ts` excludes these files. `vitest.heavy.config.ts` includes only these eight, with `maxWorkers: 1` and `fileParallelism: false`. They share local speech and model locks. The default suite leaves them out so they do not run beside the unit pool.

| File |
|---|
| `server/__tests__/antaliaCommands.test.mjs` |
| `server/__tests__/commandCatalog.test.mjs` |
| `server/__tests__/councilCompletion.test.mjs` |
| `server/__tests__/councilFloor.test.mjs` |
| `server/__tests__/councilLive.test.mjs` |
| `server/__tests__/councilSystem.test.mjs` |
| `server/__tests__/personalVoice.test.mjs` |
| `server/__tests__/realLocalModel.test.mjs` |

Command, not run for this note: `npm run test:unit:heavy`  
That script is `vitest run --config vitest.heavy.config.ts --maxWorkers=1 --no-file-parallelism`.

`realLocalModel.test.mjs` builds its own SQLite file with `mkdtempSync` under the system temp directory. A future heavy run must still set `BUZZARD_DB_PATH` to a file under `/tmp`, because the heavy config does not do that. `vitest.heavy.config.ts` sets `BUZZARD_SALES_GATE_BYPASS` to `1`, the same value already present in `vitest.config.ts`. This note did not change that setting and did not run the files.

### 2 December 2026 heavy run is historical

`docs/BUZZARD_MASTER_COMPLETION_REPORT.md` and `docs/BUZZARD_HEAVY_PROCESS_TEST_COORDINATION_PROPOSAL.md` record an earlier heavy process on 2 December 2026 at 19:51 Europe/Berlin: 8 files, 34 passed, 338.43 seconds, in a checkout that did not contain `buzzard.db`. That run is not the A-01 result. A-01 was the 5 December default Vitest run: 266 files, 263 passed and 3 failed, 2413 passed tests, 4 failed tests, 1 skipped test, 2418 total, exit code 1. The 18 files above are outside those 266.

## A-07 — npm audit, not repeated

Source files, left outside the repository: `/tmp/a07-root-audit.json` (10,908 bytes, 5 December 2026 17:11 Europe/Berlin) and `/tmp/a07-server-audit.json` (1,806 bytes, same minute). Those files were not copied into git. This section is a transcription of that JSON. No new `npm audit` was run. `npm audit fix` and `npm update` were not run. Both lockfiles stay lockfileVersion 3.

The JSON does not store the npm or Node version. The machine that still holds those files reports npm 10.9.9 and Node v22.23.4. That matches the toolchain recorded for the 17:11 scan. The version commands were not an audit.

### Root project `buzzard`

`package-lock.json`, lockfileVersion 3. The audit metadata counts 478 dependencies: 19 production, 422 development, 119 optional. Package findings: Critical 1, High 0, Moderate 13, Low 0, total 14. Every finding below is a development dependency. `cross-spawn` is the Critical package row; the same row also carries two High advisories, which npm does not count as separate packages.

| Package | Installed | Class | Severity | Direct | Fix recorded by npm |
|---|---|---|---|---|---|
| `cross-spawn` | 7.0.6 | development | Critical | no | semver-compatible; advisories end before 7.1.1 |
| `eslint` | 8.57.1 | development | Moderate | yes | `eslint@10.16.0`, major |
| `file-entry-cache` | 6.0.1 | development | Moderate | no | through `eslint@10.16.0`, major |
| `flat-cache` | 3.2.0 | development | Moderate | no | through `eslint@10.16.0`, major |
| `rimraf` | 3.0.2 | development | Moderate | no | through `eslint@10.16.0`, major |
| `glob` | 7.2.3 | development | Moderate | no | through `eslint@10.16.0`, major; advisory range is `<=14.0.5` |
| `@typescript-eslint/eslint-plugin` | 8.66.0 | development | Moderate | no | semver-compatible; vulnerable through 8.72.2 |
| `@typescript-eslint/parser` | 8.72.1 | development | Moderate | no | semver-compatible; vulnerable through 8.72.2 |
| `@typescript-eslint/type-utils` | 8.66.0 | development | Moderate | no | semver-compatible; vulnerable through 8.72.2 |
| `@typescript-eslint/typescript-estree` | 8.72.1 and 8.66.0 | development | Moderate | no | semver-compatible; vulnerable through 8.72.2 |
| `@typescript-eslint/utils` | 8.66.0 | development | Moderate | no | semver-compatible; vulnerable through 8.72.2 |
| `minimatch` | 10.2.6 | development | Moderate | no | semver-compatible; advisories cover through 11.0.7 |
| `vitest` | 3.2.7 | development | Moderate | yes | `vitest@5.1.2`, major |
| `@vitest/mocker` | 3.2.7 | development | Moderate | no | through `vitest@5.1.2`, major |

`cross-spawn` 7.0.6 advisories in the JSON: Critical command injection on Windows for `>=7.0.0 <7.1.0`; High argument injection on Windows for `>=7.0.4 <7.1.0`; High command injection on Windows for `>=7.0.0 <7.1.1`. None of these was patched.

### Server project `buzzard-api`

`server/package-lock.json`, lockfileVersion 3. The audit metadata counts 68 dependencies, all production, 0 development. Package findings: Critical 0, High 0, Moderate 1, Low 0.

| Package | Installed | Class | Severity | Direct | Fix recorded by npm |
|---|---|---|---|---|---|
| `fast-xml-parser` | 5.10.1 | production | Moderate | yes | semver-compatible; vulnerable range `<=5.12.0` |

The same package row also contains a Low advisory for `<=5.11.2`. npm’s package severity is Moderate. `better-sqlite3`, `jsonwebtoken`, and `werift` have no finding in this JSON. The finding was not patched.

Combined package count from the two JSON files: 1 Critical and 14 Moderate. No package was installed, removed, or upgraded.

## Open gaps, still open

These items are not done.

1. A-01 left 4 tests failed in 3 files: `server/__tests__/phase1CoreIntegrity.test.mjs` (`percentComplete` was 91.7, and the clean-checkout check was false because `server/data` runtime files are present), `server/__tests__/items69to86LocalCatalog.test.mjs` (`wms_reservations` was missing), and `server/__tests__/pusatTalk.test.mjs` (the transcript did not match `/buzzard/i`). Exit code 1.
2. The 18 files in this note were not run.
3. A-05 exercised `createIsolatedBackup` and `restoreIsolatedBackup` on a temporary file. `runBackup` in `server/lib/backupAutomation.js` was not called. `runBackup` starts `scripts/db-backup.mjs`, and that script uses `server/data/buzzard.db` when `BUZZARD_DB_PATH` is unset.
4. A-06 tested `runSupplierRecovery` and `createDurableTaskQueue` on a temporary SQLite file. `server/lib/jobScheduler.js` was not in that test. Loading `jobScheduler.js` imports `server/lib/db.js`.
5. The 1 Critical and 14 Moderate audit findings above are not fixed.
6. The raw audit JSON stayed in `/tmp` and is not in this repository.
7. The A-01 measurement HEAD `e4b89029fb30ed11395a321d25b03fed2a45bbbe` is historical. It is not the branch HEAD that received this note.

## Reconciliation, 5 December 2026

This section was added after the 20:43 Europe/Berlin Vitest package. It does not delete the sections above. Those sections describe the evidence note as it was written. No new test and no new `npm audit` was run for this section.

**A-01 measured code:** `e32bac4404682edf46ee12893ede72233e245e3e`  
**A-01 record commit:** `4d85d0364704582317b2bce78c9714586f6eb69d`

| Task | Status |
|---|---|
| A-01 | VERIFIED. Raw file `docs/software-completion/BUZZARD_A01_VITEST_RAW_2026-12-05T2043.txt`: Vitest 3.2.7, 268 files, 2432 tests, 0 failed, 0 skipped, 228.90s, exit 0. The 18 files in this note are outside that package. |
| A-04 | PARTIAL. Heavy run at 17:52 Europe/Berlin: 8 files, 34 tests, exit 0, committed HEAD `7d89d41ee2d43810fc70943e71795ab72458d78a`, log left in `/tmp/buzzard-excluded-18/heavy/vitest.txt`. `node:test` run at 18:07 Europe/Berlin: 10 files, 221 passed, 0 failed, tree committed as `14b79af893c569d162670215fb8e2751309f1dd5`. `db.js` and `dbPaths.js` changed again after that commit. 255 is not a result on `e32bac44`. |
| A-05 | VERIFIED on the 20:43 raw file: `backupAutomationSafety.test.mjs`, 3 tests, including `runBackup`. |
| A-06 | VERIFIED on the 20:43 raw file: `jobScheduler.test.mjs`, 4 tests, and `schedulerQueueHa.test.mjs`, 3 tests. |
| A-07 | PARTIAL. The two `/tmp` audit JSON files still show 1 Critical and 14 Moderate. `fast-xml-parser` remains the production Moderate finding. No package was changed. |

The 14:19 gaps in the list above stay as the record of that run. A-01’s later package passed the three files that failed at 14:19. That does not close A-04 or A-07.

## Final A-04 run, 5 December 2026, 21:05 Europe/Berlin

This section is a new record. The sections above stay as they were written.

Measured HEAD: `c6dc210c6f865cc4d394ef8a86126afd093ee39f`. Ten `node:test` files ran in order. Each exited 0. 221 tests passed, 0 failed, 0 skipped. Wall time 11 seconds, 21:05:32 to 21:05:43 Europe/Berlin. `npm run test:unit:heavy` then ran Vitest 3.2.7 with one worker and no file parallelism. 8 files passed, 34 tests passed, 0 failed. Duration 418.26s. Exit code 0. Start 21:06:02 Europe/Berlin.

Node filesystem, libc, and inotify catalog access were 0 in both groups. `server/data/buzzard.db`, its WAL and SHM files, and `/var/data` were not reached. Synthetic catalog SHA-256 stayed `b74bfba15ae2b43a695d4db81fc68913aaf74f4f0dcbe069af4793d7ef17516e`. Sales stayed `LOCKED`. Egress stayed `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` stayed false. `anyLive` stayed false.

Raw output: `docs/software-completion/BUZZARD_A04_NODE_RAW_2026-12-05T2105.txt` and `docs/software-completion/BUZZARD_A04_HEAVY_RAW_2026-12-05T2106.txt`. The full table is `docs/software-completion/BUZZARD_A04_FINAL_EVIDENCE_2026-12-05.md`.

**A-04 = VERIFIED** on this HEAD. A-07 stays PARTIAL. No package was changed. Phase percents were not changed.
