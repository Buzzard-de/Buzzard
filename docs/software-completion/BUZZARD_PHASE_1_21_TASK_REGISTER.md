# Buzzard — Phase 1–21 remaining task register

**T-17.3 and T-1.2 cutover plan, 6 December 2026, 14:34 Europe/Berlin.** No secret was read, created, or written. No process was started and no signal was sent. Port 3000 stayed PID 1564191. Port 3001 stayed PID 1949008. Sales stayed `LOCKED`. Egress stayed `EXTERNAL_AI_EGRESS_DENIED`. `planControlledCutover` records the later cutover and returns `executed: false`. A replacement port must be loopback and outside 3000 and 3001. Code identity must come from `signingModuleEvidence()` inside the replacement process. A file hash is refused. The secret path is a mode `0600` file outside the repository, never argv, shell history, the repo, logs, or chat. The database check is device and inode, read-only, and refuses `/var/data` and `server/data/buzzard.db`. `server.js` startup still calls `initializeDatabase`, so that command is not the probe. Current access tokens stay bound to the ephemeral key in PID 1949008; a claim that they already verify on a new key is refused. The old listener stays on every failure result. `controlledCutoverPlan.test.mjs` passed: 1 file, 7 tests, exit 0, database `/tmp/buzzard-test-sqlite/cutover-plan.sqlite`. T-17.3 and T-1.2 stay open. Neither is `VERIFIED_COMPLETE`.

**T-17.3 and T-1.2 first execution, 6 December 2026, 14:00 Europe/Berlin.** No secret was read, created, or written. No signal was sent. Sales stayed `LOCKED` on both listeners: `BUZZARD_SALES_ENABLED` is not `1` and the ten live flags are unset. Egress stayed `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` and `anyLive` stayed false, live engines 0 of 11. `JWT_SECRET` is now the only primary signing source. `AUTH_SECRET` is used only when `JWT_SECRET` is absent. Different values throw `SIGNING_KEY_CONFLICT` before listen. Production with neither throws `jwt_secret_missing` before listen. Development still keeps a random process key, and `signingModuleEvidence()` leaves `keyIdentity` null for that key. The evidence code identity is the in-memory function text, not a file hash. `server.js` now drains on `SIGTERM` and `SIGINT`: it stops accepting, returns 503, waits for accepted requests, destroys sockets only after the timeout, then stops a loaded worker and closes a database only if one is already open. `planSafeReload` still does not spawn or signal. A watch restart is `WATCH_RESTART`. A plan is `PLAN_BOUND` only after the recorded PID and start commit match, a human approval is present, the signing key is stable, and a replacement on a port other than 3000 or 3001 has a passing health check, an in-process code identity, and `SAME_KEY` session continuity. The old listener stays. `approvedReload` stays false. Saving `jwtSecret.js`, `db.js`, and `server.js` made the existing `node --watch` parent PID 1564170 replace port 3001: PID 1935133 exited and PID 1949008 started at 13:56 Europe/Berlin. That is not an approved reload and is not T-17.3 or T-1.2 evidence. Port 3000 stayed PID 1564191. Both secrets remain unset, so the new API process has a new random key and old access tokens from PID 1935133 no longer verify. The loaded function text was not read from PID 1949008. Tests: `jwtSecretHardening.test.mjs`, `jwtReloadStability.test.mjs`, `liveProcessCompatibility.test.mjs`, `httpGracefulShutdown.test.mjs`, and `productionStartup.test.mjs` passed, 5 files, 66 tests, exit 0, database `/tmp/buzzard-test-sqlite`. T-17.3 stays NOT_STARTED for the live reload. T-1.2 stays unproven for process memory. Neither is `VERIFIED_COMPLETE`. This pass does not raise the closed count. No phase is `VERIFIED_COMPLETE`.

**T-17.3 process compatibility, 6 December 2026, 13:40 Europe/Berlin.** No process was signalled. Port 3000 stayed PID 1564191, start commit `d2f8676e`. Port 3001 stayed PID 1935133, start-clock commit `1058f34d`. In-memory module identity was not readable, so a file hash is not treated as proof of the loaded code. `planSafeReload` now rejects a wrong PID, a changed start commit, a watch restart, a secret-identity mismatch, and a port move before a finished drain. It still does not start or stop a process. `liveProcessCompatibility.test.mjs` and `jwtReloadStability.test.mjs` passed: 19 tests, exit 0, database path `/tmp/buzzard-test-sqlite`. The API has no request drain. Live reload stays NOT_STARTED. Full-task completion stays 34 of 52, 65.4%.

**T-17.3 environment separation, 6 December 2026, 13:32 Europe/Berlin.** No secret was read, created, or written. No process was signalled. Ports 3000 and 3001 stayed on PID 1564191 and PID 1935133. The selected signing source is the `JWT_SECRET` environment variable. `AUTH_SECRET` is compatibility only. A plan with both set and different identities returns `SIGNING_KEY_CONFLICT` and does not reload. A file is not selected. `jwtSecret.js` was not edited, so the running API still uses the old fallback until a human reload. `jwtReloadStability.test.mjs` passed: 12 tests, exit 0, database `/tmp/buzzard-test-sqlite/jwt-reload.sqlite`. Live reload stays NOT_STARTED. Full-task completion stays 34 of 52, 65.4%.

**T-17.3 secret and reload plan, 6 December 2026, 13:27 Europe/Berlin.** No secret was read, created, or changed. No process was signalled. Port 3000 is still PID 1564191, started 5 December 2026, 22:48 Europe/Berlin, at commit `d2f8676e`. Port 3001 is still PID 1935133, started 6 December 2026, 13:17 Europe/Berlin; git HEAD at that clock was `1058f34d`, and the files saved in that second are the `5c9bfaf3` tree. `JWT_SECRET` and `AUTH_SECRET` are unset in both listeners, so the API keeps a random per-process signing key. `planSafeReload` and `describeSigningKeySource` record the stable-source and rollback plan and do not start a process. `jwtReloadStability.test.mjs` passed: 9 tests, exit 0, database `/tmp/buzzard-test-sqlite/jwt-reload.sqlite`. A live reload stays NOT_STARTED. `SEC_LIVE_RESTART` stays BLOCKED_EXTERNAL. Full-task completion stays 34 of 52, 65.4%.

**T-16.3 checkout and price boundary, 6 December 2026, 13:19 Europe/Berlin.** `computeOrderTotals` no longer defaults `taxRate` to 19. An unverified rate leaves `tax`, `gross`, and `payable` null with `RATE_WAITING`. A passed rate is kept only as `estimate`. `validateCheckout` returns `RATE_WAITING` and does not move the checkout to `READY`. `executeControlledPriceWrite` returns `RATE_WAITING` with `finalPrice` null while the €0.50 net-profit rule and category margins still apply. Marketplace publication stores no final quote when `chargeable` is not true. The dry order draft payable is null. The dry-rehearsal response still returns 200 with payment capture false and a null payable. Germany stays out of the 26-country pool. Tests: `checkoutTaxBoundary.test.mjs` 2 tests, `priceWriteGate.test.mjs`, `marketplacePublishGate.test.mjs`, `localMarketplaceListing.test.mjs`, `estimateVatCollection.test.mjs`, `localCustomerOrder.test.mjs`, `dryOrderDraft.test.mjs`, and `guestDryRehearsalAccess.test.mjs`, all exit 0, database `/tmp/buzzard-test-sqlite`. `TAX_CONNECT_LIVE` stays BLOCKED_EXTERNAL. Full-task completion stays 34 of 52, 65.4%. The pre-existing `node --watch` replaced the port 3001 process while these server files were saved. No signal was sent.

**T-16.3 collection boundary, 6 December 2026, 13:08 Europe/Berlin.** Sixteen production `estimateVat` calls were classified. `quoteCommercialPrice` still returns the snapshot gross as `finalRecommendedPrice` and now sets `collectableGross` null, `chargeable` false, and `vatRateVerified` false. `placeCustomerOrder` keeps that gross as an estimate and sets `vatCents` null, `collectableCents` null, `payableCents` null, and `taxCode` `RATE_WAITING`. `recordPayment` returns `TAX_NOT_CHARGEABLE` when the order snapshot or an unverified rate is supplied. A missing VAT figure is no longer treated as zero in `profit`. The trade-flow finance booking does not add unverified VAT. The filing seal forces `chargeable` false, `finalized` false, and `advantageApplied` false. Germany stays out of the 26-country pool. `server/__tests__/estimateVatCollection.test.mjs` plus the seven neighbouring files passed: 8 files, 28 tests, exit 0, 13:08 Europe/Berlin, database `/tmp/buzzard-test-sqlite`. Checkout `calculateTax` and `computeOrderTotals` still use the snapshot rate without an `estimateVat` call, and `priceWriteGate` still reads `finalRecommendedPrice` without checking `chargeable`. Those remain `NEEDS_HUMAN_REVIEW`. T-16.3 stays open. Full-task completion stays 34 of 52, 65.4%.

