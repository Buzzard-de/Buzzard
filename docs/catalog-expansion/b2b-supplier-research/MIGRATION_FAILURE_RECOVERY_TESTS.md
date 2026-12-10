# Migration failure recovery tests

Research date: 3 December 2026 (Europe/Berlin). Isolated databases only.

| Boundary | How it was forced | What remained |
| --- | --- | --- |
| Table create | A view already named `sandbox_idempotency` | None of `supplier_offers`, `market_prices`, `vat_overrides`, `sandbox_offer_stage`, or `sandbox_import_audit` |
| Offer insert | `BEFORE INSERT` trigger `RAISE(ABORT)` | Offer count 0, idempotency count 0, shelf price 49 |
| Uncommitted offer | Child process `SIGKILL` after insert and before commit | That SKU was absent. A later import committed a different SKU |
| Busy lock | Parent `BEGIN IMMEDIATE`, then `ROLLBACK` | Child retry completed one offer |
| Second init | `applyIsolatedOfferSchema` twice | Product snapshot unchanged |

A failed transaction in this driver rolls back its own writes. The kill test is the evidence for a process that stops before commit. There is no separate test that crashes inside SQLite's commit syscall. That remains an untested edge.

`part6Foundation` was not run.
