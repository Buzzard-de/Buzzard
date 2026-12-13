# Final software gap closure

Date: 13 December 2026, Europe/Berlin. Branch `cursor/internal-software-completion-c293`. Base of PR #529 remains `cursor/b2b-supplier-discovery-c293`. `main` was not changed. Nothing was merged. Nothing was deployed. Render was not restarted and no blueprint sync was run. No live database was opened, copied, or modified. `BUZZARD_SALES_ENABLED` and `NEXT_PUBLIC_SALES_ENABLED` stay `0`.

This report is a technical close-out of the gaps that can be finished in this repository. It is not a sales approval and not a production cutover approval.

## 1. Completed gaps

- UI catalogs now exist for all 30 storefront languages. The original four (`de`, `en`, `tr`, `ar`) stay in TypeScript. The other 26 are JSON catalogs in their own language. Missing keys render as `…`, not as the key name and not as German or English fallback text.
- Contact submissions now require a server-side honeypot and a minimum fill time of 1.5 seconds. A filled honeypot is stored as nothing. A missing, non-numeric, future, or too-fast `_formStarted` returns `400` with `time_trap`.
- Payment webhooks verify `COMMERCE_WEBHOOK_SECRET` before the sales lock. Missing and invalid signatures return `401`. Stripe-style `t=` stamps older than 300 seconds are rejected. A repeated event id is recorded as a duplicate and does not create a second order. A valid signature while sales are off is stored and then rejected with `403 webhook_blocked`. No live charge is created.
- Rate limiting fails closed when the store is unavailable. Redis without `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` uses the file mirror. `live` stays `false`. In-memory counters still reset when the API process restarts; that risk is exposed as `MEMORY_RESETS_ON_RESTART`.
- DHL, DPD, GLS, UPS, and Hermes label purchase stays behind the sales lock. With sales off the result is `SALES_LOCKED`. With sales on, this code still sends no purchase request and buys no label. Tracking and quotes do not buy labels. None of the five is marked LIVE.
- The isolated Playwright checkout now stays on the product-inquiry screen. The isolated storefront origin is added only to the local test API CORS list. A public inquiry product is seeded into the temporary test database.
- The storefront API status banner uses the active language instead of a hardcoded German sentence.

## 2. Files changed

Storefront language:

- `lib/i18n/types.ts`, `translations.ts`, `format.ts`, `routing.ts`, `detect.ts`, `context.tsx`
- `lib/i18n/locales/de.ts`, `en.ts`, `tr.ts`, `ar.ts`
- `lib/i18n/locales/messages/*.json` (26 catalogs)
- `app/[locale]/page.tsx` replaces `app/de`, `app/en`, `app/tr`, `app/ar`
- `app/layout.tsx`, `lib/categories/i18n.ts`, `lib/categories/kfz-labels.ts`, `lib/market/context.tsx`, `lib/localizationFeeds/map.ts`, `lib/seo/structured-data.ts`
- `lib/email/templates.ts`, `lib/email/locale-templates.json`
- `server/lib/notificationEngine.js`, `server/lib/notification-locale-templates.json`
- `server/lib/aiChatService.js`, `server/lib/ai-chat-locale-responses.json`
- `server/lib/storefront/storefrontI18nReadiness.js`
- `components/LanguageSelector.tsx`, `components/StorefrontApiBanner.tsx`

Safety:

- `server/plugins/contactStoragePlugin.js`, `components/ContactForm.tsx`
- `server/lib/commerce/webhookFoundation.js`
- `server/lib/rateLimitStore.js`
- `server/lib/logistics/shippingConnectorRegistry.js`, `server/lib/commercialIntegrations.js`

Tests and local browser harness:

- `server/__tests__/localeCatalogs.test.mjs`, `server/__tests__/gapClosure.test.mjs`, `server/__tests__/internalCompletionLocks.test.mjs`
- `e2e/gap-closure.spec.ts`, `e2e/customer-journey.spec.ts`, `playwright.config.ts`, `scripts/e2e-webserver.mjs`

## 3. Tests and exact results