**T-17.3 preparation, 6 December 2026, 12:58 Europe/Berlin.** No process was signalled. Port 3000 is still PID 1564191, `next-server` v15.5.29, cwd this worktree, started 5 December 2026, 22:48 Europe/Berlin, parent `next dev` under `scripts/dev-all.mjs`. Port 3001 is PID 1921981, `/exec-daemon/node server.js`, cwd `server/` of this worktree, parent `node --watch server.js` PID 1564170, started 6 December 2026, 12:40 Europe/Berlin. The earlier listener PID 1811423 is gone. `JWT_SECRET` and `AUTH_SECRET` are unset in both listeners. The values were not read. `server/lib/jwtSecret.js` blob `ed40105a6bf3f7b85e1ae34bec1fd58831b63662` still matches HEAD. With both secrets unset, that file keeps a random per-process key, so a restart would invalidate sessions. Git HEAD at the 3001 start clock was `83a28779a9674e24dd73ac75229675e4e1780f03`. Commits `7b0d29f2` (11:40 UTC) and `aea8a5c0` (11:53 UTC) landed after that start, and the PID did not change, so the running process is not evidence of HEAD `aea8a5c0`. `prepareLiveReload` records the plan and returns `reloadAllowed: false`, `portsTouched: false`, and `signalsSent: false`. With both secrets unset the code is `RELOAD_BLOCKED_UNSTABLE_SECRET` and `sessionRisk` is `SIGNING_KEY_ROTATES_ON_RESTART`. The plan keeps the old process until a replacement is healthy, and this call starts neither process. `server/__tests__/liveReloadPreparation.test.mjs` passed: 1 file, 1 test, exit 0, 12:58 Europe/Berlin, database `/tmp/buzzard-test-sqlite/reload-prep.sqlite`. T-17.3 stays NOT_STARTED for the live restart and BLOCKED_EXTERNAL. Full-task completion stays 34 of 52, 65.4%. No phase is VERIFIED_COMPLETE.

**T-1.2, 6 December 2026, 11:44 Europe/Berlin.** The API on port 3001 is PID 1811423, started 08:27 Europe/Berlin, cwd `server/` of this worktree, command `node server.js` under `node --watch`. `server/lib/jwtSecret.js` was last committed in `9b86c1b70159c32d644f2596f61ae8388ad401ec`. Its blob `ed40105a6bf3f7b85e1ae34bec1fd58831b63662` matches the worktree, HEAD, and the commit checked out when the process started. The file mtime is 21 November 2026, 16:12 Europe/Berlin, before that start. `JWT_SECRET` and `AUTH_SECRET` are unset in that process, so the loaded file uses its random per-process key. The secret value was not read. Port 3000 is `next-server` and does not load this file. T-1.2 is VERIFIED_COMPLETE for that file load. T-17.3 was not started.

**Execution pass, 6 December 2026, 11:57 Europe/Berlin.** HEAD `f63049fd55a5083d71bc6819cdf226147412dfea`. No task gained `VERIFIED_COMPLETE` in this pass. `server/` has no diff against `e3c6652f`, the commit at API start, so PID 1811423 already has this tree’s server code. Ports 3000 and 3001 were still listening and were not restarted. `npx vitest run server/__tests__/liveApiReloadGate.test.mjs server/__tests__/phases6to21Gate.test.mjs server/__tests__/phase2L2SeoCopy.test.mjs` passed: 3 files, 23 tests, exit 0, database `/tmp/buzzard-exec-gates.sqlite`. Sales stayed `LOCKED`. Egress stayed `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` and `anyLive` stayed false.

| ID | Status after this pass | Why it is not VERIFIED_COMPLETE |
|---|---|---|
| T-2.1 / C-01 | PARTIAL | 8,466 empty slots, 469 wrong-language rows, 374 unapproved texts, 113 wording pairs, and 12 repeated German names. No same-id source. New strings were not invented. German names were not stored as translations. The 20 approvals and 135 alignments stay. `reviewed` stays 0 |
| T-17.3 | NOT_STARTED, BLOCKED_EXTERNAL | `SEC_LIVE_RESTART` stays blocked. `requestLiveApiReload` on ports 3000 and 3001 returns `live_port_restart_forbidden` and `restarted: false`. A restart would interrupt the dev API and rotate its unconfigured signing key without loading newer server code |
| T-4.2 | BLOCKED_EXTERNAL | Supplier account and owner arm. `SUP_LIVE_API` |
| T-5.2 | BLOCKED_EXTERNAL | Price-write approval. Sales stay locked. `PRICE_LIVE_WRITE` |
| T-6.4 | BLOCKED_EXTERNAL | Supplier account and owner arm. `ORD_LIVE_SUBMIT` |
| T-7.2 | BLOCKED_EXTERNAL | PSP account. No money moved. `PAY_LIVE_CAPTURE`, `PAY_LIVE_REFUND` |
| T-8.2 | BLOCKED_EXTERNAL | Carrier accounts. `LOG_LIVE_RATES` |
| T-9.2 | NOT_STARTED, BLOCKED_EXTERNAL | Vision vendor. `TEX_LIVE_TRYON` |
| T-10.3 | BLOCKED_EXTERNAL | Marketplace OAuth. `MKT_LIVE_PUBLISH` |
| T-12.2 | BLOCKED_EXTERNAL | IMAP/SMTP account. `CS_LIVE_INBOX` |
| T-13.2 | BLOCKED_EXTERNAL | Telephony account. `PUSAT_LIVE_VOICE` |
| T-14.2 | BLOCKED_EXTERNAL | External LLM and an egress exception. `SPEC_LIVE_COUNCIL` |
| T-15.3 | BLOCKED_EXTERNAL | CDN account. `SF_LIVE_CDN` |
| T-16.3 | BLOCKED_EXTERNAL | Tax authority. `TAX_CONNECT_LIVE` |
| T-18.2 | BLOCKED_EXTERNAL | Ad account. `MKT_LIVE_ADS` |
| T-19.2 | BLOCKED_EXTERNAL | Warehouse. `ADM_LIVE_BI` |
| T-20.2 | BLOCKED_EXTERNAL | External load target. `PERF_LOAD_TEST` |
| T-21.3 | BLOCKED_EXTERNAL | Production rehearsal approval. `E2E_PRODUCTION_RUN` |

B and D are not tasks in this register. No phase is `VERIFIED_COMPLETE`. The 21 phases stay `SOFTWARE_PARTIAL`. Ledger percents were not raised. The rows below this note that still call T-1.2 unverified are the earlier record.

**Local infrastructure pass, 6 December 2026, 12:02 Europe/Berlin.** Started at HEAD `a5ff2621e12f13d9db0c00361169a37e7fd56cce`. Eighteen existing gate files were run with sales off and `BUZZARD_ISOLATED=1`. Seventeen files passed on the first run. `loadHarnessGate.test.mjs` failed once because `BUZZARD_DB_PATH` was `/tmp/buzzard-local-gates.sqlite`, outside `/tmp/buzzard-test-sqlite`. The same file then passed with `BUZZARD_DB_PATH=/tmp/buzzard-test-sqlite/local-gates.sqlite`: 3 tests, exit 0. Product code was not changed. Combined result: 18 files, 83 tests, 0 failed. No translation was written. The 113 wording pairs and 12 repeated German names were not changed. C-01 stays PARTIAL.

Local software and the live id are separate. A passing local gate does not make the task `VERIFIED_COMPLETE`.

