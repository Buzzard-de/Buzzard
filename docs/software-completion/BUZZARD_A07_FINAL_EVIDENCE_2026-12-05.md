# Buzzard A-07 — final evidence reconciliation, 5 December 2026

**A-07 status: VERIFIED** on `f667bd920db7bee83fc980f2845b49465a7f4b08`. The four commands in the next section ran on that HEAD. No package was installed or changed. The 22:08 note stays below and is not this result.

## HEAD-matched run, 5 December 2026, 22:14 Europe/Berlin

Branch `cursor/phases-33-50-completion-c293`. Start HEAD and end HEAD of every command: `f667bd920db7bee83fc980f2845b49465a7f4b08`. Environment: `BUZZARD_SALES_ENABLED=0`, `BUZZARD_ISOLATED=1`, no `BUZZARD_DB_PATH`, so Vitest used `/tmp/buzzard-test-sqlite`. `LD_PRELOAD` and the Node filesystem guard blocked `server/data/buzzard.db`, its `-wal` and `-shm` files, and `/var/data`. Both guard logs were empty after every command.

| Command | Start | End | Wall | Exit | Result |
|---|---|---|---|---:|---|
| `npm run test:unit` | 22:14:48 | 22:16:11 | 83s | 0 | 269 files passed. 2439 tests passed. Vitest duration 82.36s. |
| `npm run test:unit:heavy` | 22:16:26 | 22:22:48 | 382s | 0 | 8 files passed. 34 tests passed. Vitest duration 381.61s. |
| `npm run lint` | 22:23:00 | 22:23:02 | 2s | 0 | No ESLint warnings or errors. |
| `npm run typecheck` | 22:23:06 | 22:23:08 | 2s | 0 | `tsc --noEmit` printed no error. |

Times are Europe/Berlin. The unit log also prints a `DB_NOT_INITIALIZED` stack from a child `node -e` at `[eval]:4:29`. The suite summary after that stack is 269 passed and 2439 passed, and the process exit is 0. `BUZZARD_ISOLATED=1` ran the conditional isolation test, so this total is 2439 rather than the earlier 2438 with 1 skipped.

Raw logs: `docs/software-completion/BUZZARD_A07_UNIT_HEAD_MATCHED_2026-12-05.txt`, `BUZZARD_A07_HEAVY_HEAD_MATCHED_2026-12-05.txt`, `BUZZARD_A07_LINT_HEAD_MATCHED_2026-12-05.txt`, and `BUZZARD_A07_TYPECHECK_HEAD_MATCHED_2026-12-05.txt`. Each file repeats the branch, HEAD, command, start, end, exit code, and result at both ends.

After these four commands, still on the same HEAD: `npm ls` exited 0 in the root and in `server/` with no peer-invalid line. Versions stayed cross-spawn 7.1.2, TypeScript ESLint 8.74.0, minimatch 11.0.10 and 3.1.5, ESLint 9.39.5, Vitest 4.1.12, `@vitest/mocker` 4.1.12, Vite 7.3.7, and server fast-xml-parser 5.12.1. Root and server `npm audit --json --package-lock-only` were both 0 critical, 0 high, 0 moderate, 0 low, 0 info. No advisory name was returned. Sales stayed `LOCKED`. Egress stayed `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` stayed false. `anyLive` stayed false. Every engine `live` stayed false.

## Earlier reconciliation, 22:08 Europe/Berlin

Reconciled at 22:08 Europe/Berlin on branch `cursor/phases-33-50-completion-c293`, HEAD `77f012b830993db2205b077515a875e4b6e6742f`. This note records what was checked. It does not install packages, change a lockfile, or re-run the test suites.

**A-07 status at 22:08: PARTIAL.** A zero audit is not enough. The Vitest, heavy, lint, and typecheck session logs do not contain a commit SHA, so they are not a HEAD-matched verification of `77f012b8`.

## Package commits

Each commit is an ancestor of `77f012b8`. Later lockfile edits did not move the versions below.

| Package | Commit | Files in that commit | Version on this HEAD |
|---|---|---|---|
| cross-spawn | `e5fc053bd714accd759a8bc2c2abe3a68d7b0b90` | root `package-lock.json` | 7.1.2, under `eslint@9.39.5` |
| fast-xml-parser | `3615af1c4c7b44004877f573023f04f7404b0b4b` | `server/package-lock.json`, `server/__tests__/supplierFeedXml.test.mjs` | 5.12.1 |
| TypeScript ESLint and minimatch | `8929148662fd2d1a92ad1b7c478b5881cd04a390` | root `package-lock.json` | `@typescript-eslint/*` 8.74.0; minimatch 11.0.10 under `typescript-estree` |
| ESLint | `5678c18ea715930ab4d18d8768c241f68e849a30` | root `package.json`, root `package-lock.json` | 9.39.5 |
| Vitest | `77f012b830993db2205b077515a875e4b6e6742f` | root `package.json`, root `package-lock.json` | 4.1.12, `@vitest/mocker` 4.1.12, vite 7.3.7 |

