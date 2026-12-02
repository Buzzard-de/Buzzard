# Buzzard comprehensive software status

Measured on 2 December 2026 (Europe/Berlin). This is a read-only count. No application file, configuration, database, sales flag, supplier account, or deployment was changed.

The product tree that was counted is `origin/main` at `ca1a34b6d6aea3ec9cfbc961386d699e54a20fd6`. The checkout in this workspace is `cursor/b2b-supplier-discovery-c293` at `a8a5dae17c5c2c4316af220c143fcf0aa953e12e`. Those two histories diverged at `442340fbd39f3547c7c59f17cc2b1af1d15a8214`. `origin/main` is 216 commits ahead of that point. This branch is 5 commits ahead of it. Counting only the checkout would omit 357 source files that exist on `origin/main`.

## Executive summary

Unique executable source code on `origin/main` is **169,049** lines, in **2,100** files, after identical copies are counted once. Test code is **14,790** executable lines in **193** files. Together that is **183,839** lines of program code.

That is below the earlier estimate of 280,000–620,000 lines, and below the midpoint of about 450,000. The repository does contain a much larger body of text: **465,438** non-blank lines of data, mostly JSON catalogs and taxonomy files. Those lines are not executable source code. They are the figure closest to the old midpoint.

No measured area is `EXTERNALLY_VERIFIED` or `PRODUCTION_READY` for selling. The example environment on `origin/main` keeps sales off, live supplier import off, and payment secrets empty. A mock supplier adapter is in the tree.

## What was counted

The count uses `git ls-tree -r origin/main` and `git cat-file --batch`. That excludes `node_modules`, `.next`, coverage output, and editor caches, because those directories are not in Git.

Also excluded from the unique totals:

- 12 symlinks under `intelligence/buzzard_ki_gesamt/aktiv/` and `snapshots/latest`
- 199 extra paths whose Git blob is identical to another path
- `package-lock.json` and `next-env.d.ts`, reported as generated lock or declaration files
- JSON, CSV, images, zip archives, and taxonomy HTML, reported as data

A line is blank when it has no non-whitespace characters. A comment line is a Python `#` line or triple-quoted line, a JavaScript or CSS `//` or `/* */` line, an HTML comment, a SQL `--` line, or a shell `#` line. Executable lines are the remaining non-blank lines. JSON and Markdown are not treated as executable source.

## Actual size

| Class | Files | Physical lines | Executable or content lines | Comment lines | Blank lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unique source code | 2,100 | 194,167 | 169,049 | 7,042 | 18,076 |
| Test code | 193 | 17,177 | 14,790 | 111 | 2,276 |
| Documentation | 406 | 35,555 | 28,184 | 11 | 7,360 |
| Data text | 443 | 465,583 | 465,438 | 2 | 143 |
| Configuration | 25 | 1,079 | 1,022 | 0 | 57 |
| Deployment workflows | 15 | 751 | 694 | 0 | 57 |
| Generated lock and `next-env.d.ts` | 3 | 7,889 | 7,888 | 0 | 1 |
| Binary assets, not line-counted | 752 | — | — | — | — |

Tracked paths on `origin/main`: 4,150. After removing 12 symlinks and 199 duplicate paths, 3,939 unique paths were classified.

Identical extra copies that were not added again: 437 source-like files, 7,918 physical lines, plus 153 non-source copies (JSON, HTML, Markdown, zip, and one image). The large identical pairs are taxonomy JSON and HTML published both under `data/taxonomy/` and `public/taxonomy/`, and repeated Python packages inside `intelligence/buzzard_ai_complete/`.

### Language, source and tests combined

| Language | Files | Physical lines | Executable lines | Comment lines | Blank lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| JavaScript | 568 | 76,923 | 68,326 | 1,102 | 7,495 |
| TypeScript | 586 | 64,504 | 60,328 | 213 | 3,963 |
| Python | 1,086 | 60,230 | 46,763 | 5,704 | 7,763 |
| CSS | 11 | 8,996 | 7,794 | 119 | 1,083 |
| HTML counted with source | 6 | 507 | 483 | 0 | 24 |
| Shell | 7 | 163 | 137 | 3 | 23 |
| SQL | 1 | 21 | 8 | 12 | 1 |