| ID | Local software | Live integration |
|---|---|---|
| T-4.2 | Dry API, XML, and CSV adapters stay `networkBlocked`. Phase 4 test passed | `SUP_LIVE_API` BLOCKED_EXTERNAL. Supplier account |
| T-5.2 | Quote and armed-write refusal. `priceWriteGate` passed | `PRICE_LIVE_WRITE` BLOCKED_EXTERNAL. Sales stay locked |
| T-6.4 | Dry submit refusal. `supplierOrderSubmission` passed | `ORD_LIVE_SUBMIT` BLOCKED_EXTERNAL. Supplier account |
| T-7.2 | Capture and refund refusal. `pspCaptureRefundGate` passed | `PAY_LIVE_CAPTURE`, `PAY_LIVE_REFUND` BLOCKED_EXTERNAL. PSP account |
| T-8.2 | Dry carrier quote, no checkout change. `carrierRateGate` passed | `LOG_LIVE_RATES` BLOCKED_EXTERNAL. Carrier account |
| T-9.2 | Demo try-on stays off. `textileReadiness` passed | `TEX_LIVE_TRYON` BLOCKED_EXTERNAL. Vision vendor. Live call NOT_STARTED |
| T-10.3 | Sandbox publish refusal. `marketplacePublishGate` passed | `MKT_LIVE_PUBLISH` BLOCKED_EXTERNAL. Marketplace OAuth |
| T-12.2 | Local mailbox refusal. `mailboxGate` passed | `CS_LIVE_INBOX` BLOCKED_EXTERNAL. IMAP/SMTP |
| T-13.2 | Local voice refusal. `liveVoiceGate` passed | `PUSAT_LIVE_VOICE` BLOCKED_EXTERNAL. Telephony account |
| T-14.2 | Local council refusal. `liveCouncilGate` passed | `SPEC_LIVE_COUNCIL` BLOCKED_EXTERNAL. External model and egress exception |
| T-15.3 | CDN warm refusal. `cdnWarmGate` passed | `SF_LIVE_CDN` BLOCKED_EXTERNAL. CDN account |
| T-16.3 | Tax filing refusal. `taxConnectFilingGate` passed | `TAX_CONNECT_LIVE` BLOCKED_EXTERNAL. Tax authority |
| T-17.3 | Reload refusal, ports untouched. `liveApiReloadGate` passed | `SEC_LIVE_RESTART` BLOCKED_EXTERNAL. NOT_STARTED |
| T-18.2 | Ad publish refusal. `paidAdsGate` passed | `MKT_LIVE_ADS` BLOCKED_EXTERNAL. Ad account |
| T-19.2 | BI export refusal. `productionBiGate` passed | `ADM_LIVE_BI` BLOCKED_EXTERNAL. Warehouse |
| T-20.2 | One synthetic queue recovery, external harness refused. `loadHarnessGate` passed | `PERF_LOAD_TEST` BLOCKED_EXTERNAL. Load target |
| T-21.3 | Rehearsal refusal. `productionRehearsalGate` passed | `E2E_PRODUCTION_RUN` BLOCKED_EXTERNAL. Production approval |

Full-task completion stays 34 of 52, 65.4%. These 17 rows are not added to the 34. T-2.1 stays the one PARTIAL task.

**Local feed parse, 6 December 2026, 12:06 Europe/Berlin.** `XmlSupplierAdapter.parseLocalFeed` and `CsvSupplierAdapter.parseLocalFeed` read a local XML or CSV string into the existing normalized product shape. A URL is refused with `network_blocked` and `networkAttempted: false`. An empty feed, a feed with no sku column, and a row without a sku do not become products. `fetchProducts` still throws the network block. `SUP_LIVE_API` stays BLOCKED_EXTERNAL. T-4.2 is not `VERIFIED_COMPLETE`. Evidence: `server/__tests__/supplierLocalFeedParse.test.mjs`, plus `supplierImportFeed.test.mjs` and `phase4SupplierAutomation.test.mjs`, 3 files, 10 tests, exit 0, database `/tmp/buzzard-test-sqlite/local-feed.sqlite`. The first XML assertion failed because the parser returned the GTIN as a number; the adapter now stores it as a string, and the same three files passed. C-01 was not rescanned. No translation was written.

**Local engines T-5.2 through T-8.2, 6 December 2026, 12:14 Europe/Berlin.** Full-task completion stays 34 of 52, 65.4%. The live half of each row stays BLOCKED_EXTERNAL.

| Task | Local software | Live integration | Evidence |
| --- | --- | --- | --- |
| T-5.2 | VERIFIED_COMPLETE | `PRICE_LIVE_WRITE` BLOCKED_EXTERNAL | `priceQuoteHistory.test.mjs`, `commercialCore.test.mjs`, `autonomousContinuationV3.test.mjs`: 3 files, 21 tests, exit 0. First history assertion failed because a higher market ceiling did not change the quote. The second quote now changes supplier cost. Database `/tmp/buzzard-test-sqlite/price-quote.sqlite` |
| T-6.4 | VERIFIED_COMPLETE | `ORD_LIVE_SUBMIT` BLOCKED_EXTERNAL | `localCustomerOrder.test.mjs`, `remainingSoftwareGaps.test.mjs`, `masterSoftwareCompletion.test.mjs`: 3 files, 18 tests, exit 0 |
| T-7.2 | VERIFIED_COMPLETE | `PAY_LIVE_CAPTURE`, `PAY_LIVE_REFUND` BLOCKED_EXTERNAL | `localPaymentLedger.test.mjs`: 1 file, 2 tests, exit 0. No money moved |
| T-8.2 | VERIFIED_COMPLETE | `LOG_LIVE_RATES` BLOCKED_EXTERNAL | `localShipmentRecord.test.mjs`, `carrierRateGate.test.mjs`: 2 files, 7 tests, exit 0. No label and no tracking number |

T-5.2 reads automotive 11%, drinks 15%, and other 7% from `pricingPolicy`, with minimum net profit 0.50 EUR and market undercut 0.10 EUR. A missing cost stays null. The quote explanation and product history do not write `price_overrides`. T-6.4 creates `ord_` with a price snapshot before supplier selection. Stock purchase stays `HUMAN_GATE_REQUIRED`. Cancel and return record no refund. T-7.2 keeps accounting `UNPOSTED`. Capture stays `CAPTURE_WAITING`. A refund without a PSP capture stays `REFUND_WITHOUT_CAPTURE`. T-8.2 records DHL, DPD, GLS, Hermes, and UPS locally. Delivery cost stays null with `CARRIER_ACCOUNT_REQUIRED`. Customer tracking has no number.

**Local engines T-9.2, T-10.3, T-12.2, and T-13.2, 6 December 2026, 12:21 Europe/Berlin.** Full-task completion stays 34 of 52, 65.4%. The live half of each row stays BLOCKED_EXTERNAL.

| Task | Local software | Live integration | Evidence |
| --- | --- | --- | --- |
| T-9.2 | VERIFIED_COMPLETE | `VISION_MODEL` BLOCKED_EXTERNAL | `localTryOnSession.test.mjs`, `textileReadiness.test.mjs`: 2 files, 8 tests, exit 0. No image was generated and no photo bytes were kept |
| T-10.3 | VERIFIED_COMPLETE | `MKT_LIVE_PUBLISH` BLOCKED_EXTERNAL | `localMarketplaceListing.test.mjs`, `marketplacePublishGate.test.mjs`: 2 files, 8 tests, exit 0. No listing was created |
| T-12.2 | VERIFIED_COMPLETE | `MAIL_LIVE` BLOCKED_EXTERNAL | `localMailboxMessage.test.mjs`, `mailboxGate.test.mjs`, `autonomousContinuationV3.test.mjs`: 3 files, 20 tests, exit 0. No message was sent |
| T-13.2 | VERIFIED_COMPLETE | `VOICE_LIVE` BLOCKED_EXTERNAL | `localVoiceSession.test.mjs`, `liveVoiceGate.test.mjs`: 2 files, 6 tests, exit 0. No call was placed |

T-9.2 runs one session over the existing size chart, outfit rules, and image check. The model adapter stays `BLOCKED`. Deleting the session removes metadata. T-10.3 records an Amazon preview, an update wait, a cancel wait, and a held retry. A non-euro price is not converted. Published count stays 0. T-12.2 classifies German, English, Turkish, and Arabic, drafts from a template, and holds returns and refunds for a person. Duplicate messages stay one queue row. T-13.2 opens a loopback session through the existing signaling room. STT and TTS stay unconfigured. A `voice_call` task stays `live_voice_not_verified`. Audio is not stored.

**Local engines T-14.2, T-15.3, T-16.3, and T-18.2, 6 December 2026, 12:28 Europe/Berlin.** Full-task completion stays 34 of 52, 65.4%. The live half of each row stays BLOCKED_EXTERNAL.

| Task | Local software | Live integration | Evidence |
| --- | --- | --- | --- |
| T-14.2 | VERIFIED_COMPLETE | `SPEC_LIVE_COUNCIL` BLOCKED_EXTERNAL | `localCouncilWork.test.mjs`, `liveCouncilGate.test.mjs`: 2 files, 6 tests, exit 0. No hosted model was called |
| T-15.3 | VERIFIED_COMPLETE | `SF_LIVE_CDN` BLOCKED_EXTERNAL | `localMediaStore.test.mjs`, `cdnWarmGate.test.mjs`: 2 files, 6 tests, exit 0. Files under `/tmp/buzzard-test-sqlite/local-media`. No CDN publish |
| T-16.3 | VERIFIED_COMPLETE | `TAX_CONNECT_LIVE` BLOCKED_EXTERNAL | `localTaxQuote.test.mjs`: 1 file, 2 tests, exit 0. No filing and no payment |
| T-18.2 | VERIFIED_COMPLETE | `MKT_LIVE_ADS` BLOCKED_EXTERNAL | `localCampaignPlan.test.mjs`: 1 file, 2 tests, exit 0. No ad account was charged |

