# SQLite commit recovery audit

Research date: 3 December 2026 (Europe/Berlin). Temporary databases only.

| Boundary | How it was tested | Result |
| --- | --- | --- |
| Immediately before commit | Simulated. `failBeforeCommit` throws inside the transaction callback after the insert statements and before the callback returns. SQLite commits only when that callback returns. | `commit_boundary_abort`, `attempts: 1`. Offer, idempotency, and revision counts were 0. |
| During the SQLite commit call | Not reproduced. No test crashed inside SQLite's commit. | Not tested. Do not treat it as covered. |
| Process termination before commit | Genuine. A separate Node process inserted an offer row and an idempotency row, printed `INSERTED`, and was killed with `SIGKILL` before `COMMIT`. | Both rows were absent. The outcome was not ambiguous: a later import was free to create the offer. |
| Process exit after commit | Genuine. The worker process returned the created result and exited 0. | The offer and one idempotency row were readable after the process ended. A second process with the same key was `idempotent`. A different amount in that replay did not change the stored 20. |
| Recovery | The pre-commit failure and the killed process were each followed by one successful import. | One offer. The replay did not add a second offer. |

An interrupted transaction that has not committed leaves no offer and no idempotency row. Those two records are written in the same transaction, so a committed result has both, and an uncommitted result has neither.