JavaScript and TypeScript together are 128,654 executable lines. Python is 46,763. CSS is 7,794.

### This branch, not on main

This branch adds 31 paths and modifies 8 paths relative to the merge base with `origin/main`. Eleven of the added paths are source or test:

| Added path | Physical lines | Non-blank lines |
| --- | ---: | ---: |
| `docs/catalog-expansion/build-mega-catalog.mjs` | 417 | 396 |
| `docs/catalog-expansion/product-branches.mjs` | 297 | 296 |
| `docs/catalog-expansion/proposed-mains.mjs` | 194 | 193 |
| `scripts/pim-dry-run.mjs` | 173 | 155 |
| `scripts/pim-health.mjs` | 79 | 71 |
| `server/__tests__/pimCatalogFoundation.test.mjs` | 218 | 201 |
| `server/core/pimWorkflowConstants.js` | 95 | 83 |
| `server/lib/pim/categoryResolver.js` | 100 | 89 |
| `server/lib/pim/googleMerchantPrep.js` | 82 | 73 |
| `server/lib/pim/pimHealthReport.js` | 201 | 186 |
| `server/lib/pim/productValidationReport.js` | 108 | 95 |

Those 11 files are 1,964 physical lines and 1,838 non-blank lines. They are not included in the `origin/main` totals above.

`docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.json` is 7,465,665 bytes and one physical line. It is generated catalog data, not executable code. `SUPPLIER_REGISTRY.json` is 3,576 lines of research data.

Files that exist only on `origin/main`: 904 paths, of which 357 are source files with 65,334 physical lines and 61,116 non-blank lines. The current checkout does not contain that code.

## Breakdown by software area

Executable lines below are unique source or test lines on `origin/main`. A file is counted in one area only.

| Area | Files | Executable lines | What the code is |
| --- | ---: | ---: | --- |
| AI, agents, and orchestrator | 991 | 40,201 | `intelligence/`, `lib/ai`, `lib/aiCenter`, server AI and orchestrator modules, `components/ai` |
| Frontend and UI | 308 | 29,563 | `app/` pages except `app/api`, `components/`, `styles/`, storefront, navigation, SEO, and marketing UI |
| Product and category | 161 | 22,055 | PIM, catalog, taxonomy, products, search, vehicles, and machinery modules |
| Multilingual infrastructure | 96 | 18,971 | `lib/i18n`, localization feeds, international modules, market locale code |
| Tooling scripts | 90 | 12,765 | `scripts/` that are not named as smoke, test, audit, or readiness |
| Testing | 193 | 14,790 | `server/__tests__`, `e2e/`, `tests/`, and smoke, audit, and readiness scripts |
| Backend and API remainder | 90 | 8,130 | `server/server.js`, plugins and server modules that did not match a domain below, `app/api` |
| Order management | 42 | 4,948 | Orders, cart, and checkout modules |
| Inventory and supplier | 43 | 4,658 | Supplier hubs, WMS, feed adapters, import pipeline |
| Database | 6 | 4,187 | SQLite setup and `db*.js` persistence modules |
| Customer management | 44 | 4,128 | Accounts, CRM, support, reviews, and returns |
| Analytics and monitoring | 49 | 3,788 | Analytics modules, audit modules, health and notification code |
| Admin back office | 27 | 2,564 | Admin library, master admin, operations modules |
| Authentication and authorization | 22 | 2,339 | Auth, RBAC, sessions, TOTP, route permissions |
| Automation and jobs | 15 | 2,147 | Job queue, scheduler, worker, backup automation |
| Logistics and shipment | 24 | 2,035 | Logistics, fulfillment, shipping, carriers |
| Security controls | 17 | 1,658 | Security modules, CSRF, IDOR guard, rate limit, sales mode |
| E-commerce core left after the domains above | 18 | 1,419 | Shared commerce and legacy commerce modules |
| Marketplace | 14 | 1,252 | Marketplace hub and marketplace V35 |
| Payment infrastructure | 16 | 1,074 | Payment modules and payment verification |
| Pricing and VAT | 7 | 622 | Pricing, coupons, price and stock queue |
| Other | 22 | 561 | Paths that did not match a domain |