T-14.2 assigns work through the existing Pusat board. Priority is the board rank, then the original step order. Esat Bey, Doğu Bey, customs, price, stock, SEO, customer, sales analysis, and category stay the registered members. Stock purchase and payment return `AUTHORITY_DENIED` and are not dispatched. A customs screen without a person stays `human_approval_required`. A personal memory read by another member stays `memory_denied`. T-15.3 stores a PNG under a `med_` name with mode `0600`, checks SHA-256, and keeps the owner gate. WebP, AVIF, and the 128-pixel thumbnail stay `ENCODER_NOT_CONFIGURED` with null bytes. Cache invalidation raises `cacheGeneration` and does not purge a CDN. T-16.3 reads standard rates from `data/standard-vat.json` through the existing snapshot dated 2026-10-22. Germany stays a separate count from the other countries. A reduced class stays `REDUCED_RATE_UNVERIFIED` with a null rate. B2B stays `VIES_UNVERIFIED`. A missing net is not treated as zero. The existing reserve split stays unpaid. T-18.2 drafts Mira, Leon, Amelia, and Adrian on the existing cast check. A paper reserve does not spend. Human approval changes the code to `APPROVED_NOT_PUBLISHED` and leaves `published` false. Conversion rows stay uncounted. Voice and digital-human status are not reported as live.

**Media encode and tax validation, 6 December 2026, 12:40 Europe/Berlin.** Full-task completion stays 34 of 52, 65.4%. The 12:28 note that WebP, AVIF, and the thumbnail were `ENCODER_NOT_CONFIGURED` is replaced by this run. The live half of each row stays BLOCKED_EXTERNAL.

| Task | Local software | Live integration | Evidence |
| --- | --- | --- | --- |
| T-15.3 | VERIFIED_COMPLETE | `SF_LIVE_CDN` BLOCKED_EXTERNAL | `localMediaStore.test.mjs`, `cdnWarmGate.test.mjs`: 2 files, 6 tests, exit 0, 12:38 Europe/Berlin. Pillow opened the WebP, AVIF, and 128 thumbnail |
| T-16.3 | VERIFIED_COMPLETE | `TAX_CONNECT_LIVE` BLOCKED_EXTERNAL | `localTaxQuote.test.mjs`: 1 file, 2 tests, exit 0, 12:40 Europe/Berlin. `ab27Commerce.test.mjs` stayed green in the same check. No VIES network and no filing |

T-15.3 keeps the original PNG or JPEG and writes `med_*.webp`, `med_*.avif`, and `med_*.thumb.webp` beside it. The thumbnail canvas is 128×128. A 320×240 source keeps a 128×96 image inside that canvas. Derivative EXIF length is 0. SHA-256 is checked on read. A failed decode leaves no `.partial` file. Delete removes the original and the three derivatives. Owner and `pim_` checks stay. T-16.3 reads standard figures from `data/standard-vat.json` and their status from `data/vat-rate-status.json`. The snapshot is `UNVERIFIED_SNAPSHOT`, the validity window is empty, and `quoteLocalTax` returns `RATE_WAITING` with `rate`, `vat`, and `gross` null. Germany's snapshot figure stays 19 and France's stays 20, both unchargeable. Reduced rates stay `MISSING`. A local VIES adapter records valid, invalid, unreachable, and uncertain results. `advantageApplied` and `vatIdVerified` stay false. `calculateVatAmount` rounds a supplied fixture and does not claim a country rate. `taxReserves.split` is unchanged.

**Local engines T-19.2, T-20.2, and T-21.3, 6 December 2026, 12:53 Europe/Berlin.** Full-task completion stays 34 of 52, 65.4%. The live half of each row stays BLOCKED_EXTERNAL. Ports 3000 and 3001 were not restarted.

| Task | Local software | Live integration | Evidence |
| --- | --- | --- | --- |
| T-19.2 | VERIFIED_COMPLETE | `ADM_LIVE_BI` BLOCKED_EXTERNAL | `localBiReport.test.mjs`: 1 file, 2 tests, exit 0, 12:51 Europe/Berlin. No warehouse host |
| T-20.2 | VERIFIED_COMPLETE | `PERF_LOAD_TEST` BLOCKED_EXTERNAL | `localPerformanceMeasure.test.mjs`: 1 file, 1 test, exit 0, 12:52 Europe/Berlin. Measured elapsed 180.57 ms on the recorded run |
| T-21.3 | VERIFIED_COMPLETE | `E2E_PRODUCTION_RUN` BLOCKED_EXTERNAL | `localRehearsal.test.mjs`: 1 file, 1 test, exit 0, 12:53 Europe/Berlin. The first run failed `PRECHECK_FAILED` because the ready flag was inverted. The same file then passed. No production rehearsal |

T-19.2 ingests local facts into the existing BI gate. Germany stays in its own bucket. Collected cents are the only recognized amount. Uncollected cents stay separate. An `UNVERIFIED_SNAPSHOT` VAT amount is stored as null. Gross, net, VAT, and reserve stay separate fields. A missing source can be retried once, then `RETRY_EXHAUSTED`. A repeated source id is `DUPLICATE`. T-20.2 times local search, category, listing, detail, price, stock, cart, order, locale, media hash, one queue lease, one database health read, and one Pillow encode. The recorded run used 4 iterations and concurrency 2 in one process. Elapsed 180.571 ms. Throughput 459.65 operations per second. CPU user 12366 µs, system 2770 µs. Heap 5066576 before and 5769784 after. RSS 59621376. Media hash mean 0.0568 ms. Media encode 109.242 ms, one sample. Queue 21.308 ms. The injected recovery failed once and then recovered in 0.006 ms. These figures are that run, not a production certificate. T-21.3 uses the existing durable queue, isolated backup, and restore. A child waits for its parent. A worker cannot approve. A human approval releases the local task and does not start production. The fragile task reaches `DEAD_LETTER`. The restored queue has 4 tasks and an audit count above 0. Backup integrity is `ok`.

**Current branch:** `cursor/phases-33-50-completion-c293`  
**A-01 measured code:** `e32bac4404682edf46ee12893ede72233e245e3e`. That SHA is the code under the 5 December 20:43 Europe/Berlin Vitest run.  
**PR:** #519, open, not merged  
**A-01:** 5 December 2026, 20:43 Europe/Berlin. Vitest 3.2.7, one worker, files in sequence, `BUZZARD_DB_PATH=/tmp/buzzard-test-sqlite/buzzard-test-a01.db`, `BUZZARD_SALES_ENABLED=0`, `BUZZARD_ISOLATED=1`. 268 files passed. 2432 tests passed, 0 failed, 0 skipped. Duration 228.90s. Exit code 0. Node filesystem, libc, and inotify catalog access: 0. Synthetic catalog SHA-256 stayed `b74bfba15ae2b43a695d4db81fc68913aaf74f4f0dcbe069af4793d7ef17516e`. Sales stay `LOCKED`. Egress stays `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` and `anyLive` stay false. Ledger percents were not changed. No phase is `VERIFIED_COMPLETE`. Raw output: `docs/software-completion/BUZZARD_A01_VITEST_RAW_2026-12-05T2043.txt`.

The conditional test in `testIsolation.test.mjs` passed. The 18 files negated by `vitest.config.ts` were not in this package. Leaving them out is not an A-01 failure. The 14:19 run remains the historical record below: 266 files, 263 passed and 3 failed, 2413 passed tests, 4 failed, 1 skipped, exit code 1, measured code `e4b89029fb30ed11395a321d25b03fed2a45bbbe`.

**A-01 record commit:** `4d85d0364704582317b2bce78c9714586f6eb69d`. That commit stores the 20:43 evidence. It is not the measured code.

## A-group status, reconciled 5 December 2026

