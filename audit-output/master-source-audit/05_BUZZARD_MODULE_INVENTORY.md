# 05 Buzzard Module Inventory

Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Pusat worktree: `76c3d80373b93af45cd3fdf77642afae0372c5d6` plus uncommitted Pusat files
Workspace: `76c3d80373b93af45cd3fdf77642afae0372c5d6` with 185 dirty paths

Active tree for this table is the Pusat worktree. Workspace presence is stated separately. File presence is not runtime proof. No module below is marked COMPLETE, because this audit did not verify connected runtime behavior for the commerce engines.

API route enumeration for every plugin was not completed. That gap is recorded in `11_UNRESOLVED_ITEMS.md`.

| # | System | Pusat worktree files | Workspace | Reference-only gaps | Classification |
|---|---|---|---|---|---|
| 1 | Product Engine | `server/lib/productStore.js`, `productValidator.js`, `server/lib/pim/productCore.js` | Present in workspace tree family | `productService.js`, `productSot.js` missing from Pusat and workspace | PARTIAL |
| 2 | Product Creation AI | `server/lib/productAi.js`, `server/lib/pim/productAiFoundation.js` | Present | None named | CODE_ONLY |
| 3 | PIM | `server/lib/pimCatalog.js`, `productCatalogPim.js`, `server/lib/pim/*` | Present | Reference has additional PIM files | CODE_ONLY |
| 4 | Catalog Engine | `server/lib/storefront/catalogReadService.js`, `catalogProductSync.js` | Present | None named | CODE_ONLY |
| 5 | Category Engine | `server/lib/pim/categoryEngine.js`, `buzzardNative/core/specialists/categoryEngine.js`, `categoryVisibility.js` | Workspace lacks buzzardNative | None named for the PIM engine | CODE_ONLY |
| 6 | Search Engine | `server/lib/advancedSearch.js`, `storefront/storefrontSearchService.js`, `pim/productSearch.js` | Present | None named | CODE_ONLY |
| 7 | Pricing Engine | `server/lib/pricing.js`, `operations/priceEngine.js`, `buzzardNative/core/specialists/pricingEngine.js` | Workspace lacks native specialist | None named | CODE_ONLY |
| 8 | Competitor Price Engine | Intelligence Python competitor modules present. `server/lib/commerce/competitorPriceNotes.js` absent on Pusat worktree | Workspace has `competitorPriceNotes.js` | Not on reference either | PARTIAL |
| 9 | Stock Engine | `operations/stockEngine.js`, `buzzardNative/core/specialists/stockEngine.js` | Workspace lacks native specialist | None named | PARTIAL |
| 10 | Supplier Integration Engine | `server/lib/supplier/*`, `supplierIntegrationHub.js` | Present | Reference has extra supplier orchestrator files | PARTIAL |
| 11 | Supplier AI | No dedicated Supplier AI file | Same | Same | NOT_IMPLEMENTED |
| 12 | Order Engine | `orderManagement.js`, `commerce/orderService.js`, `dbOrders.js` | Present | `connectedWorkflow.js` missing | PARTIAL |
| 13 | OMS | No file named OMS. Order management files are the closest implementation | Same | Same | PARTIAL |
| 14 | Inventory Engine | `wmsInventory.js`, stock sync files | Present | None named | CODE_ONLY |
| 15 | WMS | `server/lib/wmsInventory.js`, `app/admin/wms-inventory/page.tsx` | Present | None named | CODE_ONLY |
| 16 | Customer Engine | `server/lib/customer/*`, `customerStore.js` | Present | None named | CODE_ONLY |
| 17 | CRM | `crmCustomerService.js`, `crmLoyalty.js` | Present | None named | CODE_ONLY |
| 18 | Returns Engine | `server/lib/returnsRma.js` | Present | None named | CODE_ONLY |
| 19 | Refund Engine | Python `customer_billing/refunds.py`. `pspCaptureRefundGate.js` absent | Same absence of PSP gate | `server/lib/finance/pspCaptureRefundGate.js` on reference | MISSING |
| 20 | Shipping Engine | `server/lib/shippingEngine.js`, `dbShipping.js` | Present | None named | CODE_ONLY |
| 21 | Tracking Engine | No tracking module on Pusat worktree | Absent | `server/lib/logistics/v5/trackingNormalize.js` on reference | MISSING |
| 22 | Payment Engine | `paymentsFinance.js`, `commerce/paymentService.js`, `dbPayments.js` | Present | Sales remain locked | BLOCKED |
| 23 | VAT Engine | `commerce/taxProvider.js`, `finance/taxReserves.js`, `data/standard-vat.json` | taxProvider present; taxReserves is Pusat untracked | `server/lib/buzzardNative/core/tax/vatEngine.js` on reference | MISSING |
| 24 | OSS | No dedicated OSS engine file found | Same | Same | NOT_IMPLEMENTED |
| 25 | Customs AI | `server/lib/customsAi.js` | Present | Reference has extra customs bridge files | CODE_ONLY |
| 26 | Sanctions Engine | `server/lib/compliance/sanctionsAdapter.js` | Present | Present | CODE_ONLY |
| 27 | GDPR / Privacy Engine | `customer/customerPrivacyReadiness.js`, intelligence GDPR modules | Workspace also has `customerPrivacyControl.js` | Pusat worktree lacks `customerPrivacyControl.js` | PARTIAL |
| 28 | Audit Engine | `audit.js`, `coreAudit.js`, `securityLog.js` | Present | None named | CODE_ONLY |
| 29 | Security Engine | `security.js`, `security/esatBey.js`, `rbac.js` | Workspace lacks `esatBey.js` | None named for Esat on reference family | PARTIAL |
| 30 | SEO Engine | `seoStore.js`, `catalogSeo.js`, native `seoEngine.js` | Workspace lacks native specialist | None named | CODE_ONLY |
| 31 | Marketing Engine | `marketingCenter.js`, `marketingLoyalty.js` | Present | None named | CODE_ONLY |
| 32 | Analytics Engine | `analyticsEngine.js`, `analyticsDashboard.js` | Present | None named | CODE_ONLY |
| 33 | Reporting Engine | Release audit modules and analytics dashboards. No single reporting engine file | Present as admin/reporting pages | None named | PARTIAL |
| 34 | Support Engine | `customerSupport.js` | Present | None named | CODE_ONLY |
| 35 | FAQ Engine | No FAQ source file on Pusat worktree or reference | Workspace has `faqContactPolish.test.mjs` only | No FAQ engine file | NOT_IMPLEMENTED |
| 36 | Contact Engine | `server/plugins/contactStoragePlugin.js` | Workspace also has `server/lib/siteContact.js` | Pusat worktree lacks `siteContact.js` | PARTIAL |
| 37 | Notification Engine | `notificationEngine.js`, `notificationHub.js` | Present | None named | CODE_ONLY |
| 38 | Marketplace Integration Engine | `marketplaceHub.js`, `marketplaceV35.js` | Present | None named | CODE_ONLY |
| 39 | Country / Market Engine | `internationalV37.js`, locale catalogs | Present | None named | CODE_ONLY |
| 40 | Language / Translation Engine | `i18nCatalog.js`, `localizationFeeds.js` | Present | None named | CODE_ONLY |
| 41 | Frontend / Storefront | Next app and `server/lib/storefront/*` | Present | None named | CODE_ONLY |
| 42 | Admin Panel | `app/admin/*` | Present | None named | CODE_ONLY |
| 43 | Human Approval Center | `server/lib/pusat/humanApproval.js` | Absent | Present on reference family | PARTIAL |
| 44 | Exception Management | `esatBey.watchException` exists. `exceptionBus.js` absent | Absent | `server/lib/exceptionBus.js` on reference | MISSING |
| 45 | Task Orchestrator | `server/lib/pusat/orchestrator.js` and separate `aiOrchestrator.js` | Pusat orchestrator absent | `runtime.js` missing | PARTIAL |
| 46 | Central Memory | `server/lib/pusat/memory.js` | Absent | Present in Pusat worktree | PARTIAL |
| 47 | AI Communication System | Council meetings in orchestrator; voice modules incomplete | Absent native council | Voice files missing | PARTIAL |
| 48 | Monitoring / Health | `productionHealth.js`, `/api/health`, `/api/admin/pusat/health` | Health plugins present; Pusat health plugin absent | `automationHealth.js` missing | PARTIAL |
| 49 | Backup / Recovery | `backupAutomation.js`, queue `recoverOnStartup` | Backup files present; Pusat recovery absent | None named for backup | PARTIAL |
| 50 | Automation Engine | `automationEngine.js`, `jobScheduler.js`, `jobWorker.js` | Present | None named | CODE_ONLY |

## Module count

- Systems requested: 50
- COMPLETE: 0
- PARTIAL: 16
- CODE_ONLY: 26
- BLOCKED: 1
- MISSING: 4
- NOT_IMPLEMENTED: 3
- OTHER_BRANCH: 0 in this 50-row table
- UNKNOWN: 0 in this 50-row table

16+26+1+4+3 = 50.

Payment is BLOCKED because `BUZZARD_SALES_ENABLED` is `"0"` in `render.yaml` and `salesMode.js` keeps sales closed unless the env flag and sales gate both allow it.

## Tests

Commerce and Pusat tests are listed in `07_TEST_INVENTORY.md`. A passing unrelated test is not treated as proof that a module is COMPLETE.