Deployment workflows are 15 files and 694 content lines. Configuration files are 25 files and 1,022 content lines. Those two rows are not included in the executable source total.

## Implementation maturity

The six labels are not interchangeable. `CODE_EXISTS` means the lines above are in Git. `FUNCTION_IMPLEMENTED` means the code performs a local function, including a gate that refuses the operation. `UNIT_TESTED` means a test file in the tree targets that area. `INTEGRATION_TESTED` means an end-to-end spec or a multi-module readiness test exists. `EXTERNALLY_VERIFIED` means a live external system was shown to succeed. `PRODUCTION_READY` means the function can be sold or connected in production. This investigation did not run the test suite and did not call external systems.

| Area | Code | Function | Unit test | Integration test | External | Production |
| --- | --- | --- | --- | --- | --- | --- |
| Frontend and UI | CODE_EXISTS | FUNCTION_IMPLEMENTED for catalog browsing | PARTIAL | PARTIAL: 9 Playwright specs on main, including storefront, commerce, admin, and customer journey | Not verified | Not ready for sales. Catalog mode is the implemented gate |
| Backend and API | CODE_EXISTS | FUNCTION_IMPLEMENTED: 85 server plugins | PARTIAL: `server/__tests__` covers parts 5–35 and selected guards | PARTIAL: commerce and security specs | Not verified | Not ready |
| AI and orchestrator | CODE_EXISTS | PARTIAL: Node orchestrator plus a large Python `intelligence/` tree | PARTIAL: `aiOrchestrator.test.mjs` | Not shown | Not verified. Example flags enable chat locally; that is not an external proof | Not ready |
| Product and category | CODE_EXISTS | FUNCTION_IMPLEMENTED for the live category tree and PIM modules | PARTIAL: category and PIM tests, including one test added on this branch | PARTIAL | Not verified | Not ready as a sold catalog |
| Order management | CODE_EXISTS | PARTIAL: order code exists and sales mode returns 403 unless `BUZZARD_SALES_ENABLED=1` | PARTIAL | PARTIAL | Not verified | Not ready. Sales default is off |
| Inventory and supplier | CODE_EXISTS | PARTIAL: real connector, registry, and `mockSupplierAdapter.js` | PARTIAL: `supplierSync` and part 15 connector tests | Not a live import | Not verified | Not ready. `REAL_SUPPLIER_LIVE_IMPORT=0` and `REAL_SUPPLIER_DRY_RUN=1` |
| Marketplace | CODE_EXISTS | PARTIAL: hub clients and server modules | Not separately identified | Not verified | Not verified | Not ready |
| Pricing and VAT | CODE_EXISTS | PARTIAL: pricing and coupon modules | PARTIAL: `commerceCoupon.test.mjs` | Not verified | Not verified | Not ready |
| Payment | CODE_EXISTS | PARTIAL: adapters exist; example Stripe and PayPal secrets are empty | Not shown as a live charge test | Not verified | Not verified | Not ready |
| Logistics | CODE_EXISTS | PARTIAL: shipping and carrier modules | PARTIAL through readiness tests | Not a carrier booking | Not verified | Not ready |
| Customer management | CODE_EXISTS | FUNCTION_IMPLEMENTED for account, CRM, reviews, and returns modules | PARTIAL | PARTIAL: customer-journey spec | Not verified | Not ready for live orders |
| Security | CODE_EXISTS | FUNCTION_IMPLEMENTED: CSRF, IDOR guard, rate limit, sales lock | UNIT_TESTED for CSRF, IDOR, rate limit, and security log | PARTIAL: `commerce-security.spec.ts` | Not verified | The lock is implemented. The platform is not cleared for production selling |
| Authentication and authorization | CODE_EXISTS | FUNCTION_IMPLEMENTED: auth, RBAC, TOTP, route permissions | UNIT_TESTED: `rbac`, `routePermissions`, `globalAuthMiddleware` | PARTIAL | Not verified | Not a production identity proof |
| Automation and jobs | CODE_EXISTS | FUNCTION_IMPLEMENTED for queue, lock, and scheduler | UNIT_TESTED: `jobLock`, `jobScheduler` | Not verified | Not verified | Not ready |
| Database | CODE_EXISTS | FUNCTION_IMPLEMENTED: `server/lib/db.js` opens SQLite with `better-sqlite3` | Not re-run here | Not verified | Not verified | The database file is not in Git. Runtime data is local |
| Multilingual | CODE_EXISTS | FUNCTION_IMPLEMENTED: locale modules and `de`, `en`, `tr`, `ar` app trees | Not fully mapped file by file | Not verified | Not verified | Not a claim that every string is translated |
| Analytics and monitoring | CODE_EXISTS | PARTIAL: in-process analytics and health modules | PARTIAL through readiness tests | Not an external monitor | Not verified | Not ready. Alerting is not evidenced |
| Admin | CODE_EXISTS | FUNCTION_IMPLEMENTED: admin UI and plugins | PARTIAL: admin Playwright specs | PARTIAL | Not verified | Not ready |
| Testing infrastructure | CODE_EXISTS | FUNCTION_IMPLEMENTED: Vitest, Playwright, and many `test:part*` scripts | The tests exist | CI does not run them | Not verified | Not a green CI result |
| Deployment and DevOps | CODE_EXISTS | PARTIAL: `ci.yml`, Render deploy workflows, `render.yaml` | `ci.yml` runs lint, typecheck, build, Render preflight, and `security:check` | Those steps were not run in this investigation | Not verified | Not a production launch |

