# Final internal software inventory

Checked again on 13 Dec 2026, 01:41 Europe/Berlin. Production `main` is still `ca1a34b6`. Nothing here was merged to `main`, deployed, or applied on Render. This record is not a sales approval and not a production approval.

## Test results

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript `tsc --noEmit` | TESTED | Exit 0 after the admin panel fix |
| Production build | TESTED | Next.js 15.5.23 compiled and exported 2041/2041 pages |
| Unit tests (Vitest) | TESTED | 561 passed, 0 failed, 59 files |
| Node test runner | TESTED | `node --test` on part 24 and parts 27–35: 221 passed |
| Security module check | PARTIAL | `scripts/security-check.mjs` exit 0 with 3 warnings: npm audit, contact time-trap |
| Backup and restore | TESTED locally | Temporary SQLite backup, SHA-256, integrity `ok`, restore to a second file, live paths refused. `restore-db.mjs --dry-run` did not write |
| Playwright storefront | BLOCKED_EXTERNAL | Tests are listed. No local API was started, so browser flows were not executed |
| Live Render databases | BLOCKED_EXTERNAL | Helper refuses `/var/data/buzzard.db`, `/tmp/buzzard_orchestrator.db`, `/tmp/buzzard_guardian.sqlite3` |

The first Vitest run had 3 assertion failures. The demo product is hidden from the storefront on purpose, and the database-path test was reading this machine's `BUZZARD_DB_PATH`. Those tests now match that behavior. Twelve files use `node:test` and are excluded from Vitest so they run on their own runner.

## Fixes in this commit

- Production build: AGB, Widerruf, and Versand render `CatalogModeNotice` instead of calling a client function from the server.
- Admin logistics heading no longer calls an undefined `t`.
- SQLite helper now returns SHA-256, restores into a new file, prunes only a caller-supplied directory, and still refuses the live paths and `/tmp/guardian_backups`.
- Stock-buy gate test: approval still does not purchase.
- Translation fallback stays the key. German or English text is not substituted.

## Status by area

- A. Completed software: payment-session sales lock, production reset-token hiding, 27-country VAT snapshot that stays unverified, unknown-country block, Hermes stub, authority and EU-transfer holds, Arabic `dir` script, account-language race, free-service `autoDeployTrigger: off` in `render.yaml` only, local backup/restore/checksum/retention helper.
- B. Fixed here: production prerender of legal pages, admin `t` reference, Vitest versus `node:test` split, demo-product visibility expectation, backup checksum and restore.
- C. Tests: see the table. Overall success is not claimed for Playwright or live databases.
- D. Remaining code: 26 storefront languages are absent. Contact time-trap is absent. Live webhook signature, Redis rate-limit store, and carrier label purchase are not wired to accounts.
- E. AI: Mira, Leon, Amelia, and Adrian roles were not changed. Stock purchase stays `purchased: false` even after human approval. AI cannot clear the sales lock, pay, or self-approve. STT, TTS, phone, live video, and avatar stay not complete.
- F. Languages: storefront catalogs are `de`, `en`, `tr`, `ar` only. Missing keys return the key. Arabic is RTL. 1,908 pending human translations were not found and were not set to ACCEPTED. No catalog was copied from another language.
- G. Security and GDPR: password reset, session denial, admin 404 without a session, CSRF flag, and audit events exist in code. GDPR deletion, authority requests, EU transfers, sanctions, customs, and retention decisions stay LEGAL_REVIEW_REQUIRED. Sanctions never return CLEAR.
- H. Payments, VAT, logistics: Stripe, PayPal, DHL, DPD, GLS, UPS, and Hermes stay MOCK or BLOCKED without keys. VAT rates are a snapshot with `vatRateVerified: false` and `chargeable: false`.
- I. Suppliers and TecDoc: API, XML, CSV, and manual connectors stay non-live. A supplier order still requires the sales lock and a real customer order path. TecDoc is not a live fitment check.
- J. Database: local helper is TESTED. Off-instance copies of the three live databases remain BLOCKED_EXTERNAL. WAL pages are included by SQLite's backup API. Retention pruning refuses the live backup directories.
- K. Pull requests, re-read from GitHub: #525 `282e3315` open, mergeable, base `main`. #526 `3ed5c4f7` open, mergeable, base `main`. #527 `e2872323` open, mergeable, base `main`. #528 `9825c225` open, mergeable, base `main`. #529 `4dfa4a9c` open, mergeable, base `cursor/b2b-supplier-discovery-c293`. #530 `7f890633` open, mergeable, base `main`, 3 commits. `282e3315` and `3ed5c4f7` are ancestors of `7f890633`. #527 and #528 are not inside #530.
- L. Render: do not sync #528. The first blueprint sync can still restart intelligence, orchestrator, and guardian. Their files have not been copied off the instances.
- M. Only Süleyman Bey can copy those three databases and restore-test them, apply isolation after that copy, turn on `main` branch protection, choose whether any open pull request merges, keep sales at 0, and commission legal review for VAT, GDPR deletion, authority requests, EU processing, sanctions, and customs. Stripe, PayPal, carrier, TecDoc, and supplier accounts are also his.