| Task | Status | Evidence on this reconciliation |
|---|---|---|
| A-01 | VERIFIED | Raw file, this register, Master Status, and `honestLedger.vitestServer` agree on Vitest 3.2.7, 268/268 files, 2432/2432 tests, 0 failed, 0 skipped, 228.90s, exit 0 |
| A-02 | VERIFIED | Master Status and this register both keep 20:43 on `e32bac44` and 14:19 on `e4b89029` |
| A-03 | VERIFIED | Ledger current object uses HEAD `e32bac4404682edf46ee12893ede72233e245e3e` and the 20:43 raw file. `history[0]` is the unchanged 14:19 result |
| A-04 | VERIFIED | 5 December 2026, 21:05 Europe/Berlin, HEAD `c6dc210c6f865cc4d394ef8a86126afd093ee39f`. 10 `node:test` files, 221 passed, each exit 0. 8 heavy files, 34 passed, exit 0, 418.26s. Monitors 0. `docs/software-completion/BUZZARD_A04_FINAL_EVIDENCE_2026-12-05.md`. The 17:52 and 18:07 passes stay historical |
| A-05 | VERIFIED | `backupAutomationSafety.test.mjs` (3 tests), including `runBackup` on `/tmp`, passed in the 20:43 raw file |
| A-06 | VERIFIED | `jobScheduler.test.mjs` (4 tests) and `schedulerQueueHa.test.mjs` (3 tests) passed in the 20:43 raw file |
| A-07 | VERIFIED | 22:14 Europe/Berlin on `f667bd920db7bee83fc980f2845b49465a7f4b08`. Unit 269/2439 exit 0. Heavy 8/34 exit 0. Lint exit 0. Typecheck exit 0. Both audits 0. The 22:08 PARTIAL note and the 17:11 scan stay historical |

Seven tasks are VERIFIED. No phase is `VERIFIED_COMPLETE`.

Open because of this reconciliation:

1. The 17:11 Europe/Berlin finding list (1 Critical and 14 Moderate) was the open item at that time. The 22:08 Europe/Berlin note left A-07 PARTIAL because the session logs had no commit SHA. The 22:14 Europe/Berlin run on `f667bd920db7bee83fc980f2845b49465a7f4b08` closed that gap: unit, heavy, lint, and typecheck each exited 0 with that SHA at both ends. A-04 stays closed by the 21:05 Europe/Berlin run on `c6dc210c`. A counted list of 8 backup checks, and a list of seven HA scenarios, are not in the saved raw files.

## Current open work after the 20:43 A-01 run

A software gate that passes is not a completed live task. Human approval and external accounts stay open. The default Vitest package passing does not close the live rows below.

| ID | Software on this HEAD | Live | Stays open because |
|---|---|---|---|
| T-2.1 | 321 of 330 L2 nodes have no reviewed non-German label | Copy was not invented | Human review. `docs/software-completion/T-2.1-unreviewed-l2-labels.json` |
| T-1.2 | Running API on ports 3000 and 3001 was not inspected | Not verified | Human window. Ports were not restarted |
| T-4.2 | GET gate stays closed unless armed | `SUP_LIVE_API` BLOCKED_EXTERNAL | Supplier account and owner arm |
| T-5.2 | `priceWriteGate.test.mjs` passed, 9 tests | `PRICE_LIVE_WRITE` BLOCKED_EXTERNAL | Price-write approval |
| T-6.4 | `supplierOrderSubmission.test.mjs` passed, 7 tests | `ORD_LIVE_SUBMIT` BLOCKED_EXTERNAL | Supplier account and owner arm |
| T-7.2 | `pspCaptureRefundGate.test.mjs` passed, 7 tests | `PAY_LIVE_CAPTURE`, `PAY_LIVE_REFUND` BLOCKED_EXTERNAL | PSP account. No money moved |
| T-8.2 | `carrierRateGate.test.mjs` passed, 5 tests | `LOG_LIVE_RATES` BLOCKED_EXTERNAL | Carrier accounts |
| T-9.2 | Try-on stays `VISION_MODEL_BLOCKED` | `TEX_LIVE_TRYON` BLOCKED_EXTERNAL | Vision vendor |
| T-10.3 | `marketplacePublishGate.test.mjs` passed, 6 tests | `MKT_LIVE_PUBLISH` BLOCKED_EXTERNAL | Marketplace OAuth |
| T-12.2 | `mailboxGate.test.mjs` passed, 6 tests | `CS_LIVE_INBOX` BLOCKED_EXTERNAL | IMAP/SMTP account |
| T-13.2 | `liveVoiceGate.test.mjs` passed, 4 tests | `PUSAT_LIVE_VOICE` BLOCKED_EXTERNAL | Telephony account |
| T-14.2 | `liveCouncilGate.test.mjs` passed, 4 tests | `SPEC_LIVE_COUNCIL` BLOCKED_EXTERNAL | External LLM and egress exception |
| T-15.3 | `cdnWarmGate.test.mjs` passed, 4 tests | `SF_LIVE_CDN` BLOCKED_EXTERNAL | CDN account |
| T-16.3 | `taxConnectFilingGate.test.mjs` passed, 4 tests | `TAX_CONNECT_LIVE` BLOCKED_EXTERNAL | Tax authority |
| T-17.3 | `liveApiReloadGate.test.mjs` passed, 3 tests | `SEC_LIVE_RESTART` BLOCKED_EXTERNAL | Human restart window. Same window as T-1.2 |
| T-18.2 | `paidAdsGate.test.mjs` passed, 3 tests | `MKT_LIVE_ADS` BLOCKED_EXTERNAL | Ad account |
| T-19.2 | `productionBiGate.test.mjs` passed, 3 tests | `ADM_LIVE_BI` BLOCKED_EXTERNAL | Warehouse |
| T-20.2 | `loadHarnessGate.test.mjs` passed, 3 tests | `PERF_LOAD_TEST` BLOCKED_EXTERNAL | External load target |
| T-21.3 | `productionRehearsalGate.test.mjs` passed, 3 tests | `E2E_PRODUCTION_RUN` BLOCKED_EXTERNAL | Production rehearsal approval |

Not in the 20:43 package: `part24`, `part27` through `part35`, `antaliaCommands`, `commandCatalog`, `councilCompletion`, `councilFloor`, `councilLive`, `councilSystem`, `personalVoice`, `realLocalModel`, and Playwright. Those 18 files passed later, on 5 December 2026 at 21:05 Europe/Berlin, HEAD `c6dc210c6f865cc4d394ef8a86126afd093ee39f`: 221 `node:test` and 34 heavy Vitest tests, 0 failed. A-04 is VERIFIED. The 17:11 Europe/Berlin npm audit left 1 Critical and 14 Moderate findings unfixed, and that raw JSON is not in git. Later package commits, the 22:08 Europe/Berlin audit, and the 22:14 Europe/Berlin HEAD-matched run are recorded in `docs/software-completion/BUZZARD_A07_FINAL_EVIDENCE_2026-12-05.md`. A-07 is VERIFIED on `f667bd920db7bee83fc980f2845b49465a7f4b08`. Inside the 20:43 package, `backupAutomationSafety.test.mjs` (3) and `jobScheduler.test.mjs` (4) plus `schedulerQueueHa.test.mjs` (3) passed, so A-05 and A-06 are VERIFIED on this measured code.

## Earlier open work after the 14:19 A-01 run

**A-01 measured code:** `e4b89029fb30ed11395a321d25b03fed2a45bbbe`. That SHA is the code under the 14:19 Europe/Berlin Vitest run.  
**HEAD when the A-04/A-07 evidence note started:** `6ae39192afb92ac9e4a306cb011c888802cacd9b`. The commit that adds this paragraph is documentation only and is not a new test run.  
**PR:** #519, open, not merged  
**A-01:** 5 December 2026, 14:19 Europe/Berlin. Vitest 3.2.7 on `/tmp/buzzard-test-sqlite/a01-isolated.db`. 266 files: 263 passed, 3 failed. 2413 passed tests, 4 failed tests, 1 skipped test, 2418 total. Exit code 1. `server/data/buzzard.db` was not opened. Ledger percents were not changed. No phase is `VERIFIED_COMPLETE`.

## Open work recorded after the 14:19 A-01 run

A software gate that passes is not a completed live task. Human approval and external accounts stay open. The sentences in this section describe the 14:19 run.