### Missing or incomplete

- Live supplier connection, live price and stock feed, and dropshipping are not implemented as enabled functions. The supplier research on this branch records 39 candidates, all `PARTIALLY_VERIFIED`, and no feed.
- Payment charging is not enabled. Stripe and PayPal secrets in `.env.example` are empty.
- Order placement is blocked by `server/lib/salesMode.js` unless `BUZZARD_SALES_ENABLED` is exactly `1`. The example value is `0`.
- `server/lib/supplier/mockAdapter.js` is an explicit mock for pipeline tests.
- The default CI quality job does not run `npm run test:unit` or `npm run test:e2e`.
- `git grep` found no `TODO` or `FIXME` in `server/`, `lib/`, `app/`, or `components/` on `origin/main`. Absence of those markers is not evidence that a function is complete.

## Architecture findings

Parallel versioned clients sit beside earlier modules. Each of these is a small client pair, about 69 to 78 non-blank lines, while an older directory for the same subject also exists:

| Newer path | Non-blank lines | Earlier path | Non-blank lines |
| --- | ---: | --- | ---: |
| `lib/orderManagementV32` | 69 | `lib/orderManagement` | 111 |
| `lib/paymentsV36` | 69 | `lib/payments` plus `lib/paymentsFinance` | 108 and 128 |
| `lib/logisticsV34` | 69 | `lib/logistics` | 184 |
| `lib/fulfillmentV33` | 69 | `lib/logisticsFulfillment` | 169 |
| `lib/marketplaceV35` | 69 | `lib/marketplaceHub` | 149 |
| `lib/analyticsV39` | 69 | `lib/analytics` | 538 |
| `lib/securityV38` | 69 | `lib/security.ts` | 156 |

`lib/orderManagementV32/client.ts` calls `/api/admin/order-management-v32/overview`. `lib/orderManagement/client.ts` is a separate client for the earlier order API. Both exist. This investigation did not delete or merge them.

`intelligence/buzzard_ai_complete/` repeats the same Python files under several package directories. Those exact copies were counted once. `intelligence/buzzard_ki_gesamt/aktiv/*` is mostly symlinks back to those trees, and the symlinks were not counted as extra files.

`lib/productCatalogPim` (109 non-blank lines) and `lib/pimCatalog` (210 non-blank lines) are two catalog libraries. `lib/supplierHub` and `lib/supplierIntegrationHub` are two supplier libraries.

The storefront dependency list on `origin/main` is Next.js 15, React 19, and React DOM. The API dependency list is `better-sqlite3`, `fast-xml-parser`, and `jsonwebtoken`. Stripe, PayPal, supplier HTTP APIs, and mail are configuration hooks, not installed packages. `BUZZARD_MASTER_IMPLEMENTATION.md` still describes JSON file stores as the current database. `server/lib/db.js` on `origin/main` opens SQLite. The SQLite source is the stronger evidence for the current main tree. The master implementation document is older on this point.

