# SQLite busy retry policy audit

Research date: 3 December 2026 (Europe/Berlin).

## Policy

The default attempt count is 5. Batch 22 did not change that number. The Batch 21 lock test still passes `busyAttempts: 8` for its own case.

After a retryable failure, and only when another attempt remains, the sandbox waits `40 * attempt` milliseconds. Attempt 1 waits 40 ms, attempt 4 waits 160 ms. A full exhaustion of 5 attempts waits 400 ms between attempts. Each attempt also waits up to the connection `busy_timeout`. There is no extra wall-clock cap.

Retryable codes are `SQLITE_BUSY` and `SQLITE_BUSY_SNAPSHOT`. Any other code returns immediately with `attempts` set to the attempt that failed. `commit_boundary_abort` is in that second group.

Batch 23 removed `SQLITE_LOCKED` from the retry set. A separate better-sqlite3 process returned `SQLITE_BUSY`, not `SQLITE_LOCKED`. A one-off SQLite probe returned `SQLITE_LOCKED` (code 6) only when shared cache was enabled in the same process. `better-sqlite3` opens the file without `SQLITE_OPEN_SHAREDCACHE`. Waiting does not clear that shared-cache lock, and this driver does not create it. The five-attempt busy limit was not changed.

## Evidence

A parent connection held `BEGIN IMMEDIATE`. The child used `busy_timeout = 0` and `busyAttempts = 5`. It returned `ok: false`, `error: SQLITE_BUSY`, `attempts: 5`. The offer count and the idempotency count were 0, so the retries did not commit a partial write.

After `ROLLBACK`, the same key created one offer. A second process reused the key with amount 88 and received `idempotent: true`. The stored amount stayed 20. One offer row remained.

`isRetryableLock` returns false for `SQLITE_LOCKED` and for `SQLITE_CONSTRAINT`. The separate-process lock returned `SQLITE_BUSY`. The `SQLITE_LOCKED` check is a function call. SQLite itself returned code 6 only in the one-off shared-cache probe.

## What this does not prove

The retry count is a bound, not a guarantee that a long lock will clear. When the five attempts are spent, the caller gets `SQLITE_BUSY` and an empty sandbox write. A later call is a new attempt. It is not an automatic sixth try inside the failed call.