| ID | Software on this HEAD | Live | Stays open because |
|---|---|---|---|
| T-2.1 | 321 of 330 L2 nodes have no reviewed non-German label | Copy was not invented | Human review. `docs/software-completion/T-2.1-unreviewed-l2-labels.json` |
| T-1.2 | Running API on ports 3000 and 3001 was not inspected | Not verified | Human window. Ports were not restarted |
| T-4.2 | GET gate stays closed unless armed | `SUP_LIVE_API` BLOCKED_EXTERNAL | Supplier account and owner arm |
| T-5.2 | `priceWriteGate.test.mjs` passed, 9 tests | `PRICE_LIVE_WRITE` BLOCKED_EXTERNAL | Price-write approval |
| T-6.4 | `supplierOrderSubmission.test.mjs` passed, 7 tests | `ORD_LIVE_SUBMIT` BLOCKED_EXTERNAL | Supplier account and owner arm |
| T-7.2 | `pspCaptureRefundGate.test.mjs` passed, 7 tests | `PAY_LIVE_CAPTURE`, `PAY_LIVE_REFUND` BLOCKED_EXTERNAL | PSP account. No money moved |
| T-8.2 | `carrierRateGate.test.mjs` passed, 5 tests | `LOG_LIVE_RATES` BLOCKED_EXTERNAL | Carrier accounts |
| T-9.2 | Try-on stays `VISION_MODEL_BLOCKED` | `TEX_LIVE_TRYON` BLOCKED_EXTERNAL | Vision vendor |
| T-10.3 | `marketplacePublishGate.test.mjs` passed, 6 tests | `MKT_LIVE_PUBLISH` BLOCKED_EXTERNAL | Marketplace OAuth |
| T-12.2 | `mailboxGate.test.mjs` passed, 6 tests | `CS_LIVE_INBOX` BLOCKED_EXTERNAL | IMAP/SMTP account |
| T-13.2 | `liveVoiceGate.test.mjs` passed, 4 tests | `PUSAT_LIVE_VOICE` BLOCKED_EXTERNAL | Telephony account |
| T-14.2 | `liveCouncilGate.test.mjs` passed, 4 tests | `SPEC_LIVE_COUNCIL` BLOCKED_EXTERNAL | External LLM and egress exception |
| T-15.3 | `cdnWarmGate.test.mjs` passed, 4 tests | `SF_LIVE_CDN` BLOCKED_EXTERNAL | CDN account |
| T-16.3 | `taxConnectFilingGate.test.mjs` passed, 4 tests | `TAX_CONNECT_LIVE` BLOCKED_EXTERNAL | Tax authority |
| T-17.3 | `liveApiReloadGate.test.mjs` passed, 3 tests | `SEC_LIVE_RESTART` BLOCKED_EXTERNAL | Human restart window. Same window as T-1.2 |
| T-18.2 | `paidAdsGate.test.mjs` passed, 3 tests | `MKT_LIVE_ADS` BLOCKED_EXTERNAL | Ad account |
| T-19.2 | `productionBiGate.test.mjs` passed, 3 tests | `ADM_LIVE_BI` BLOCKED_EXTERNAL | Warehouse |
| T-20.2 | `loadHarnessGate.test.mjs` passed, 3 tests | `PERF_LOAD_TEST` BLOCKED_EXTERNAL | External load target |
| T-21.3 | `productionRehearsalGate.test.mjs` passed, 3 tests | `E2E_PRODUCTION_RUN` BLOCKED_EXTERNAL | Production rehearsal approval |

On the 14:19 run, `phase1CoreIntegrity.test.mjs` did not pass on this worktree: `percentComplete` was 91.7, and protected runtime files are present, so the clean-checkout absence check is false. That does not close T-1.2 and does not make phase 1 `VERIFIED_COMPLETE`. `items69to86LocalCatalog.test.mjs` did not find `wms_reservations`. `pusatTalk.test.mjs` did not match `/buzzard/i`. Those three failures were not rewritten into passes in that run. The 20:43 package later passed those three files.

Not run in the 14:19 package, and not treated as passed there: `part24`, `part27` through `part35`, `antaliaCommands`, `commandCatalog`, `councilCompletion`, `councilFloor`, `councilLive`, `councilSystem`, `personalVoice`, `realLocalModel`, and Playwright. One test in `testIsolation.test.mjs` stayed skipped because `BUZZARD_ISOLATED` was not `1`. The 20:43 run set that variable and the conditional test passed. Those 18 files stayed outside both default packages.

Still recorded from the 14:19 run: the 4 failed tests named above, those 18 excluded files, `runBackup` uncalled in that run, `jobScheduler.js` outside the A-06 queue test, and the unfixed 1 Critical and 14 Moderate npm findings. The raw audit JSON is not in git. The 14:19 measurement SHA stays historical. Detail is in `docs/software-completion/BUZZARD_A04_A07_EVIDENCE_2026-12-05.md`.

The November register below still uses the words “uncommitted” and checkpoint `98eb973`. Those sentences describe 21–22 November 2026. The code they added is in `e4b89029`. Their open and closed task ids remain the source for the table above.

## Earlier register, 21–22 November 2026

**Earlier checkpoint:** `98eb973346da735b526d5299f7808dddcf283d57` on `cursor/phases-33-50-completion-c293`  
**PR:** #519, not merged  
**Phase 21 note:** 21.11.2026, 18:22 Avrupa/Berlin. Now in `e4b89029`.  
**Phase 10 note:** 21.11.2026, 18:53 Avrupa/Berlin. Now in `e4b89029`.  
**Workstream note:** 21.11.2026, 19:50 Avrupa/Berlin. Now in `e4b89029`.  
**T-15.2 update:** 21.11.2026, 21:35 Avrupa/Berlin. The 30 locale pages were opened. The task stayed open at that hour because category and country labels still mixed languages, and the phase 15 gate still had `SF_BROWSER` as `NOT_RUN`.  
**T-15.2 close:** 21.11.2026, 22:23 Avrupa/Berlin. The listed locale, textile, and country-selector checks passed in Chromium. `SF_BROWSER` is `PASS`. Phase 15 stays PARTIAL because `SF_LIVE_CDN` is blocked and `completeClaim` is false.  
**Rule:** A task is remaining until a test asserts the behavior. `percentComplete === 100` does not close a task. Phase 10 excludes `MKT_LIVE_PUBLISH`, phase 17 excludes `SEC_LIVE_RESTART`, phase 20 excludes `PERF_LOAD_TEST`, phase 21 excludes `E2E_PRODUCTION_RUN`, and phase 15 now excludes `SF_LIVE_CDN`, so a percent can read 100 without closing the blocked item. Phase 6 now uses the same rule for `ORD_LIVE_SUBMIT`.

## Local task updates

| ID | Outcome | Evidence |
|----|---------|----------|
| T-21.1 | Asserted in the worktree | `E2E_ORDER_AUTO` is absent. `E2E_AUTOMATION_EXECUTED` requires enqueue, deny, retry to `QUEUED`, and the same row after reopen |
| T-21.2 | Asserted in the worktree | `phase21Integration.test.mjs` checks the 13 workflow ids, each input and output, `captured` false, `moneyMoved` false, `sent` false, `refundIssued` false |
| T-21.3 | Open | `E2E_PRODUCTION_RUN` is `ok: false`, `BLOCKED_EXTERNAL` |
| T-10.1 | Asserted in the worktree | Registry ok requires 10 known channels, `channelCount` equal to that length, `anyLive` false, and `allBlocked` true. An empty array fails |
| T-10.2 | Asserted in the worktree | Invalid GTIN `123` is `ok: false`. Missing image is `IMAGE_MISSING`. The old `validation != null` check is gone |
| T-10.3 | Open | `MKT_LIVE_PUBLISH` is `ok: false`, `BLOCKED_EXTERNAL`. Armed credentials still return `HUMAN_APPROVAL_REQUIRED` |
| T-17.1 | Asserted in the worktree | `evaluateEgress("https://api.openai.com/v1/chat")` is `EXTERNAL_AI_EGRESS_DENIED`. Stripe, loopback, non-HTTPS, and userinfo are denied |
| T-17.2 | Asserted in the worktree | 21.11.2026 19:49 Avrupa/Berlin: jwt, esat, csrf, egress 42–45, admin session, and route-matrix files, 13 files, 308 tests, exit 0 |
| T-17.3 | Open | `SEC_LIVE_RESTART` stays false. Ports 3000 and 3001 were not restarted |
| T-11.1 | Asserted in the worktree | `PIM_SOT_PHASE3` is absent. Identity evidence reads `pim_core_products` and leaves `isSotActive()` false |
| T-11.2 | Asserted in the worktree | Incomplete product publish is `VALIDATION_FAILED`, not `PUBLISHED`. The `validation != null` pass is gone |
| T-8.1 | Asserted in the worktree | Complete fixture shipment is `HUMAN_GATE_REQUIRED` and `liveShipment` false. The OR with `ok === true` is gone |
| T-8.2 | Open | `LOG_LIVE_RATES` stays blocked. Quote total is `UNKNOWN` |
| T-9.1 | Asserted in the worktree | Work occasion returns workwear. Missing measurements return `NO_MEASUREMENTS`. Image adapter is `BLOCKED` |
| T-9.2 | Open | `TEX_LIVE_TRYON` stays blocked |
| T-15.1 | Asserted in the worktree | Empty device report has missing controls. `completeClaim === false` is not the success condition |
| T-15.2 | Asserted in the worktree for the listed storefront scope | 21.11.2026 22:22 Avrupa/Berlin: Chromium opened all 30 locales again after the label tables. First category, textile women and dress labels, and the selected country name matched that locale. No `Elbise` outside Turkish and no `Damenbekleidung` outside German. Arabic `rtl`, header width 375. No console or hydration error. 10 Playwright tests passed (9 commerce + the locale sweep), exit 0. The gate reads `docs/software-completion/t15-2/locales.json` and sets `SF_BROWSER` `PASS` only from that file. `completeClaim` stays false |
| T-20.1 | Asserted in the worktree | 20 samples of `searchAndSort` on 2,000 rows, 20 quotes, 20 sqlite counts, and one recovered queue task. Not a production measurement |
| T-20.2 | Open | `PERF_LOAD_TEST` stays blocked |