`server/data` is not in Git. The database file is created at runtime and was not opened.

## Previous estimate

| Estimate area | Earlier range | Measured executable lines | Result |
| --- | --- | ---: | --- |
| Backend and API | 80,000–150,000 | 8,130 in the remainder bucket, or 27,808 if tooling, admin, analytics, and unmatched server code are added | BELOW ESTIMATE |
| Frontend and UI | 50,000–100,000 | 29,563 | BELOW ESTIMATE |
| AI and orchestrator | 40,000–100,000 | 40,201 | WITHIN ESTIMATE, at the bottom of the range |
| E-commerce engines and integrations | 50,000–120,000 | 42,191 across product, order, inventory, marketplace, pricing, payment, logistics, customer, and commerce-core areas | BELOW ESTIMATE |
| Security and infrastructure | 20,000–50,000 | 12,047 across security, authentication, database, automation, deployment text, and configuration text | BELOW ESTIMATE |
| Test code | 40,000–100,000 | 14,790 | BELOW ESTIMATE |
| Total | 280,000–620,000, midpoint about 450,000 | 183,839 executable source plus test lines | BELOW ESTIMATE |

Multilingual code, 18,971 executable lines, was not a separate line in the old estimate. It is included in the 169,049 source total.

The old midpoint is close to the data-text count, 465,438 non-blank lines. Adding that data to program code would pass the old high end. That sum would not be a source-code measurement. The mega-catalog JSON on this branch is one line and 7.4 MB, so a byte count would also mislead if it were turned into fictional lines.

## Existing reports

`docs/audit/FINAL_PROJECT_AUDIT_STATUS.md` says main was `9df51c0520d86d336dd017292bd98f8f4b02230301`, that parts 28–35 tests were 193/193, and that the UI, auth, multilingual system, SEO, security, and admin were COMPLETE. That recorded SHA is 42 hex characters and is not a Git object, so it cannot be checked out or compared. This investigation did not re-run those tests. Current `origin/main` is `ca1a34b6`. The audit's safety table matches the current `.env.example` on the sales, supplier, and payment flags. Its COMPLETE labels are not reused here as `PRODUCTION_READY`.

`BUZZARD_MASTER_IMPLEMENTATION.md` describes a Next.js storefront and a Node API. That architecture still matches the tree. Its statement that the current database is JSON files does not match `server/lib/db.js` on `origin/main`, which uses SQLite. Both documents can stay. The SQLite file is the newer structural evidence.

Catalog and supplier reports on this branch are proposals and research. They do not change the live category file or connect a supplier. The supplier registry has 39 candidates, 0 fully verified, and 7 companies classified as both manufacturer and direct B2B supplier. None of that is an integration.

## Evidence and commands

```bash
git rev-parse origin/main
git rev-parse HEAD
git merge-base HEAD origin/main
git rev-list --left-right --count origin/main...HEAD
git ls-tree -r origin/main
git cat-file --batch
git diff --name-only HEAD...origin/main
git show origin/main:.env.example
git show origin/main:.github/workflows/ci.yml
git grep -I -n "TODO\|FIXME" origin/main -- server lib app components
```

The line counter walks those Git blobs, drops symlink entries and duplicate blob paths, and classifies each remaining path once. Comment rules are the ones stated above.

## Recommended next priorities

1. Keep sales, live supplier import, and payment secrets off until a person approves a launch. The code already has those gates.
2. Run the existing Vitest and Playwright suites in CI. The current quality job stops at lint, typecheck, build, preflight, and the security check.
3. Treat the versioned `V32`–`V39` clients and the copied Python trees in `intelligence/buzzard_ai_complete/` as overlap to resolve before adding another parallel module.
4. Continue supplier work as research. The registry does not contain a confirmed reseller feed, and no account should be connected from it.
5. Correct the old size estimate in future planning: use 169,049 unique executable source lines and 14,790 test lines, and keep JSON catalogs in the data total.