All of the following were run on 13 December 2026 between about 02:27 and 02:35 Europe/Berlin, after the last code change, except where a row says otherwise.

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript `npx tsc --noEmit` | TESTED | Exit 0, no diagnostics |
| Production build `npm run build` with sales `0` and `BUZZARD_DB_PATH` unset | TESTED | Exit 0. Compiled successfully. Static pages 2067/2067. `post-export: complete`. No tracked preflight JSON rewrite |
| Vitest | TESTED | 61 files, 574 passed, 0 failed. Includes localization, API, commerce workflow, webhook, contact, rate-limit, and carrier tests |
| Node test runner, the 10 files excluded from Vitest (parts 24 and 27–35) | TESTED | 221 passed, 0 failed, 0 skipped |
| Security check `node scripts/security-check.mjs` | TESTED | Exit 0. Contact honeypot and time-trap are OK. Two warnings remain: frontend `npm audit` and server `npm audit`. Not fixed, because `npm audit fix --force` would upgrade Vitest across a major version |
| 30-language catalog test | TESTED | 5 passed inside the Vitest run |
| Playwright, isolated ports 3100/3101, database `/tmp/buzzard-e2e-gap/app.sqlite` | TESTED | `e2e/gap-closure.spec.ts` passed in the isolated Chromium run. The sales-locked checkout test failed once on the payment email field, then passed after the inquiry assertion, CORS origin, and inquiry product seed |
| SQLite backup and restore | TESTED | Temporary database only. Backup integrity `ok`, restore integrity `ok`, restored row `gap-closure`, sha256 `2c08fd5d570af6137a450be43c6019b2bc4dc48c3ae0655f3f0e6a7cd4a4ae73`, `sourceRewritten` false. `/var/data/buzzard.db` returned `LIVE_PATH_BLOCKED` |
| Live Render databases | BLOCKED_EXTERNAL | Not opened, not copied, not modified |

## 4. Failed or incomplete tests

- The first isolated checkout attempt failed: the fresh catalog hid the demo SKU, and the test waited for an email field that the sales lock does not render. The re-run passed on the inquiry screen. No payment button was present.
- `npm audit` still reports frontend findings (including Next, sharp, postcss, vite, vitest/tinypool) and one moderate `fast-xml-parser` finding on the server. These were not force-upgraded.
- Category display names and KFZ labels for the 26 new languages are PARTIAL. The UI falls back to the category name, or to an empty KFZ label. German names were not copied and labeled as translations.
- Product translations stay on `de`, `en`, `tr`, `ar`. No product copy was invented for the other 26.
- AI chat intent keywords are still mostly German, English, Turkish, and Arabic. Reply text for the other 26 is used when the locale is already known.
- The 1,908 pending translation records were not found in this repository. Their status was not changed and nothing was marked ACCEPTED.
- Legal pages (`/agb/`, `/widerruf/`, `/versand/`) stay in German on purpose. The catalogs say the binding statutory text is German.

## 5. Thirty language catalogs

Locales: `de`, `en`, `tr`, `ar`, `bg`, `bs`, `cs`, `da`, `el`, `es`, `et`, `fi`, `fr`, `hr`, `hu`, `it`, `lt`, `lv`, `mk`, `nl`, `no`, `pl`, `pt`, `ro`, `sk`, `sl`, `sq`, `sr`, `sv`, `uk`.

- Every locale has the same string leaves as English, including the three new banner strings. The automatic test checks missing keys, extra keys, empty values, raw key names, and `{placeholder}` parity.
- A catalog fails the test if more than 39 long English sentences are copied. The 26 files are not byte-identical to each other or to English.
- Arabic is the only RTL locale. Norwegian UI code is `no`; `nb` and `nn` map to it. Serbian uses Latin `sr-Latn-RS`.
- Human review status is not ACCEPTED. These catalogs are machine-authored and still need a human reviewer before they are treated as approved copy.
- Email templates and notification templates exist for all 30. A known locale without a template does not fall back to German and does not show the event key.

## 6. Webhook security

TESTED in `server/__tests__/gapClosure.test.mjs` against a temporary SQLite file, not `/var/data/buzzard.db`.

- Secret comes from `COMMERCE_WEBHOOK_SECRET`. No secret literal was added.
- Signature is checked first. Invalid or missing signature: `401 invalid_signature`, no order, no payment, `live: false`, mode MOCK.
- Replay window for `t=` stamps is 300 seconds. Duplicate event ids return `200` with `duplicate: true`.
- A verified event while sales or payments are disabled is stored and answered with `403 webhook_blocked`.
- There is no real Stripe or PayPal account in this run. Provider certification remains BLOCKED_EXTERNAL.

## 7. Redis rate limit

Not LIVE. No Upstash URL or token is configured here, and none was invented.

- Missing Redis configuration falls back to the file bucket store. `getStoreInfo().live` is `false`.
- `takeSlot(null)` returns `limited: true` with `store_unavailable`. A Redis outage does not open unlimited access.
- Memory mode reports `MEMORY_RESETS_ON_RESTART`. The file mirror is the store that survives an API restart.
- Limiters cover API, customer login, customer reset, admin login, auth login/register, commerce cart/checkout/order/readiness, orders, AI chat, and contact.
- `BUZZARD_RATE_LIMIT_DISABLED=1` or `BUZZARD_TEST_MODE=1` disables limiting for tests. The isolated browser run sets test mode so the suite is not blocked by its own limiters.

## 8. Carrier integrations