T-00 is evidenced for the seven phase files on this worktree. It is not a full-repository vitest run. T-01 stays open: phases 6, 7, 12, 13, 14, 16, 18, and 19 still assert `percentComplete === 100`. The 14:58 counts below are the earlier audit.

Priority: P0 blocks a true completion claim. P1 is a wrong or weak check. P2 is unfinished local work. P3 waits on an outside account and must stay locked.

## Verification gap (all phases)

| ID | Phase | Priority | Task | Depends on | Done when |
|----|------:|----------|------|------------|-----------|
| T-00 | 1–21 | P0 | Re-run the seven phase test files where `better-sqlite3` loads, with `BUZZARD_DB_PATH` on a temp file | Native module present; do not use `server/data/buzzard.db` | Done at 00:22 Avrupa/Berlin on 22.11.2026. Isolated `full.db`. Vitest 179 files, 2009 passed, 1 skipped, 0 failed, 155.81s. `part24` through `part35` stay excluded by `vitest.config.ts` |
| T-01 | 6–21 | P0 | Stop treating `percentComplete === 100` as the test | T-00 | Done at 22:55 Avrupa/Berlin for phases 6–21. Each gate asserts outputs and `completeClaim` stays false while its blocked id remains. A percent of 100 is still not completion |

## Phase tasks

| ID | Phase | Priority | Task | Depends on | Done when |
|----|------:|----------|------|------------|-----------|
| T-1.1 | 1 | P0 | Prove protected JSON hashes from files that are actually in the review, or stop requiring files that Git does not contain | A published baseline | Done at 00:13 Avrupa/Berlin on 22.11.2026. The seven protected files are gitignored and absent. `checkProtectedDataIntegrity` returns `ok: true`, `hashVerified: false`, and `ABSENT_IN_CLEAN_CHECKOUT`. A synthetic file matches only when its SHA-256 matches. 7 tests passed |
| T-1.2 | 1 | P1 | Confirm the running API, if any, loaded `jwtSecret.js` from `9b86c1b7` | Human window; do not restart ports in an audit | BLOCKED_EXTERNAL. Ports 3000 and 3001 must stay up. The running process was not restarted, so this worktree cannot prove which commit it loaded |
| T-1.3 | 1 | P2 | Dev-list “not FAILED” is not a functional test of each item | T-00 | Done at 00:55 Avrupa/Berlin on 22.11.2026. `devList51Items.test.mjs` has one behavior assertion for each of the 51 items. The phase-1 gate is `CORE_DEVLIST_EACH_ITEM`. Items 19, 20, 28, 30, 37, and 41 stay `LIVE_BLOCKED` |
| T-2.1 | 2 | P2 | L2 SEO copy is still out of scope and unfinished | Product copy | PARTIAL at 00:57 Avrupa/Berlin on 22.11.2026. A locale without its own string is `reviewed: false` and `fallbackFrom: "source"`. 9 of 330 L2 nodes have reviewed labels for every non-German locale. 321 do not. Those strings were not invented. The task stays open |
| T-2.2 | 2 | P1 | Re-run category gate after T-00 | T-00 | Done at 00:15 Avrupa/Berlin on 22.11.2026. The test asserts `automotive/bremssystem`, L1 50, and L2 330 directly. Phase 2 stays PARTIAL because L2 SEO copy is still open |
| T-3.1 | 3 | P0 | One product writer | Catalog decision | Done at 00:13 Avrupa/Berlin on 22.11.2026. `productService.recordCanonicalProduct` writes `pim_core_products`. PIM catalog, PIM30, catalog SEO, search, JSON import, and catalog sync call it first. Storefront preview, import JSON, and admin `productCore.getProduct` return that id. A blank SKU inserts nothing. A repeated SKU does not add a second core row |
| T-3.2 | 3 | P1 | Dry import must fail when the record is invalid | T-3.1 | Done at 00:15 Avrupa/Berlin on 22.11.2026. A valid dry record is accepted with `pimWrite: false`. A record with no EAN is rejected on the GTIN finding and is not catalogued. `PIM_LIVE_PUBLISH` stays BLOCKED_EXTERNAL. `completeClaim` is false |
| T-4.1 | 4 | P1 | Fix `SUP_SELECTION` operator precedence | None | Done at 00:15 Avrupa/Berlin on 22.11.2026. `selectionAccepted` requires `ok === true` and the XML fallback. A false `ok` with a fallback object is not accepted. `SUP_LIVE_API` stays BLOCKED_EXTERNAL |
| T-4.2 | 4 | P3 | Live supplier HTTP | Contract, egress still DENY until approved | A named test double is replaced by a credentialed call only after an explicit flag; default stays `networkBlocked` |
| T-5.1 | 5 | P1 | Price rules on more than one sample SKU | Catalog fixture | Done at 00:16 Avrupa/Berlin on 22.11.2026. The phase-5 test asserts automotive 11%, other 7%, drinks 15%, the €0.50 floor, the €0.10 undercut, and the loss block. `PRICE_LIVE_WRITE` stays BLOCKED_EXTERNAL |
| T-5.2 | 5 | P3 | Live price write | T-3.1 and sales still locked | No write path succeeds while `BUZZARD_SALES_ENABLED` is not fully armed |
| T-6.1 | 6 | P0 | One order writer | T-3.1 | Done at 23:41 Avrupa/Berlin. `orderService.recordCanonicalOrder` is the only commerce insert. OMS, cart checkout, `POST /api/orders`, and the dry orchestrator call it. Commercial inserts stay blocked while sales are off. A repeated idempotency key does not create a second row. Captured payment is refused |
| T-6.2 | 6 | P1 | HTTP rehearsal tested by calling the route | T-00, isolated DB | Done at 22:56 Avrupa/Berlin. `POST /api/orders/dry-rehearsal` on an ephemeral port returned 200, `rehearsal: true`, `live: false` for SKU `DRY-SKU-001`. The phase check still only sees that the route is registered |
| T-6.3 | 6 | P1 | `ORD_CANCEL_RULE` must not pass when there is no order id | T-6.2 | Done in the worktree at 22:23 Avrupa/Berlin. Empty id is `MISSING_ORDER_ID`. An unknown id is `ORDER_NOT_FOUND`. A tracked dry order still cancels |
| T-6.4 | 6 | P3 | Live supplier submit | T-4.2, sales locked | Submit returns disabled unless a human flag is on |
| T-7.1 | 7 | P1 | Keep capture and refund denied and test the denial by HTTP | T-00 | Done at 00:15 Avrupa/Berlin on 22.11.2026. Sandbox authorize has `captured: false`. `POST /api/payments-finance/intents/:id/confirm` returns 403 `PAYMENT_NOT_LIVE`. The refund route returns 403 `REFUND_NOT_LIVE`. No money moved. `PAY_LIVE_CAPTURE` stays BLOCKED_EXTERNAL |
| T-7.2 | 7 | P3 | PSP capture and money refund | Provider account | Still impossible while sales flags are off; no task closes this by a mock |
| T-8.1 | 8 | P1 | Shipment check must not accept both `ok === true` and a human gate as equal | None | Done in the worktree on 21.11.2026 19:50 Avrupa/Berlin. Expected code is `HUMAN_GATE_REQUIRED` |
| T-8.2 | 8 | P3 | Live carrier rates | Carrier account | `LOG_LIVE_RATES` stays false until credentials exist |
| T-9.1 | 9 | P2 | Textile recommendation covered by a fixture image, still not live | None | Done in the worktree. Workwear is returned and `liveTryOn` stays false |
| T-9.2 | 9 | P3 | Live try-on model | Vendor and egress approval | Not started |
| T-10.1 | 10 | P0 | Registry check must fail on an empty connector list | None | Done in the worktree on 21.11.2026 18:53 Avrupa/Berlin. Count is 10 and every channel is not live |
| T-10.2 | 10 | P0 | `validation != null` is not success | T-10.1 | Done in the worktree. Invalid GTIN and missing image fail `validateMarketplaceListing` |
| T-10.3 | 10 | P3 | Live marketplace publish | OAuth apps | Open. `MKT_LIVE_PUBLISH` stays false |
| T-11.1 | 11 | P0 | Remove the check that phase 3’s own percent is 100 | T-3.1 | Done in the worktree. Phase 11 reads `pim_core_products` and stays inactive |
| T-11.2 | 11 | P1 | Publish gate must require `ok === true` | T-11.1 | Done in the worktree. Incomplete publish is `VALIDATION_FAILED` |
| T-12.1 | 12 | P1 | Desk and inbound checks must not pass on any non-null object | None | Done at 22:55 Avrupa/Berlin. A weather question is not `order_status`. An order without an id is `UNVERIFIED_ORDER`. Blank desk and blank inbound are `EMPTY_INPUT` |
| T-12.2 | 12 | P3 | Live mailbox | IMAP/SMTP account | Queue stays local |
| T-13.1 | 13 | P1 | Council check must be the 17 expected ids, not `length > 0` | None | Done at 22:55 Avrupa/Berlin. Removing Sinan or Pusat fails the roster match. The specialist seed is 17 and includes both. The Kurmay roster is the full `MEMBERS` list, which is larger than 17 |
| T-13.2 | 13 | P3 | Live voice | Telephony account | Stays blocked |
| T-14.1 | 14 | P1 | Specialist test must invoke one gated refund and expect denial | T-00 | Done at 22:55 Avrupa/Berlin. `dispatch` of `CUSTOMER_REFUND` for Banu returns `HUMAN_GATE_REQUIRED` and `ok: false`. Count 17 is a separate check |
| T-14.2 | 14 | P3 | Live LLM council | Egress exception, still default DENY | No outbound call in the default test |
| T-15.1 | 15 | P1 | Device check must not require `completeClaim === false` as success | None | Done in the worktree. The pass is missing controls on an empty report |
| T-15.2 | 15 | P2 | Storefront specs on an isolated port, then one real page per locale without a mixed-language interface | Storefront on an isolated port | Done for the stated scope at 22:22 Avrupa/Berlin. 53 live main categories, the textile tree, and the 27 EU country names are localized. `SF_BROWSER` is `PASS`. Phase 15 stays PARTIAL because `SF_LIVE_CDN` is blocked |
| T-15.3 | 15 | P3 | CDN warm | Hosting | Not a software pass |
| T-16.1 | 16 | P0 | Sanctions predicate `ok \|\| blocked === false \|\| status != null` must be replaced | None | Done at 22:55 Avrupa/Berlin. A prohibited party is `LISTED_PARTY`. A missing list is `HUMAN_REVIEW`. An object with only `status: CLEARED` is not a pass |
| T-16.2 | 16 | P1 | Elster dry check must require `filed === false` and `live === false` together | None | Done at 22:55 Avrupa/Berlin. Dry ELSTER is `ELSTER_BLOCKED`, `filed` false, and `live` false together |
| T-16.3 | 16 | P3 | Tax Connect filing | Tax authority | Stays disconnected |
| T-17.1 | 17 | P0 | Egress check must deny a forbidden host, not merely see two objects | None | Done in the worktree. Forbidden AI host is `EXTERNAL_AI_EGRESS_DENIED` |
| T-17.2 | 17 | P1 | Run `jwtSecretHardening`, session, and route-matrix tests on this commit | T-00 | Done in the worktree on 21.11.2026 19:49 Avrupa/Berlin. 308 tests, exit 0 |
| T-17.3 | 17 | P2 | Live API reload | Human decision | Not done; do not restart 3000/3001 from an audit |
| T-18.1 | 18 | P1 | Campaign test must reject a publish attempt | None | Done at 22:55 Avrupa/Berlin. `publishCampaign` returns `PUBLISH_BLOCKED` and `published: false`. An unknown identity is `UNKNOWN_IDENTITY` |
| T-18.2 | 18 | P3 | Paid ads | Ad accounts | Stays blocked |
| T-19.1 | 19 | P1 | Admin snapshot test must read the HTTP admin route as a non-admin and expect denial | T-17.2 | Done at 22:55 Avrupa/Berlin. Anonymous `GET /api/admin/integrations` is 401. A catalog manager is 403. An administrator receives `salesEnabled: false` |
| T-19.2 | 19 | P3 | Production BI | Warehouse | Not a local JSON pass |
| T-20.1 | 20 | P1 | Replace the 2,000-row sort with a stated budget on the real search function and a database fixture | T-00 | Done in the worktree for a synthetic single process. Search p95 1.392 ms. Not production verification |
| T-20.2 | 20 | P3 | External load harness | Environment | Stays blocked until a harness exists |
| T-21.1 | 21 | P0 | Delete the `typeof auto === "boolean"` pass | None | Done in the worktree on 21.11.2026 18:22 Avrupa/Berlin. `E2E_AUTOMATION_EXECUTED` fails unless the queue ran, denied an unauthorized owner, recovered, and persisted |
| T-21.2 | 21 | P1 | Journey test asserts no payment capture and sales locked on the returned steps | T-6.1 | Done in the worktree. Workflow ids, inputs, outputs, sales lock, and no capture are asserted |
| T-21.3 | 21 | P3 | Production rehearsal | All P3 items above | Open. `E2E_PRODUCTION_RUN` stays false |

