# Remaining tasks — final completion wave

No new development starts from this report. These items remain after local dry-run completion.

## Human approval

- Review wave-2 PRs and decide whether to merge. NEEDS HUMAN APPROVAL.
- Do not unlock sales. `BUZZARD_SALES_ENABLED` must stay `0` until an explicit later decision.
- Do not unblock `STOCK_BUY`.

## Integration gaps still open

- Bind G01 availability to G03 persistent inventory.
- Bind G02 reservations to G03 persistent inventory instead of wave-1 in-memory stock.
- Unify G05 HTTP SQLite with the TypeScript supplier store if one store is required.
- Start and verify plugin mount on a process that does not open protected catalogs. `server.js` currently opens the default catalog path at startup.
- Replace caller-supplied Pusat session flags with verified live identity before treating approval as production-grade.

## External access

- Supplier credentials
- Nine marketplace seller accounts
- PayPal, Deutsche Bank, SEPA
- DHL, DPD, GLS, Hermes, UPS, Amazon Logistics
- Official VAT sources; resolve EE, RO, SK conflicts before any verified VAT
- Official customs and sanctions sources
- Live FX if fixture rates are not enough
- Live identity and alerting backends

## AI systems not working as independent live AIs

Name/character/roster only: Amelia, Adrian, Mira, Leon, Nesrin Hanım.

Not invoked in this isolated wave: Product Creation AI, Supplier AI, Order AI, Python Task Orchestrator, Guardian, AI Center, Voice UI 8787.

All 31 remain NOT LIVE.

## CI

Wave-1 PRs `#537`–`#547` and wave-2 PRs targeting branches other than `main` or `cursor/internal-software-completion-c293` do not receive the repository CI workflow. A human may retarget or run CI separately. This wave did not change the workflow.

## Explicitly not done

- No real customer order
- No real payment
- No real stock purchase
- No real shipping label
- No production database test
- No sales unlock
