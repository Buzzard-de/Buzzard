# SQLite commit recovery audit

Research date: 3 December 2026 (Europe/Berlin). Temporary databases only.

| Boundary | How it was tested | Result |
| --- | --- | --- |
| Immediately before commit | Simulated. `failBeforeCommit` throws inside the transaction callback after the insert statements and before the callback returns. SQLite commits only when that callback returns. | `commit_boundary_abort`, `attempts: 1`. Offer, idempotency, and revision counts were 0. |
| During the SQLite commit call | Not reproduced inside `better-sqlite3`. The driver does not expose `sqlite3_commit_hook`. A one-off C probe, not a vitest test, installed that hook on a temp file. The hook returned non-zero, `COMMIT` came back as code 19 (`constraint failed`), and the row count was 0. A crash during the commit `fsync` was not injected. | The hook rollback is SQLite behavior outside this driver. The sandbox does not have this test. The `fsync` crash remains not tested. |
| Process termination before commit | Genuine. A separate Node process inserted an offer row and an idempotency row, printed `INSERTED`, and was killed with `SIGKILL` before `COMMIT`. | Both rows were absent. The outcome was not ambiguous: a later import was free to create the offer. |
| Process exit after commit | Genuine. The worker process returned the created result and exited 0. | The offer and one idempotency row were readable after the process ended. A second process with the same key was `idempotent`. A different amount in that replay did not change the stored 20. |
| Recovery | The pre-commit failure and the killed process were each followed by one successful import. | One offer. The replay did not add a second offer. |

An interrupted transaction that has not committed leaves no offer and no idempotency row. Those two records are written in the same transaction, so a committed result has both, and an uncommitted result has neither.