## Counts

| | |
|--|--:|
| Open at the 14:58 audit | 48 |
| Closed in the uncommitted phase 21 work | T-21.1, T-21.2 |
| Closed in the uncommitted phase 10 work | T-10.1, T-10.2 |
| Still open after phase 10 | 44, including T-10.3 and T-21.3 |
| Closed in the uncommitted 17/11/8/9/15/20 work | T-17.1, T-17.2, T-11.1, T-11.2, T-8.1, T-9.1, T-15.1, T-20.1 |
| Still open after that work | 36, including T-10.3, T-17.3, T-8.2, T-9.2, T-15.2, T-20.2, T-21.3 |
| Closed in the 22:23 Avrupa/Berlin locale and order run | T-15.2, T-6.3 |
| Still open after that run | 34, including T-10.3, T-17.3, T-8.2, T-9.2, T-15.3, T-20.2, T-21.3 |
| P0 still open | none in the task register |
| Closed in the 22:55 Avrupa/Berlin gate run | T-01, T-12.1, T-13.1, T-14.1, T-16.1, T-16.2, T-18.1, T-19.1, T-6.2 |
| Closed in the 23:41 Avrupa/Berlin order-writer run | T-6.1 |
| Still open after that run | 24, including T-3.1, T-7.1, T-10.3, T-15.3, T-17.3, T-20.2, T-21.3 |
| Closed in the 00:16 Avrupa/Berlin product-writer run on 22.11.2026 | T-3.1, T-1.1, T-2.2, T-3.2, T-4.1, T-5.1, T-7.1 |
| Still open after the 00:16 run | 21. Local: T-00, T-1.3, T-2.1. Blocked: T-1.2, T-17.3, and the 16 P3 rows |
| Closed at 00:22 Avrupa/Berlin on 22.11.2026 | T-00 |
| Still open | 20. Local: T-1.3, T-2.1. Blocked: T-1.2, T-17.3, and the 16 P3 rows |
| Closed at 00:55 Avrupa/Berlin on 22.11.2026 | T-1.3 |
| Still open after that run | 19. T-2.1 stays PARTIAL on missing L2 copy. Blocked: T-1.2, T-17.3, and the 16 P3 rows |
| Closed by the 14:58 audit | 0 |

## Do not close these by the current tests

The 19:50 run closed T-8.1, T-9.1, and T-20.1 for the local synthetic scope only. T-8.2, T-9.2, and T-20.2 stay open. Phases 12, 13, 14, 16, 18, and 19 no longer close on a percentage. Their blocked live checks stay open.

## Suggested order

1. T-1.3 is closed. Each of the 51 items has its own behavior assertion.  
2. T-2.1 stays PARTIAL. 321 of 330 L2 nodes have no reviewed non-German label. Do not invent that copy. T-1.2 is VERIFIED_COMPLETE for the `jwtSecret.js` file load recorded above. T-17.3 stays NOT_STARTED and BLOCKED_EXTERNAL.  
3. Leave every P3 item locked, including T-4.2, T-5.2, T-6.4, T-7.2, T-8.2, T-9.2, T-10.3, T-12.2, T-13.2, T-14.2, T-15.3, T-16.3, T-17.3, T-18.2, T-19.2, T-20.2, and T-21.3. Sales stays locked. Egress stays DENY. `productionReady` stays false. `live` stays false.