`npm ls` for those packages exited 0 in the root and in `server/`. No peer-invalid line was printed. minimatch 3.1.5 is still present beside the 11.0.10 copy. `server/package-lock.json` has no commit after `3615af1c`.

## Audit on this HEAD

`npm audit --json --package-lock-only` was run at 22:08 Europe/Berlin against the lockfiles already at `77f012b8`.

| Tree | Critical | High | Moderate | Low | Info | Total |
|---|---:|---:|---:|---:|---:|---:|
| Root | 0 | 0 | 0 | 0 | 0 | 0 |
| Server | 0 | 0 | 0 | 0 | 0 | 0 |

No advisory name was returned. This is the same zero reached after the Vitest commit, and the same server zero reached after `3615af1c`. No new advisory appeared. The 17:11 Europe/Berlin scan (1 Critical and 14 Moderate, combined) stays the historical scan. It is not this result.

JSON: `docs/software-completion/BUZZARD_A07_ROOT_AUDIT_2026-12-05T2208.json` and `docs/software-completion/BUZZARD_A07_SERVER_AUDIT_2026-12-05T2208.json`.

## Session logs that are not a HEAD-matched proof

These files are copies of logs that were only on the agent disk. None of them contains a commit SHA or an exit-code line. The unit log starts at 20:53:44 UTC (21:53:44 Europe/Berlin) and the heavy log at 20:55:26 UTC (21:55:26 Europe/Berlin). Commit `77f012b8` is 21:03:13 UTC (22:03:13 Europe/Berlin), after those starts. The copies are kept so the text is not lost. They do not make A-07 VERIFIED.

| Log | What the text shows | Why it stays UNVERIFIED |
|---|---|---|
| `BUZZARD_A07_VITEST_UNIT_SESSION_2026-12-05T2053.txt` | Vitest 4.1.12. 269 files passed. 2438 passed, 1 skipped, 2439 total. Duration 87.37s. A `DB_NOT_INITIALIZED` stack is printed before the summary. | No SHA. No exit-code line. |
| `BUZZARD_A07_VITEST_HEAVY_SESSION_2026-12-05T2055.txt` | Vitest 4.1.12. 8 files passed. 34 tests passed. Duration 409.00s. | No SHA. No exit-code line. |
| `BUZZARD_A07_LINT_SESSION_2026-12-05.txt` | `next lint` prints “No ESLint warnings or errors”. | No SHA. No exit-code line. |
| `BUZZARD_A07_TYPECHECK_SESSION_2026-12-05.txt` | `tsc --noEmit` produced no error text. | No SHA. No exit-code line. The empty success is not written in the file. |

## Other A-group evidence, re-read and not re-run

| Task | Status | What this reconciliation confirmed |
|---|---|---|
| A-01 | VERIFIED | `BUZZARD_A01_VITEST_RAW_2026-12-05T2043.txt` ends at 268 files, 2432 passed, duration 228.90s, `VITEST_EXIT:0`. Measured code `e32bac4404682edf46ee12893ede72233e245e3e` is an ancestor of this HEAD. The raw file itself does not print that SHA. The status and `honestLedger.vitestServer` do. |
| A-04 | VERIFIED | Node raw file names `c6dc210c6f865cc4d394ef8a86126afd093ee39f` and sums to 10 files, 221 tests, 0 failed, 0 skipped. Heavy raw file shows 8 files and 34 tests, 418.26s. That SHA is an ancestor. This is not a re-run on `77f012b8`. |
| A-05 | VERIFIED | The 20:43 raw file shows `backupAutomationSafety.test.mjs` (3 tests) passed. A separate “8 checks” count is not in that file. The test source asserts `integrityCheck` `ok` and `PRAGMA integrity_check` `ok`, and it refuses the live catalog and production paths. |
| A-06 | VERIFIED for the recorded tests | The same raw file shows `jobScheduler.test.mjs` (4 tests) and `schedulerQueueHa.test.mjs` (3 tests) passed. No saved artifact lists seven HA scenarios. That seven-scenario claim is UNVERIFIED. |

## Locks read on this HEAD

With `BUZZARD_DB_PATH` pointed at a file under `/tmp` and `BUZZARD_SALES_ENABLED=0`: sales `LOCKED`, `allowed` false, egress `EXTERNAL_AI_EGRESS_DENIED`, egress `allowed` false, `productionReady` false, `anyLive` false, every engine `live` false. `server/data/buzzard.db` was not opened.