| Carrier | Account | Label purchase | Tracking | Marked LIVE |
| --- | --- | --- | --- | --- |
| DHL | No key in this run | `SALES_LOCKED`, `requestSent: false` | Mock, `trackingNumber: null` | No |
| DPD | No key | `SALES_LOCKED`, `requestSent: false` | Mock | No |
| GLS | No key | `SALES_LOCKED`, `requestSent: false` | Mock | No |
| UPS | Would read `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET` | `SALES_LOCKED`, `requestSent: false` | Mock | No |
| Hermes | Would read `HERMES_API_KEY` | `SALES_LOCKED`, `requestSent: false` | Mock | No |

If a key exists later, purchase status becomes `CONFIGURED_NOT_LIVE` and still does not send a purchase request. Real accounts and label contracts are BLOCKED_EXTERNAL.

## 9. Playwright screens and flows

Isolated only. Storefront `http://localhost:3100`, API `http://localhost:3101`, database `/tmp/buzzard-e2e-gap/app.sqlite`. Sales flags `0`. No production database, payment, supplier, or carrier host was called.

Passed in `e2e/gap-closure.spec.ts`:

- Home, `/kategorie/automotive/`, search `bremse`, `/products/`, `/warenkorb/`, `/konto/`, `/hilfe/` contact form with `_honey` and `_formStarted`, `/checkout/` without `Internal Server Error`.
- Widths 360, 390, 430, 768, 1024, 1280, 1440, and 1920 on the home page, with no horizontal overflow.
- Language control lists 30 options. After hydration, Turkish sets `lang=tr` and French shows the French home heading. `/ar/` is `dir=rtl`.
- The collected `pageerror` list was empty.

Checkout: the re-run of “product → cart → checkout → READINESS_TEST success” passed. The page shows the product inquiry heading, the inquiry product is available to the isolated catalog, and there is no pay-now button. Checkout stayed in inquiry mode.

The earlier full Chromium desktop slice was 14 passed and 1 failed. The one failure was the checkout email field described above. It was not left red.

## 10. Pull requests and commits

| PR | Base | Head at inspection | State | CI on that head |
| --- | --- | --- | --- | --- |
| #525 | `main` | `282e3315` on `cursor/phase2-ui-release-c293` | Open, mergeable | `quality` SUCCESS |
| #526 | `main` | `3ed5c4f7` on `cursor/phase3-functional-flows-c293` | Open, mergeable | `quality` SUCCESS |
| #527 | `main` | `e2872323` on `cursor/phase4-security-compliance-c293` | Open, mergeable | `quality` SUCCESS |
| #528 | `main` | `9825c225` on `cursor/phase5-deploy-isolation-c293` | Open, mergeable | `quality` SUCCESS |
| #529 | `cursor/b2b-supplier-discovery-c293` | `0137b9b7` on `cursor/internal-software-completion-c293` | Open. Mergeable at `5600fa5b`; GitHub recomputes after the push | No check rollup on `5600fa5b`. CI for `0137b9b7` starts with the push |
| #530 | `main` | `7f890633` on `cursor/phase2-phase3-integrated-c293` | Open, mergeable | `quality` SUCCESS |

#530 contains the work from #525 and #526. It does not contain #527 or #528. None of #525–#530 was merged, retargeted, or force-pushed. The gap-closure commit on this branch is `0137b9b7` (`Close the remaining local software gaps without opening sales.`), parent `5600fa5b`. It updates #529 only. CI for `0137b9b7` starts after the feature-branch push and is not a merge.

`main` production source of truth remains the previously recorded GitHub ref, not this branch.

## 11. Work that still needs an external account or a person

- Human review of the 26 new UI catalogs, email templates, notification templates, and AI replies. Do not mark them ACCEPTED from this report.
- The 1,908-record queue, if it lives outside this git tree.
- Stripe and PayPal live webhook secrets and provider certification.
- Upstash or another Redis deployment, if restart-safe shared limits are required. Until then the file mirror is the enforced store and it is not a live Redis integration.
- DHL, DPD, GLS, UPS, and Hermes contracts and credentials.
- TecDoc and supplier accounts.
- Legal review: VAT, GDPR deletion, authority requests, EU processing, sanctions, customs, and the German statutory pages.
- Copy and restore-test of the live Intelligence, Orchestrator, and Guardian databases. That stays with the operator who has Render access.
- Dependency upgrades called out by `npm audit`, including any Next.js major upgrade, as a separate change with its own regression.

## 12. What still blocks production

- Technical production remains NO-GO. Commercial sales remain NO-GO.
- Sales, payments, supplier orders, and label purchase stay closed.
- #525–#530 are open. Merging any of them into `main` would be a separate decision. A `main` commit can deploy the API. #528 must not be applied on Render until the live database copies exist and have been restore-tested.
- Redis, carriers, and payment providers are not live integrations.
- The 26 catalogs are not human-approved.
- Live database backup evidence is still missing.
- `npm audit` findings are unresolved.

No further phase was started.
