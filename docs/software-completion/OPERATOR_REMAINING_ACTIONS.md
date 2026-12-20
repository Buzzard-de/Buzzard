# Operator actions still required

This file lists work the repository cannot finish. Applying it does not deploy, merge, or open sales.

## Render

`render.yaml` now sets `autoDeployTrigger: off` for `buzzard-intelligence`, `buzzard-orchestrator`, and `buzzard-guardian`. `buzzard-api` still deploys on commit and keeps its disk at `/var/data`.

Do not sync this blueprint until the three databases have been copied off the instances and one restore has been checked. The first blueprint sync can still restart those free services once. Their files are:

- Intelligence: process reports `buzzard_complete.db`. The image default is `/app/buzzard_ai_complete/database/buzzard_complete.db`.
- Orchestrator: `/tmp/buzzard_orchestrator.db`
- Guardian: `/tmp/buzzard_guardian.sqlite3`, backups in `/tmp/guardian_backups`

`server/lib/persistence/sqliteOnlineBackup.js` uses Python's SQLite backup API and refuses those live paths. Run the copy from a Render shell into storage that is not the service disk. This environment has no Render shell.

## Branch protection

`main` is unprotected. In GitHub: Settings → Branches → add a rule for `main` that requires a pull request and the `quality` check. Do not push straight to `main`.

## Pull requests #525–#528

They are open against `main` at `ca1a34b6` and are not merged. #525 and #526 both edit `components/ProductList.tsx` and `vitest.config.ts`. Merge one, then resolve the other, or integrate them before either merge. Merging any of them to `main` deploys the API and, until the blueprint above is applied, the three free services.

## Sales, payments, carriers, TecDoc

`BUZZARD_SALES_ENABLED` stays `0`. Stripe, PayPal, DHL, DPD, GLS, UPS, and Hermes stay adapter stubs until real accounts exist. VAT quotes for the 27 EU countries are local snapshots with `NEEDS_LEGAL_REVIEW`. They are not a filing and not a chargeable rate.

## Legal and human review

- Password-reset tokens are omitted only when `NODE_ENV` is `production`.
- Account deletion stays `PENDING_HUMAN_REVIEW`.
- Authority requests stay `PENDING_VERIFICATION` and return no customer payload.
- EU transfers stay `LEGAL_REVIEW_REQUIRED` and move no data.
- Sanctions screening never returns a clear decision.
- Storefront catalogs in this branch are `de`, `en`, `tr`, and `ar`. Missing keys are not filled from another language and are not marked accepted.
