# Phase 31 item status

Audited 01 December 2026, 19:53 Europe/Berlin. Totals: {'PARTIAL': 194, 'VERIFIED': 39, 'EXTERNAL_DEPENDENCY': 1, 'UNVERIFIED': 3}.

## Item 1

- Title: Repository baseline and working-tree integrity
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Inspect branch, HEAD, dirty files, ancestry; do not destroy work
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: CORE_PROTECTED_DATA bu sabah FAIL. percent 91.7. admin-sessions.json ve diğer korunan dosyalar UNEXPECTEDLY_MISSING.
- Paths: server/lib/platform/phase1CoreIntegrity.js
- Remaining gap: Korunan JSON tabanı bu çalışma ağacında beklenen durumda değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 2

- Title: Architecture inventory without duplicate systems
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Single Pusat, single approval center, single product write boundary
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. Yönetici kaydı yalnız `core_approvals` içinde PENDING. Ajan kaydı yalnız `orch_approvals` içinde. `pricing_ai` kontrol merkezinde null, kuyrukta `PERMISSION_DENIED`.
- Paths: server/lib/controlCenter.js
- Remaining gap: Tek onay merkezi ölçütü duruyor. Birleştirme işi olarak açık değildir.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 3

- Title: Authentication on protected endpoints
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Unauthenticated callers cannot use protected routes
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu sabah geçti: tokensuz istek 401.
- Paths: server/__tests__/adminSessionSecurity.test.mjs
- Remaining gap: Bütün korumalı yollar tek tek sayılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 4

- Title: Authorization / RBAC on protected operations
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Permission checks on admin and AI tool paths
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: requireAnyAdmin kodda var. Bu sabahki dosyada ayrı bir RBAC testi koşulmadı.
- Paths: server/lib/globalAuthMiddleware.js
- Remaining gap: Her yönetici yolu için izin matrisi bu turda açılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 5

- Title: Object-level access and IDOR protection
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Cross-customer cart/order/checkout denied
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. İkinci müşteri sepet, ödeme başlangıcı, ödeme kaydı ve siparişte 403. Sahip 200.
- Paths: server/__tests__/idorGuard.test.mjs
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 6

- Title: Admin and customer session separation
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Distinct HttpOnly cookies; no session mix-up
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Yönetici oturumu bu sabah geçti.
- Paths: server/__tests__/adminSessionSecurity.test.mjs
- Remaining gap: Müşteri oturumu ile yönetici oturumunun ayrımı ayrıca ölçülmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 7

- Title: Cookie flags HttpOnly, Secure, SameSite
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Session cookies not readable by JS; CSRF companion token
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. İstemci `sessionStorage` yazar, `document.cookie` yazmaz. Login `set-cookie` null. Çerez ile `/api/admin/me` 401, Bearer 200.
- Paths: `server/lib/auth.js` login JSON `token` döner, Set-Cookie yazmaz. `lib/store/client.ts` tokenı `sessionStorage` içinde tutar. `server/lib/csrf.js` gelen `buzzard_csrf` çerezini okur, yazmaz. HttpOnly, Secure ve SameSite atayan kod `js/mjs/ts/tsx/py` içinde yok.
- Remaining gap: HttpOnly, Secure ve SameSite uygulanmıyor. Oturum tokenı `sessionStorage` içinde ve JS okuyabiliyor. CSRF eşlik çerezi sunucu tarafından set edilmiyor. Geçen testler bayrakları doğrulamıyor.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 8

- Title: CSRF protection for cookie-authenticated mutations
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Mutating cookie session requires X-Buzzard-CSRF-Token
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: CSRF kodu var. Zorlama yalnızca BUZZARD_CSRF_ENFORCE=1 iken. Bearer istek CSRF istemez. Zorunlu durumun testi bu sabah geçti.
- Paths: server/lib/csrf.js
- Remaining gap: Varsayılan kapalı. HttpOnly çerez bayrağı bulunamadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 9

- Title: CORS origin and header policy
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Unlisted Origin rejected; null Origin not trusted unless listed
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 08:33 Europe/Berlin. `corsOrigins.test.mjs` geçti. Listede olmayan origin ve `null` reddedilir. `null` yalnız `BUZZARD_CORS_ORIGINS` içindeyse kabul edilir.
- Paths: server/server.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 10

- Title: Production JWT secret fail-closed
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Empty/default JWT_SECRET throws in production
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Üretimde JWT_SECRET boşsa hata metni var. jwtSecretHardening bu sabah geçti.
- Paths: server/lib/environmentValidation.js
- Remaining gap: Bekleyen iş. Çalışan üretim süreci görülmedi. Bu madde VERIFIED değildir.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 11

- Title: Rate limiting remains enabled
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Production cannot set RATE_LIMIT_DISABLED; health has own bucket
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 08:39 Europe/Berlin. `healthRateLimitBucket.test.mjs` geçti. Sağlık kovası 240, kullanıcı kovası 180. Sağlık taşması `/api/status` isteğini kesmedi. Kullanıcı taşması `/api/health` isteğini kesmedi. Sınırdan sonraki sağlık yolu 429 ve yalnız `security.rateLimited`.
- Paths: server/__tests__/rateLimitStore.test.mjs
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 12

- Title: Feature flags sales / SoT / live payments parent-child
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Child commercial flags ineffective while sales off; SoT never auto-active
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 08:39 Europe/Berlin. `salesChildFlags.test.mjs` 2/2. Çocuk bayraklar açıkken satış kapalı. SoT kimlik doğrulanmadan `READ_TARGET`. Bütün bayraklar açılınca ödeme `PAYMENT_NOT_LIVE`, tedarikçi `LIVE_ORDER_FORBIDDEN`.
- Paths: server/lib/salesMode.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 13

- Title: Environment validation at startup
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Production rejects test mode, disabled rate limit, default JWT, live payments without sales
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Fifteen production-startup refusals passed, including payment flags while sales are off. The development test that expected the CORS header to equal the string null failed and is not this item's acceptance test. Cited test: 24 Kasım 2026 08:45 Europe/Berlin. `productionStartup.test.mjs` içinde `BUZZARD_PAYMENT_LIVE=1` ve `BUZZARD_PAYMENT_ENABLED=1` satış kapalıyken üretim sürecini 1 koduyla kapatır. Test modu, hız sınırı ve JWT redleri aynı dosyada duruyor.
- Paths: server/lib/environmentValidation.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 14

- Title: Secrets redaction and secure configuration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No secrets in logs/reports/commits
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu ağaçta `redact` geçiyor.
- Paths: server/lib/security.js
- Remaining gap: Madde numarasına bağlı test bu sabah koşulmadı. Orijinal kabul ölçütü UNKNOWN.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 15

- Title: Request validation and safe error messages
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Client totals rejected; public errors do not leak internals
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 08:45 Europe/Berlin. `clientTotalsHttp.test.mjs` geçti. Oturumlu kuru prova checkout’una `total: 1` gönderildi. Cevap 400 `client_totals_rejected`. Bozuk JSON 400 `security.invalidJson`. Gövde yığın ve dosya yolu taşımıyor.
- Paths: `server/lib/commerce/commerceValidation.js` `rejectClientTotals`. `checkoutService.js` bu kodu 400 ile döndürür. `server/lib/security.js` `publicErrorBody` yalnız `errorKey` verir. `server/server.js` yakalanan hatayı bu gövdeyle yollar, mesajı sunucu logunda tutar.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 16

- Title: Guest commerce proof for cart/checkout/order
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Guest without session/token fail-closed
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 11:34 Europe/Berlin. guestCheckoutFailClosed 4/4. Kimliksiz kuru prova 401. Kimliksiz sipariş okuma 401. Başka müşteri 403. Sahte token 401. Sahip ve orders.read 200. orderDryRehearsalIntegration oturumlu kuru prova 200, live false.
- Paths: server/plugins/ordersPlugin.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 17

- Title: Diagnostic / Guardian / Orchestrator / DB GET protection
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Unauthenticated diagnostic prefixes 401
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 11:34 Europe/Berlin. diagnosticGetAuth 3/3. Guardian, Orchestrator ve DB status tokensuz 401. GET /api/health yalnız success, ok, live false ve isolated döner. Teşhis gövdesi tokensuz 401.
- Paths: server/plugins/aiAutomationPlugin.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 18

- Title: Data protection and durable storage design
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: App data not persisted in /tmp; intended DB path used
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 07:52 Europe/Berlin. `items18to33Foundation.test.mjs` 6/6. Varsayılan yol `/tmp` değil. `BUZZARD_DB_PATH` seçiliyor. `/tmp` kalıcı sayılmıyor.
- Paths: `server/lib/dbPaths.js` `defaultDbPath` ve `resolveDbPath`. `server/lib/dbStartup.js` bu yolu açar.
- Remaining gap: Bu makinede `/var/data` üretim süreci doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 19

- Title: Project integrity: commercial locks stay off
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: SALES, SoT, LIVE_PAYMENTS remain off; no fail-open auth wrappers
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Aynı dosya. `BUZZARD_SALES_GATE_BYPASS=1` ve satış anahtarı yokken `isSalesEnabled()` false. `catalogMode` true.
- Paths: `server/lib/salesMode.js` `isSalesEnabled`. Bypass, satış anahtarı yokken etkisiz.
- Remaining gap: Korunan JSON kırmızı. Bütün auth sarmalayıcıları bu turda açılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 20

- Title: Shared commerce constants and state machines
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Checkout and order transitions enforced
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Aynı dosya. Yasal geçiş geçer, `DRAFT → COMPLETED` ve `DELIVERED → CANCELLED` reddedilir.
- Paths: `server/core/commerceConstants.js` `canTransitionCheckout` ve `canTransitionOrder`.
- Remaining gap: Her HTTP geçişi bu turda çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 21

- Title: Common error contracts
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Public error keys without stack traces
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 08:45 Europe/Berlin. `clientTotalsHttp.test.mjs` `publicError` çağrısında mesaj, yığın ve SQL alanlarının cevapta olmadığını doğruladı.
- Paths: `server/lib/security.js` `publicErrorBody`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 22

- Title: Cart data contract
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Server-owned totals; session binding
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 11:34 Europe/Berlin. guestCheckoutFailClosed 4/4. Sepet yazma tokensuz 401. Madde 16’daki iki açık sözleşme kapandı.
- Paths: server/lib/commerce/commerceValidation.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 23

- Title: Checkout data contract
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Sales lock; guest proof
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 11:58 Europe/Berlin. `guestDryRehearsalAccess.test.mjs`, `orderDryRehearsalIntegration.test.mjs` ve `phase6DryRehearsalRoute.test.mjs` geçti. Tokensuz ve sahte belirteç 401. Başka müşterinin e-postası cevapta yok. Ticari `POST /api/orders` 403 `sales_disabled`. Oturumlu prova `live: false`, `paymentCapture: false`. Yazılan satır ticari değil.
- Paths: `server/lib/commerce/commerceGuards.js` `catalogMode`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 24

- Title: Order data contract
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Guest token stripped from public map
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 11:58 Europe/Berlin. `mapOrderPublic.test.mjs` geçti. Satırdaki misafir token, oturum tokenı ve parola eşlenen gövdede yok. `phase3.live` ve `payable` false.
- Paths: `server/lib/commerce/orderService.js` `mapOrder`. `commerce_orders` şemasında token kolonu yok.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 25

- Title: Product data contract
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Canonical product fields via PIM core
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:14 Europe/Berlin. `canonicalPimWriteSafety.test.mjs` 4/4. Aktörsüz yazma `ACTOR_REQUIRED`, yapay zekâ `AI_WRITE_DENIED`. Boş SKU, negatif fiyat, sayı olmayan stok ve satış kapalıyken `ACTIVE` satır açmıyor. Çakışan EAN fiyatı ve stoku eski halinde bırakıyor. Art arda fiyat ve stok güncellemesi ikisini de tutuyor. Açık işlem sırasında ikinci bağlantı kilitleniyor. İzdüşüm fiyatı kanonik satırdan önce değişmiyor.
- Paths: `server/lib/pim/productCore.js` `createProduct` ve `updateProduct`. Kapı `guardProjection`. `productService` sarmalayıcı. `pimCatalog.updateProduct` fiyat ve stok değişimini aynı çekirdeğe yollar.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 26

- Title: Core DB schema and migrations
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Additive software/pusat tables
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Şema bu turda okundu. Yeni migrasyon koşusu yok.
- Paths: `server/lib/db.js` `commerce_orders`. `server/lib/pusat/durableTaskQueue.js` `orch_tasks`.
- Remaining gap: `server/lib/software` tabloları yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 27

- Title: Shared quantity and total validation
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Negative qty and client totals rejected
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:14 Europe/Berlin. `returnsQuantityGuard.test.mjs` 2/2. Miktar `-2` `quantity_invalid` döndürür ve `rma_returns` ile `rma_return_items` sayıları değişmez. Miktar `2` mevcut yazıcıyla kaydolur.
- Paths: `server/lib/commerce/commerceValidation.js` `validateQuantity`. `server/lib/returnsRma.js` `createReturn` aynı kuralı yazıdan önce çağırır.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 28

- Title: Idempotency-key plumbing
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Sensitive commerce operations accept Idempotency-Key
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:30 Europe/Berlin. `localClosedSurface.test.mjs`. Aynı anahtar ikinci yükü çalıştırmadı ve ilk tutarı geri verdi. Farklı yük 409 `ORDER_IDEMPOTENCY_CONFLICT`.
- Paths: `commerce_idempotency` tablosu. `commerceCorePlugin.js` `Idempotency-Key` başlığı.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 29

- Title: Request correlation IDs
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: X-Request-Id / X-Correlation-Id on API
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:30 Europe/Berlin. `localClosedSurface.test.mjs`. Boşluk ve `Set-Cookie` taşıyan başlık yanıt kimliğine yazılmadı. Sunucu `req_` ve `corr_` kimliği üretti.
- Paths: `server/server.js` `handleRequest`. `server/lib/operations/correlationContext.js`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 30

- Title: Software facade is not a second orchestrator
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: server/lib/software wraps existing engines
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 11:41 Europe/Berlin. itemsSixthPass 3/3. Aktörsüz ürün yazması ACTOR_REQUIRED. Ödeme ve stok yazması aktörsüz kapalı. Okuma rolü aktör istemiyor. Yönetici rolü aktör istiyor. Fiyat, sipariş, tedarikçi ve kanonik ürün yazması kapının içinden geçiyor.
- Paths: server/lib/software/control.js
- Remaining gap: Katalog SEO, arama ve eski PIM tabloları kanonik yazıdan sonra kendi satırlarını doğrudan yazıyor. Dijital beden sağlayıcıları kapıda değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 31

- Title: API health endpoints
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Health remains rate-limited on its own bucket
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `healthRateLimitBucket.test.mjs`. 30 sağlık isteği 200. Kova 240’ta 429 `security.rateLimited`. Aynı anda `/api/status` 200. Kullanıcı kovası 180’de ayrı doluyor.
- Paths: `server/server.js` `healthRateLimit`, önek `health:`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 32

- Title: Plugin / route registry
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: wrapRouteHandler on registered routes
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `routeRegistryWrap.test.mjs`. `routes.push` tek yerde ve `wrapRouteHandler` ile. Eklenti dosyalarında ikinci kayıt yok.
- Paths: `server/server.js` rota kaydı `wrapRouteHandler` çağırır. `server/lib/globalAuthMiddleware.js`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 33

- Title: Catalog vs commerce mode split
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Sales off => catalog mode
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Aynı dosya. Satış kapalıyken katalog modu true.
- Paths: `getSalesSafetyStatus().catalogMode`.
- Remaining gap: Vitrindeki her ticari uç bu turda yeniden çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 34

- Title: Core shared-service test harness
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Vitest unit suite for commerce core
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 07:52 Europe/Berlin, 6/6.
- Paths: `server/__tests__/items18to33Foundation.test.mjs` ve mevcut commerce Vitest dosyaları.
- Remaining gap: Ekim 237 kemeri bu dalda yok. phase1 yüzde 91.7.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 35

- Title: Pusat orchestrator core
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Initialize, dispatch, health
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 07:53 Europe/Berlin. `pusatOrchestrator.test.mjs` 11/11. Fiyat hesabı, onay kapısı, bağımlılık, 17 kimlik, kuru ray ve yeniden başlatma sonrası canlı stok reddi geçti. Canlı model yok.
- Paths: server/__tests__/pusatOrchestrator.test.mjs
- Remaining gap: Canlı model yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 36

- Title: Agent registry and coordination
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Employee/agent registry
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. `pricing_ai` kaydı ve en az 17 ajan türü doğrulandı.
- Paths: `server/lib/buzzardNative/core/identityRegistry.js` `getAgent`. `specialistDispatch.js` `AGENT_KINDS`. `special16Runtime.js` yalnızca yeniden dışa aktarır.
- Remaining gap: Çalışan kadro ile görev atama uçtan uca bu maddede ayrıca koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 37

- Title: Central AI memory
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Host/kv style memory in Pusat
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. Sahibi okur. Başka ajan `PERSONAL_MEMORY_DENIED` alır. `pusatCouncil.test.mjs` 6/6 aynı sabah geçti.
- Paths: `server/lib/pusat/durable.js` `putMemory` / `getMemory`.
- Remaining gap: Ayrı bir Host/kv süreci yok. Süreçler arası kanıt madde 53'te.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 38

- Title: Specialist agents
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Named agents with tools
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. İki araç listede. `THINK` çağrısı `llmCompleted: false`.
- Paths: `AGENT_KINDS.pricing_ai` içinde `PRICE_CALCULATE`. `stock_ai` içinde `STOCK_BUY`.
- Remaining gap: 17 kimliğin her aracı bu turda tek tek çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 39

- Title: Task orchestration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Tasks wait on approval
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. Durum `BLOCKED_APPROVAL`. `complete` `BLOCKED_APPROVAL` döner.
- Paths: `server/lib/pusat/durableTaskQueue.js` `enqueue({ needsApproval: true })`. İlk turdaki `whatsappSandbox.js` bu kuyruk değil.
- Remaining gap: WhatsApp kum havuzu bu maddenin kuyruğu değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 40

- Title: Pusat error handling fail-closed
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Exceptions classified; payments not retried
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:30 Europe/Berlin. `localClosedSurface.test.mjs`. `CAPTURE_PAYMENT` dönüşü `PERMISSION_DENIED`, `retryable: false`, `live: false`.
- Paths: `server/lib/pusat/runtime.js`. `CAPTURE_PAYMENT` yazma listesinde. İstisna `retryable: false`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 41

- Title: AI governance: cannot self-approve
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: decide() rejects requesting agent / AI identity
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:30 Europe/Berlin. `items36to55Pusat.test.mjs` ve `localClosedSurface.test.mjs`. `pricing_ai` düşük riski `WAITING_APPROVAL`. İnsan düşük riski `policy:low-risk`. Ajan kararı onay satırını `PENDING` bırakır.
- Paths: `humanApproval.submit` ajan kimliğini `identityRegistry.ids` ile tanır ve kuyruğa yazar. `controlCenter.decideApproval` aynı kimlikleri reddeder.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 42

- Title: Dispatch idempotency
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Durable read-only dispatch keys
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `pusatIdempotency.test.mjs` 7/7. Dosya kapatılıp yeniden açılınca aynı anahtar `replayed: true`, ikinci iş çalışmadı. Satış ve münhasır SoT açılmadı.
- Paths: `server/lib/pusat/idempotencyService.js`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 43

- Title: Worker integration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Pusat worker hooks
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. Kayıt ve nabız geçer. `workers.live` false.
- Paths: `durableTaskQueue.registerWorker`, `heartbeat`, `health().workers`.
- Remaining gap: Çalışan bir işçi süreci yok. `hostedFactory` false.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 44

- Title: Agent approval requests
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: requestApproval bound to input hash
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `localOpenGaps.test.mjs`. Aynı girdi aynı hash. Farklı eylem farklı hash. `livePublish` false.
- Paths: `server/lib/buzzardNative/core/specialists/brandDraft.js` `requestApproval`. Dönüş `HUMAN_GATE_REQUIRED` ve `inputHash`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 45

- Title: Pusat exception dead-letter
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Retry then DEAD_LETTER
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. `maxAttempts: 1` ilk hatada `DEAD_LETTER`. `maxAttempts: 2` önce `QUEUED`, ikinci hatada `DEAD_LETTER`.
- Paths: `durableTaskQueue.fail`. Kira `attempts` artırır. Sınırda `DEAD_LETTER` ve `orch_dead`.
- Remaining gap: Ödeme istisnası bu kuyruğa ayrıca bağlanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 46

- Title: Memory and Guardian tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Guardian deny + memory tests
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. Bellek reddi geçti. Guardian durum ucu madde 17 testinde tokensuz 401.
- Paths: `durable.js` `PERSONAL_MEMORY_DENIED`. Guardian URL yapılandırılmadı.
- Remaining gap: Canlı Guardian kararı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 47

- Title: Stub vs live LLM providers
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub default; live not claimed
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. `pricing_ai` THINK `llmCompleted: false`, `live: false`.
- Paths: `specialistDispatch.dispatch`. `dispatchVerify.js` `llmCompleted === true` ise `LLM_CLAIM_REJECTED`.
- Remaining gap: Canlı sağlayıcı anahtarı yok. Canlı iddia edilmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 48

- Title: AI tool rate limit
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: Guardian per-agent rate window
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. Aynı ajanın ikinci executeReadOnly çağrısı AGENT_RATE_LIMITED, live false.
- Paths: server/lib/security/agentRateWindow.js
- Remaining gap: Uzak Guardian adresi hâlâ yapılandırılmadı. Pencere yerel. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 49

- Title: Agent isolation via permissions
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: aiCanExecute + tool allow-list
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. `ai.read` ile `ai.execute` false. `rbac.test.mjs` 6/6, 08:14.
- Paths: `server/lib/rbac.js` `aiCanExecute`. Araç listesi `AGENT_KINDS`.
- Remaining gap: Her ajanın izin profili bu turda tek tek eşlenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 50

- Title: Sensitive action classification
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: SENSITIVE_ACTIONS require approval
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. `CAPTURE_PAYMENT` yüksek risk bekler. `READ` düşük risk otomatik onaylanır.
- Paths: `humanApproval.js`. HIGH ve üstü kuyruğa `WAITING_APPROVAL`. LOW otomatik.
- Remaining gap: Düşük risk onaysız geçer. Sabit adlı bir hassas-eylem listesi bu turda doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 51

- Title: Orchestrator HTTP protection
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: GET /api/orchestrator prefix authenticated
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 23 Kasım 2026 08:15 Europe/Berlin. `diagnosticGetAuth.test.mjs` 3/3. Tokensuz üç uç 401. Yönetici oturumu status 200, `configured: false`.
- Paths: `server/plugins/orchestratorBridgePlugin.js`. Üç GET: `/status`, `/agents`, `/tasks`. Hepsi `requireAuth`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 52

- Title: Automations non-destructive
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No autonomous money movement
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. İkisi de geçti. Satış kapalı.
- Paths: `runtime.js` `CAPTURE_PAYMENT` reddi. `pricingIntegration.applyPriceChange` AI için `AI_PRICE_WRITE_DENIED`.
- Remaining gap: Banka ve iade yollarının tamamı bu maddede yeniden çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 53

- Title: Cross-process memory proof
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Documented in AI completion
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. SQLite kapatıldı, aynı dosya açıldı, `{n:7}` okundu. Başka sahip `PERSONAL_MEMORY_DENIED`.
- Paths: `durable.js` belleği SQLite satırına yazar.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 54

- Title: Recommendation-only assistants
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Cannot execute commercial side effects
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. İkisi de geçti.
- Paths: `pricingIntegration.quotePrice` `recommendationOnly: true`. `applyPriceChange` AI yazmayı reddeder.
- Remaining gap: Stok alımı ve iade kapıları bu maddede yeniden koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 55

- Title: Pusat health/status
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Health reports stub/live honestly
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:15 Europe/Berlin. İkisi de false.
- Paths: `runtime.health`. `live` sabit false. Kuyruk `workers.live` false.
- Remaining gap: Canlı sağlayıcı bağlandığında sağlık cümlesi ayrıca doğrulanmadı. Canlı bağ yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 56

- Title: Canonical product model
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: productCore create/read
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 23 Kasım 2026 08:18 Europe/Berlin. `items56to84Catalog.test.mjs` 5/5. SKU yazıldı ve aynı id ile okundu. Durum `DRAFT`.
- Paths: `server/lib/pim/productCore.js` `createProduct` / `getProduct`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 57

- Title: PIM write boundary
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: authorizeCreate/Update/Delete; actor from session
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. Oturumsuz ACTOR_REQUIRED. Oturum e-postası aktör. Plugin create ve update bu sonucu kullanıyor.
- Paths: server/lib/pim/productAuthorization.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 58

- Title: Customer-facing taxonomy L1
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: 50 customer L1 categories
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. `activeHubs` 50, `missingPrimary` boş. `phase2CategoryInfrastructure.test.mjs` 1/1, `master50` 50, `templateL1` 50, `completeClaim` false.
- Paths: `hubSeoLocaleService.validateHubSeoCoverage`. `phase2CategoryInfrastructure`.
- Remaining gap: `completeClaim` false. Müşteri vitrininde 50 kutu ayrıca sayılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 59

- Title: Category localization
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: DE/EN/TR/AR labels
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. İkisi de geçti. Kapsam `completeClaim` false.
- Paths: `PRIMARY` de, en, tr, ar. `productValidator.VALID_LOCALES` aynı dördü.
- Remaining gap: Her ürün satırının dört dili bu turda doldurulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 60

- Title: Product validation
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: PIM validation / customs decision
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Güven 0.2 iken `review_required` true. Menşe `DE`.
- Paths: `productValidator.validateProduct` içinde `validateCustoms`.
- Remaining gap: Ayrı bir gümrük karar motoru çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 61

- Title: Product SoT readiness while inactive
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: activationStatus.activated false even if env flag
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Yalnız `BUZZARD_PRODUCT_SOT_ACTIVE=1` iken `isSotActive()` false.
- Paths: `activationStatus` sembolü yok. `productSot.isSotActive` hem aktif hem münhasır bayrak ister.
- Remaining gap: Adı geçen `activationStatus.activated` alanı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 62

- Title: Dual-write forbidden
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: assertNoDualWrite throws
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. assertNoDualWrite iki hedefte DUAL_WRITE_FORBIDDEN fırlatıyor. productService.createProduct aynı hatayı veriyor.
- Paths: server/lib/productSot.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 63

- Title: SKU uniqueness
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: productStore uniqueness
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Aynı SKU ikinci kez yazılınca istisna.
- Paths: `productCore.createProduct` `productIdentifiers.assertUnique`.
- Remaining gap: `productStore` adı bu ağaçta ayrıca doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 64

- Title: Catalog SEO
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: createProduct active=0
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Okunan durum `DRAFT`.
- Paths: `createProduct` durum vermezse `PRODUCT_STATUS.DRAFT` ve görünürlük `HIDDEN`.
- Remaining gap: Kabul cümlesindeki `active=0` alanı yok. Taslak, yayında değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 65

- Title: JSON product store
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: Optional BUZZARD_PRODUCT_STORE_PATH
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. Yol yokken kapalı. Geçici yolda active 0. Depo data yolu PRODUCT_STORE_PATH_PROTECTED.
- Paths: server/lib/pim/productJsonStore.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 66

- Title: PIM import dry-run
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live import without flag
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Canlı okuma reddedildi. `phase3ProductPim.test.mjs` 1/1, `liveImport` false, `completeClaim` false.
- Paths: `CsvSupplierAdapter.fetchProducts` ağı bloke eder. `phase3` `PIM_LIVE_PUBLISH` `BLOCKED_EXTERNAL`.
- Remaining gap: Canlı içe aktarma bayrağı açıkken red ayrıca denenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 67

- Title: PIM publish gated
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Publish not SoT activation
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. `PATCH` ACTIVE 400, satır READY, `isSotActive()` false.
- Paths: `productSot.isSotActive`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 68

- Title: Storefront catalog read
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: catalogCache / catalogReadService
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. `getHealth` `salesEnabled` false, önbellek nesnesi ve sayı döndürdü.
- Paths: `server/lib/storefront/catalogReadService.js`. Sepet servisi onu ister.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 69

- Title: Search index local
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: sync-search-index; not live OpenSearch
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. `items69to86LocalCatalog.test.mjs` 3/3. Betik metninde OpenSearch yok.
- Paths: `scripts/sync-search-index.mjs`. Hedef `srch_products`. OpenSearch yok.
- Remaining gap: Betik koşulmadı. `data/buzzard_products.json` değiştirilmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 70

- Title: Product i18n
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: fill-product-i18n-gaps
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. Betik metni doğrulandı. Çalıştırılmadı.
- Paths: `scripts/fill-product-i18n-gaps.mjs`. `--dry-run`. Görsel değiştirmez.
- Remaining gap: Boşluk doldurma bu turda koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 71

- Title: Customs validation on products
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: validateCustomsDecision
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Güven 0.2 `review_required`. Adı geçen fonksiyon bu turda da yok.
- Paths: `validateCustomsDecision` yok. `productValidator.validateProduct` gümrük alanını taşır.
- Remaining gap: `validateCustomsDecision` uygulanmamış. Yakın doğrulayıcı var.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 72

- Title: Catalog / PIM health
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: pimCatalog plugin health
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. Etkin true. Eklentide `/api/pim-catalog/health` yok.
- Paths: `server/plugins/pimCatalogPlugin.js`. `pimCatalog.isEnabled`.
- Remaining gap: Ayrı sağlık ucu yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 73

- Title: SoT activation remains human-gated
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: humanApprovalRequired true
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. İkisi de geçti. `live` false. Gerçek siparişe bağlı değil.
- Paths: `operationsPlane.runDryRun` `humanApprovalRequired: true`. `evaluateSalesGate` kilitli.
- Remaining gap: İnsan onayının SoT yazmasına bağlandığı bir uç bu turda çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 74

- Title: No invented live prices or images
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Catalog mode; no fake LIVE_VERIFIED prices
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. Dönüş `LIVE_VERIFIED_FORBIDDEN`.
- Paths: `sinanDurable.setStatus`. `LIVE_VERIFIED` yasak.
- Remaining gap: Vitrin fiyatlarının tamamı bu maddede taranmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 75

- Title: Pricing engine
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: server/lib/pricing.js
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. `pricingPolicy.evaluateOffer` geçti. `phase5PricingProfit.test.mjs` 3/3. `pricing.js` bu komutta çağrılmadı.
- Paths: `server/lib/pricing.js` `calculateSalePrice`. Kurallar ayrıca `server/lib/commerce/pricingPolicy.js`.
- Remaining gap: `pricing.js` satış hesabı bu turda koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 76

- Title: Profit calculation / MIN_NET_PROFIT
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: MIN_NET_PROFIT_EUR 0.50
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. 0.20 kâr `MIN_NET_PROFIT` ile reddedildi. `livePriceWrite` false.
- Paths: `pricingPolicy.MIN_NET_PROFIT_EUR` 0.5.
- Remaining gap: Yok. Taban 0.50 EUR ve altı reddediliyor. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 77

- Title: Supplier integration framework
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Connector inventory; no real PO
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Satış kapalı ve sipariş bayrağı 1 iken sipariş kapalı. Canlı okuma fırlatır.
- Paths: `supplierSafetyGate.isSupplierOrdersBlocked`. `CsvSupplierAdapter`.
- Remaining gap: Bütün bağlayıcı envanteri tek tek listelenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 78

- Title: Supplier normalization
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Feed dry-run CSV/XML/JSON
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. CSV biçimli kayıt `pimWrite` false, `live` false.
- Paths: `supplierImportPipeline.importSupplierFeed`.
- Remaining gap: Üç dosya biçiminin ham ayrıştırması yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 79

- Title: Inventory synchronization (local)
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: stockEngine
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Bayat ve sayı olmayan stok satılamaz. `liveSupplierApi` false.
- Paths: `server/lib/buzzardNative/core/specialists/stockEngine.js` `inspectFeeds`.
- Remaining gap: `operations/stockEngine.js` yolu yok. Uzman motoru var.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 80

- Title: Supplier availability
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Adapter class / mock
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. `fetchProducts` reddedildi. Kuru okuma `live` false.
- Paths: `CsvSupplierAdapter`. `networkBlocked` true. `canGoLive` false.
- Remaining gap: Her tedarikçi sınıfı çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 81

- Title: Shipping cost calculation local
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: shippingProvider stubs
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. EUR, `dryRun` true, `shipmentCreated` false. `realShipmentEnabled` false.
- Paths: `shippingProvider.calculateShipping`.
- Remaining gap: Ağırlık ve posta kodu tarifesi bu fonksiyonda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 82

- Title: Pricing safeguards / no undercut
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: MARKET_UNDERCUT_IMPLEMENTED false
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. 80 EUR, pazar 90 iken undercut nedeni yok. Canlı fiyat yazması false.
- Paths: `MARKET_UNDERCUT_IMPLEMENTED` yok. `pricingPolicy` `ABOVE_UNDERCUT_TARGET` ve `livePriceWrite: false`.
- Remaining gap: Adı geçen bayrak yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 83

- Title: Supplier feeds dry-run only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live fetch
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Canlı okuma bloke. Besleme `live` false.
- Paths: `DryRunSupplierAdapter.fetchProducts` ve `importSupplierFeed`.
- Remaining gap: Dış besleme URL'si yok. Olmaması doğru.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 84

- Title: No real purchase orders
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: supplierOrdersEnabled false
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. Çocuk bayrak 1 ve satış 0 iken `supplierOrdersEnabled` false.
- Paths: `isSupplierOrdersBlocked`. Satış kapalıyken sipariş bayrağı etkisiz.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 85

- Title: Stock engine
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: operations/stockEngine.js
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:18 Europe/Berlin. Bayat stok satılamaz. `liveSupplierApi` false.
- Paths: `operations/stockEngine.js` yok. `specialists/stockEngine.js` `inspectFeeds` var.
- Remaining gap: İstenen `operations/stockEngine.js` yolu yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 86

- Title: WMS reserve vs software reserve
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Two tables; shared audit only
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 08:20 Europe/Berlin. İki tablo aynı geçici veritabanında duruyor.
- Paths: `wms_reservations` ve `inventory_sot_reservations`.
- Remaining gap: Paylaşılan denetim kaydı doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 87

- Title: Inter-Cars adapter class
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: Sandbox/mock; no live order
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. placeOrder LIVE_ORDER_FORBIDDEN, orderCreated false, live false.
- Paths: server/lib/adapters/interCarsAdapter.js
- Remaining gap: Canlı Inter Cars hesabı yok. Sipariş yolu kapalı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 88

- Title: TecDoc adapter class
- Status: EXTERNAL_DEPENDENCY
- Historical status: EXTERNAL_DEPENDENCY
- What it asks: Classification / adapter
- Evidence: server/lib/adapters/tecdocAdapter.js liveRequirements() returns live false, sandbox true, accountVerified false. Required names are TECDOC_API_KEY, TECDOC_PROVIDER_ID and TECDOC_CATALOG_COUNTRY. fetchCatalog returns mock true and an empty records list. Phase 31 did not call TecDoc.
- Paths: server/lib/adapters/tecdocAdapter.js
- Remaining gap: No verified TecDoc account, provider id or catalogue country is present.
- External dependency: TecDoc account and catalogue licence.
- Next action: Leave the adapter in mock mode until the business holds the licence.

## Item 89

- Title: Price snapshot on cart
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: priceSnapshot field
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. HTTP sepet satırı `priceSnapshot` 12.5 ve `unitPrice` 12.5. `clientPrice` 1, 400 `price_tampering`.
- Paths: `commerceValidation.computeOrderTotals` `priceSnapshot` kullanır. `detectPriceTampering` müşteri fiyatını sunucu fiyatıyla karşılaştırır.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 90

- Title: Currency handling
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Market currency
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Toplam ve DE vergi EUR.
- Paths: `computeOrderTotals` ve `calculateTax` para birimi EUR.
- Remaining gap: 35 pazarın her para birimi bu maddede listelenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 91

- Title: Market price rules
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Per-market config
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. DE 19. Bilinmeyen ülke `tax_rate_unknown` ve blocked.
- Paths: `taxProvider.VAT_BY_COUNTRY`. `quoteForMarket` yok.
- Remaining gap: `quoteForMarket` uygulanmamış.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 92

- Title: Supplier connector inventory honesty
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: class NOT_IMPLEMENTED where true
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `NOT_IMPLEMENTED`. ORDERS supported false.
- Paths: `engineContract.notImplemented`. `evaluateCapabilityMatrix` sipariş yeteneği desteklemez. `canGoLive` false.
- Remaining gap: Her bağlayıcı sınıfı tek tek envantere dökülmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 93

- Title: Supplier retry/idempotency
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Fail-closed outage
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. ORDERS false ve `canGoLive` false.
- Paths: Tedarikçi sipariş yeteneği kapalı. Ağ okuması madde 83'te bloke.
- Remaining gap: Tedarikçi yeniden deneme sayacı ayrıca yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 94

- Title: Fail-closed supplier outage
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Malformed/outage not treated as stock
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `sellable` false. `liveSupplierApi` false.
- Paths: `stockEngine.inspectFeeds`. Sayı olmayan miktar satılamaz.
- Remaining gap: HTTP kesinti gövdesi ayrıca çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 95

- Title: Cart service
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Session-bound writes
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Sunucu fiyatı müşteri fiyatını ezer. Kimlik kapısı madde 16 testinde duruyor.
- Paths: `cartService` yazmadan önce `authorizeCartWrite`. Fiyat `priceSnapshot`.
- Remaining gap: Bu turda sepet HTTP'si yeniden koşulmadı. İki vitrin sözleşmesi duruyor.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 96

- Title: Checkout service
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Sales lock + guest proof
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Satış kapalı. Yakalama `PAYMENT_NOT_LIVE`.
- Paths: `isSalesEnabled` false. Checkout satış kapalıyken madde 16'da 403.
- Remaining gap: Kuru prova ve kimliği gizlenmiş sipariş okuması duruyor.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 97

- Title: Order service
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: skipAccessCheck only internal
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. İstek gövdesindeki skipAccessCheck 403. internal ve req yokken kuru sipariş okunuyor.
- Paths: server/lib/commerce/orderService.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 98

- Title: Stripe payment adapter
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Live HTTP requires sales AND LIVE_PAYMENTS
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `stripe_disabled` yolu `realMoneyMovement` false. Satış kapalıyken `stripeEnabled` false. Anahtar kullanılmadı.
- Paths: `StripeProvider.authorize`.
- Remaining gap: `LIVE_PAYMENTS` adlı ikinci bayrak yok. Canlı tahsilat yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 99

- Title: PayPal payment adapter
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Same live gate
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `realMoneyMovement` false.
- Paths: `PayPalProvider.authorize`.
- Remaining gap: Canlı PayPal yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 100

- Title: Dual payment engine
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Diagnostics use effective flags not raw env
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Ham ödeme ve Stripe bayrağı 1 iken etkin `paymentEnabled` ve `stripeEnabled` false.
- Paths: `getEffectiveFlags` ve `getProviderHealth`.
- Remaining gap: Bütün finans teşhis uçları HTTP ile açılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 101

- Title: Finance confirm fail-closed
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: PROVIDER_CONFIRMATION_REQUIRED 409
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Kod ve 403 geçti. `realMoneyMovement` false.
- Paths: `capturePayment` `PAYMENT_NOT_LIVE` status 403.
- Remaining gap: `PROVIDER_CONFIRMATION_REQUIRED` 409 yok. Mevcut sözleşme 403.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 102

- Title: Refund fail-closed
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: PROVIDER_REFUND_REQUIRED 409
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Kod `REFUND_NOT_LIVE`. Veritabanına iade yazılmadı.
- Paths: `createRefund` satış kapalıyken `REFUND_NOT_LIVE`.
- Remaining gap: `PROVIDER_REFUND_REQUIRED` 409 yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 103

- Title: Returns RMA
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Customer refund ≠ supplier credit
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. İkisi false. Para hareketi yok.
- Paths: `startReturn`. `customerRefundIssued` ve `supplierRefundReceived` ayrı. `refundMoney` `REAL_REFUND_BLOCKED`.
- Remaining gap: Gerçek RMA defteri bu turda açılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 104

- Title: Financial reconciliation local
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No invented revenue
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `refundIssued` false. Yakalama captured false.
- Paths: İade ve yakalama para yazmıyor.
- Remaining gap: Ayrı bir mutabakat raporu üretilmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 105

- Title: Payment idempotency
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Timeout UNCERTAIN never retried as success
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: `UNCERTAIN` sembolü ödeme idempotency dosyasında yok. Bu turda zaman aşımı satırı yazılmadı.
- Paths: `commerce/idempotency.js` farklı yükte `ORDER_IDEMPOTENCY_CONFLICT`, `retryable: false`.
- Remaining gap: `UNCERTAIN` durumu uygulanmamış.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 106

- Title: Fraud safeguards
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Client cannot mark paid
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. `paid: true` ile `POST /api/orders` 403 `sales_disabled`. Yönetici niyeti 403 `PAYMENT_NOT_LIVE`, `captured` false. `succeeded` satırı 0.
- Paths: `detectPriceTampering`. `capturePayment` müşteri gövdesi kabul etmez.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 107

- Title: Financial authorization
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Finance endpoints not public
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. Tokensuz `POST /api/payments-finance/intents` 401. Yöntem listesi herkese açık isim listesi olarak duruyor.
- Paths: `paymentsFinancePlugin` onay ve iade `guardAdmin`. Satış kapalıyken iade reddi.
- Remaining gap: Tokensuz finans HTTP'si bu turda yeniden ölçülmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 108

- Title: Live payments gated
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: livePaymentsEnabled false in this workspace
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. İkisi de false.
- Paths: `livePaymentsEnabled` sembolü yok. `paymentEnabled` satış olmadan false. `realMoneyMovement` false.
- Remaining gap: Adı geçen `livePaymentsEnabled` alanı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 109

- Title: Webhook signature verification
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Unsigned cannot mark paid
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. İmzasız `MISSING_SIGNATURE`. Yerel HMAC `moneyMoved` false.
- Paths: `finance/paymentWebhook.verify`.
- Remaining gap: Stripe veya PayPal canlı imzası yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 110

- Title: Guest checkout proof
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: 401 without proof
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. Tokensuz `POST /api/orders` satış kilidiyle reddedildi. Kanıtsız 401, satış kilidinden ayrı ölçülmedi.
- Paths: Commerce kimlik kapısı madde 16'da. Bu tur satış kilidini yeniden ölçtü.
- Remaining gap: Misafir HTTP'si bu turda yeniden koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 111

- Title: Order identity / QR
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Phase 3 identity
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 11:34 Europe/Berlin. itemsFifthPass 3/3. Kuru ödeme adresi QR matrisinden geri okundu. paymentUrl null. verifyPayment PAYMENT_NOT_LIVE. İptal iade etmiyor. Zaman aşımı para hareketi yok.
- Paths: server/lib/commerce/phase3Identity.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 112

- Title: Loyalty non-abuse
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Cannot mint value via guest IDOR
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 24 Kasım 2026 12:30 Europe/Berlin. `localClosedSurface.test.mjs`. Tokensuz `POST /api/marketing-loyalty/points` 401. Gövde müşteri kimliğini geri vermiyor.
- Paths: `POST /api/admin/crm-loyalty/points/earn` `requireAnyAdmin`. Müşteri kendi puanını yazamaz. `POST /api/marketing-loyalty/points` izin tablosunda `orders.write`.
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 113

- Title: Official payment ingress
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Single official webhook path
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. Üç kayıt duruyor. İmzasız finans doğrulayıcısı reddediyor.
- Paths: `POST /api/webhooks/payment`, `POST /api/webhooks/:provider`, `POST /api/payments-finance/webhook`.
- Remaining gap: Birden fazla webhook yolu var.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 114

- Title: Marketplace hub classification
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Classification only for missing channels
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `snapshot().anyLive` false.
- Paths: `marketplaceConnectorRegistry`. 10 kanal. `decidePublish` `live: false`.
- Remaining gap: Canlı pazar yeri hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 115

- Title: Listing model without live publish
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Mutations gated
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:51 Europe/Berlin. `live` false.
- Paths: `decidePublish` yayın bayrağı ve kimlik olmadan `LIVE_CONNECTION_BLOCKED` veya doğrulama hatası. `live` false.
- Remaining gap: Her kanalın liste yazması HTTP ile denenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 116

- Title: Market configuration 35 markets
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: market-engine registry
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. `items116to130Markets.test.mjs` 2/2. Uzunluk 27 ve 26.
- Paths: `ab27Tax.AB27` 27 ülke. `taxPools.POOL_COUNTRIES` 26. Ayrı bir 35 pazar motoru yok.
- Remaining gap: 35 pazarlık market-engine kaydı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 117

- Title: VAT configuration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Per-market VAT
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Üçü geçti. Havuz `paymentAuthority` false.
- Paths: `getStandardVat`. DE 19, GR `EL` 24. ABD null.
- Remaining gap: Lisanslı vergi motoru yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 118

- Title: Localization 30 locales
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: lib/i18n
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Listede `ar` var. Uzunluk en az 30.
- Paths: `lib/i18n/supported-locales.json`. `server/lib/i18nCatalog.js`.
- Remaining gap: Her vitrin dizesi bu turda çevrilmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 119

- Title: Multilingual storefront
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Locale hydration must not rewrite wrongly
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. `hydrate` araması pazar dilini kapsamıyor.
- Paths: Pazar hidrasyonu ile dili yeniden yazan bir fonksiyon bulunamadı.
- Remaining gap: Hidrasyon fonksiyonu olmadığı için yanlış yazma senaryosu çalıştırılamadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 120

- Title: International expansion registry
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Markets listed
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. 27 ülke ve en az 30 dil.
- Paths: AB27 listesi ve desteklenen diller.
- Remaining gap: 35 pazar listesi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 121

- Title: Marketplace readiness flags
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Live publish off
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. `anyLive` false. `allBlocked` true.
- Paths: `marketplaceConnectorRegistry.snapshot`.
- Remaining gap: Canlı mağaza hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 122

- Title: Amazon/eBay class if present
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Inventory honesty
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Etiket reddedildi. Fiyat teklifi `live` false.
- Paths: `carrierAdapters.dryRun`. Etiket `LIVE_SHIPMENT_BLOCKED`.
- Remaining gap: Depo sayımı bu maddede açılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 123

- Title: OTTO classification-only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live adapter claimed
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. DE teklif canlı değil.
- Paths: Taşıyıcı `dryRun` `live: false`.
- Remaining gap: Canlı taşıyıcı hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 124

- Title: eMAG classification-only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live adapter
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Etiket oluşturma bloke.
- Paths: Aynı kuru taşıyıcı kapısı.
- Remaining gap: Her ağ ayrı çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 125

- Title: Skroutz classification-only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live adapter
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Teklif canlı değil.
- Paths: `NETWORKS` kuru. `live` false.
- Remaining gap: DHL hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 126

- Title: bol.com classification-only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live adapter
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Kod geçti.
- Paths: Etiket eylemi `LIVE_SHIPMENT_BLOCKED`.
- Remaining gap: Etiket sağlayıcısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 127

- Title: Cdiscount classification-only
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live adapter
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Canlı gönderi kapalı.
- Paths: Dönüş ve iptal akışları kuru çalışma tablosunda.
- Remaining gap: İade etiketi sağlayıcısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 128

- Title: Channel mapping
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Hub vs software lists
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. 27 ve dil listesi ölçüldü. Hub 50 madde 58'de.
- Paths: Hub kapsamı 50. AB27 27. Dil listesi en az 30.
- Remaining gap: Üç listenin birebir eşlemesi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 129

- Title: Marketplace mutations gated
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No publish without approval
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. `allBlocked` true.
- Paths: `snapshot().allBlocked`. Yayın insan onayı olmadan canlı değil.
- Remaining gap: Onay kuyruğundan ilana giden uç bu turda çağrılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 130

- Title: RTL markets
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: RTL CSS
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 23 Kasım 2026 10:53 Europe/Berlin. Seçici dosyada duruyor.
- Paths: `styles/rtl.css` `html[dir="rtl"]`.
- Remaining gap: Görsel RTL turu bu oturumda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 131

- Title: Country and language independence
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Locale not rewritten on market hydrate
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: items131to167Storefront 3/3, 10:58 Europe/Berlin. MarketProvider kaynak dosyasında setLocale yok.
- Paths: lib/market/context.tsx
- Remaining gap: Her pazar için çalışan bir hydrate testi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 132

- Title: Market engine registry tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Vitest market checks
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Aynı dosya 3/3 geçti. Pazar para birimi ve yayın kilidi doğrulandı.
- Paths: server/__tests__/items131to167Storefront.test.mjs
- Remaining gap: Kayıtlı pazar motoru paketinin tamamı bu dosyada değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 133

- Title: Currency per market
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Registry currency
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: DE currency EUR. Listedeki her satırın üç harfli currency alanı var.
- Paths: data/buzzard_europe_countries.json
- Remaining gap: Kur çevirisi ve canlı döviz yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 134

- Title: Legal pages per market
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Impressum redirects historically
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Sayfa dosyası duruyor. Footer /impressum/ bağlantısı içeriyor.
- Paths: app/impressum/page.tsx
- Remaining gap: Pazar başına yasal sayfa kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 135

- Title: Feed export dry-run
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No live marketplace push
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: validateMarketplaceListing publishAllowed false ve live false.
- Paths: server/lib/storefront/merchantFeedService.js
- Remaining gap: Üretilmiş feed dosyası bu turda yazılmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 136

- Title: No live listing this session
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: Policy
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:25 Europe/Berlin. Kayıtlı her bağlayıcının publishDecision sonucu live false ve ok false.
- Paths: server/lib/marketplace/marketplaceConnectorRegistry.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 137

- Title: Homepage
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Storefront home
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. Geliştirme sunucusu ana sayfa 200, başlık Buzzard24 kataloğu.
- Paths: app/page.tsx
- Remaining gap: Görsel regresyon yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 138

- Title: Navigation / mega menu
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Desktop mega menu
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: MegaMenu.tsx duruyor. Navbar tüm kategoriler düğmesi mega menüyü açıyor.
- Paths: components/MegaMenu.tsx
- Remaining gap: Açık menünün görsel kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 139

- Title: Product pages
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: PDP 200 / unknown 404
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. `/produkt/bremsscheibe-vorderachse-280mm/` 200. `/produkt/does-not-exist-bz/` 404. Listelenmeyen `/products/:id` geliştirme sunucusunda 500.
- Paths: app/products/[id]/page.tsx
- Remaining gap: Eski `/products/:id` yolu `output: export` dışında 404 vermiyor.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 140

- Title: Search UI
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Storefront search
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Arama bileşeni duruyor.
- Paths: components/MegaMenuSearch.tsx
- Remaining gap: Sorgu sonucu kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 141

- Title: Responsive layouts
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Mobile homepage work
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Ana sayfa ve mobil nav stilleri duruyor.
- Paths: styles/pusart.css
- Remaining gap: Kırılım genişlikleri ölçülmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 142

- Title: Customer experience readiness
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: customerExperienceReadiness
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Modül duruyor. Satış kilidi ayrıca false.
- Paths: server/lib/customer/customerExperienceReadiness.js
- Remaining gap: Hazırlık kapılarının sonucu yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 143

- Title: Accessibility
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Not a full WCAG audit this session
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Ana navigasyonda role=navigation ve aria-label var.
- Paths: components/Navbar.tsx
- Remaining gap: Tam erişilebilirlik raporu yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 144

- Title: Language selection
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Locale switcher
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: setLocale var, setCountryCode yok.
- Paths: components/LanguageSelector.tsx
- Remaining gap: Dil değişiminin sayfa sonucu yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 145

- Title: Country selection
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Market switcher
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: setCountryCode var, setLocale yok.
- Paths: components/CountrySelector.tsx
- Remaining gap: Pazar değişimi tarayıcıda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 146

- Title: RTL CSS
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Arabic/Hebrew direction
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: html[dir=rtl] kuralı duruyor.
- Paths: styles/rtl.css
- Remaining gap: Yönün görsel kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 147

- Title: UI regression Playwright
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Isolated :3010 static + :3001 API
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu turda Playwright koşulmadı. Vitest 3/3 geçti.
- Paths: server/__tests__/items131to167Storefront.test.mjs
- Remaining gap: Uçtan uca tarayıcı kaydı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 148

- Title: Mobile homepage
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Phone layouts
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Ana sayfa dosyası duruyor.
- Paths: app/page.tsx
- Remaining gap: Cihaz görüntüsü yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 149

- Title: Category boxes and drawers
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Phone drawers
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: all-categories-btn duruyor ve mega menüyü açıyor.
- Paths: components/Navbar.tsx
- Remaining gap: Telefon çekmecesinin ayrı bileşeni yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 150

- Title: Admin UI pages
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Control Center / PIM / Sessions
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: control-center, pim-core ve sessions sayfa dosyaları duruyor.
- Paths: app/admin/control-center/page.tsx
- Remaining gap: Sayfa içeriği doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 151

- Title: Cart and account chrome
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Header cart
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Başlık /warenkorb/ bağlantısını içeriyor.
- Paths: components/Header.tsx
- Remaining gap: Sepete ekleme akışı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 152

- Title: Shipping data models
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: shipmentGate
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: createLabel HUMAN_GATE_REQUIRED, liveShipment false.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: Kapı adı koda bağlı değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 153

- Title: Customer operations
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: customerOrderBridge
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: getOrderHistoryReadiness bridgeEnabled true, realOrdersEnabled false.
- Paths: server/lib/customer/customerOrderBridge.js
- Remaining gap: Hesaba bağlı sipariş HTTP kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 154

- Title: Tracking UI
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Scan-based stub; not GPS
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: trackShipment live false. Yanıtta gps yok.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: Gerçek tarama olayı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 155

- Title: Notifications draft / send blocked
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: communications.js send BLOCKED
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: send WHATSAPP_SEND_DENIED, sent false.
- Paths: server/lib/comms/whatsappSandbox.js
- Remaining gap: Adı geçen gönderim modülü yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 156

- Title: Customer accounts
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: customerAuth login rate limit
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: customer-login penceresi 15 dakika ve en fazla 8.
- Paths: server/lib/customerAuth.js
- Remaining gap: Limitin HTTP  yanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 157

- Title: Returns workflows
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: RMA + ledger
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: startReturn müşteri iadesi ve tedarikçi alacağı false.
- Paths: server/lib/logistics/v5/returnsEngine.js
- Remaining gap: Kapalı bir RMA döngüsü yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 158

- Title: Carrier adapter DHL
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: DHL createLabel HUMAN_GATE_REQUIRED.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: DHL hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 159

- Title: Carrier adapter DPD
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: DPD createLabel HUMAN_GATE_REQUIRED.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: DPD hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 160

- Title: Carrier adapter GLS
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: GLS createLabel HUMAN_GATE_REQUIRED.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: GLS hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 161

- Title: Carrier adapter Hermes
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Hermes createLabel HUMAN_GATE_REQUIRED.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: Hermes hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 162

- Title: Carrier adapter UPS
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Stub
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: UPS createLabel HUMAN_GATE_REQUIRED.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: UPS hesabı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 163

- Title: No real label purchase
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Policy
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: snapshot live false, credentialsStored false.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: Her taşıyıcı için satın alma reddi ayrı test değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 164

- Title: Operational visibility
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Control Center events
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Kontrol merkezi sayfası duruyor.
- Paths: app/admin/control-center/page.tsx
- Remaining gap: Sistem olayı kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 165

- Title: Communications module
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Send always BLOCKED
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Gönderim WHATSAPP_SEND_DENIED.
- Paths: server/lib/comms/whatsappSandbox.js
- Remaining gap: Bütün kanalların tek gönderim kapısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 166

- Title: Customer order bridge
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Existing engine
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Köprü gerçek siparişi kapalı tutuyor.
- Paths: server/lib/customer/customerOrderBridge.js
- Remaining gap: Köprüden ticari sipariş oluşturulmadı ve oluşturulmayacak.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 167

- Title: Scan-based tracking honesty
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: carriers note not live GPS
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: IN_TRANSIT izlemesi live false ve gps içermiyor.
- Paths: server/lib/logistics/carrierContract.js
- Remaining gap: Canlı konum iddiası yok, tarama kaynağı da yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 168

- Title: Human Approval Center
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: controlCenter delegates to pusat.approval
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 25 Kasım 2026 06:41 Europe/Berlin. `fourLocalConclusions.test.mjs`. İki tablo birbirinin kimliğini taşımaz. Ajan ikisinde de karar veremez.
- Paths: server/lib/controlCenter.js
- Remaining gap: Tek onay merkezine devir yok. Birleştirme işi olarak açık değildir.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 169

- Title: Exception handling
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Pusat exceptions
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `localOpenGaps.test.mjs`. `CAPTURE_PAYMENT` dönüşü `PERMISSION_DENIED` ve `retryable: false`. `capturePayment` `PAYMENT_NOT_LIVE`.
- Paths: server/lib/pusat/runtime.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 170

- Title: Approval policies
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: TTL, risk, requiredApprover
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Kuyruk expires_at geçince EXPIRED dönüyor. createApproval riskLevel alıyor.
- Paths: server/lib/pusat/durableTaskQueue.js
- Remaining gap: Politika adı geçen üç alanın hepsi tek kayıtta değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 171

- Title: Approver identity required
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: Empty decidedBy rejected on approve
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: Boş ve boşluk decidedBy null döndü, durum PENDING kaldı. operator@example.test onayı APPROVED.
- Paths: server/lib/controlCenter.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 172

- Title: Financial-impact recorded
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: financialImpact on metadata
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. financialImpact.realMoneyMovement false ve amount null. İstemci tutarı silindi.
- Paths: server/lib/approvalBinding.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 173

- Title: Action input hashes
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: hashInput bind
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. hashInput onay alanlarından üretildi. assertBound eşleşti.
- Paths: server/lib/approvalBinding.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 174

- Title: Approval expiration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: expireDue
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Süresi geçen onay EXPIRED. expireDue adında fonksiyon yok.
- Paths: server/lib/pusat/durableTaskQueue.js
- Remaining gap: İki onay yolunun süresi ortak değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 175

- Title: Replay protection
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Second decide duplicate
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: İkinci decideApproval null döndü. İlk APPROVED durumu durdu.
- Paths: server/lib/controlCenter.js
- Remaining gap: Çift karar veri yazmıyor, kod sözleşmesi ayrı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 176

- Title: Audit trails
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: controlCenter.recordSystemEvent
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. `core_system_events` satırı `approval.created`, kaynak onay kimliği ve özet.
- Paths: server/lib/controlCenter.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 177

- Title: Controlled execution
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: assertBound before execute
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: PENDING olmayan kayıt tekrar yazılmıyor.
- Paths: server/lib/controlCenter.js
- Remaining gap: Yürütmeden önce hash bağı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 178

- Title: AI cannot self-approve
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: requestingAgent match rejected
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 24 Kasım 2026 12:30 Europe/Berlin. `pricing_ai` düşük riski `WAITING_APPROVAL`. Karar veren ajan `PERMISSION_DENIED` yolunda kalır.
- Paths: server/lib/pusat/humanApproval.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 179

- Title: Pending-action list
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: listApprovals PENDING
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: listApprovals PENDING, onaydan sonra bu kaydı döndürmedi.
- Paths: server/lib/controlCenter.js
- Remaining gap: Yönetici arayüzü doğrulanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 180

- Title: Revalidate before execute
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: assertBound hash check
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. Hash uyuşmazlığında INPUT_HASH_MISMATCH. Kuyruğa iş yazılmadı.
- Paths: server/lib/controlCenterJobAdmission.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 181

- Title: Control Center = Pusat approval
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No unbound insert path
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: createApproval doğrudan PENDING satırı ekliyor.
- Paths: server/lib/controlCenter.js
- Remaining gap: Tek yazım yolu kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 182

- Title: High-impact gated actions catalog
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Sales, SoT, live pay, PO, listing, ship, deploy
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: RISK düzeyi createApproval içine geçiyor. Satış kapalı kaldı.
- Paths: server/core/constants.js
- Remaining gap: Yüksek etkili eylem listesi bu turda yürütülmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 183

- Title: Structured logs
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: securityLog + correlation
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. Aynı olayda `requestId` ve `correlationId`.
- Paths: server/lib/securityLog.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 184

- Title: Metrics
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Limited local counters
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: getOperationalMetrics diagnosticOnly true. Bu turda çalıştırılmadı.
- Paths: server/lib/operations/operationalMetrics.js
- Remaining gap: Sayaçlar okunmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 185

- Title: Alerting
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Not a live pager
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: esatBey.test.mjs 5/5, 11:00 Europe/Berlin. soleDefense false.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Nöbetçi bildirim yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 186

- Title: Backup
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: scripts/backup-db.mjs
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Betik duruyor. Çalıştırılmadı.
- Paths: scripts/backup-db.mjs
- Remaining gap: Veritabanı kopyalanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 187

- Title: Restore
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: restore-db.mjs --dry-run
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: Geçici dosyada --dry-run çıkış 0. Hedef yazılmadı. 11:00 Europe/Berlin.
- Paths: scripts/restore-db.mjs
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 188

- Title: Persistence design
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Intended durable disk not /tmp
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Vitest yolu geçici dizinde. Varsayılan yol server/data/buzzard.db.
- Paths: server/lib/dbPaths.js
- Remaining gap: Tasarlanan disk kanıtı bu başlıkta yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 189

- Title: Recovery
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Local operations pack
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Kuruda geri yükleme hedefi yazmadı.
- Paths: scripts/restore-db.mjs
- Remaining gap: Geri dönüş tatbikatı tek dosyayla sınırlı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 190

- Title: Incident evidence
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Reports in docs/software-completion
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Rapor dizini duruyor.
- Paths: docs/software-completion
- Remaining gap: Olay kanıtı seçilmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 191

- Title: Operational diagnostics
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: provider-diagnostics, health
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. `provider-diagnostics.mjs` `productionReady` false, `network` false, `live` false. `/api/health` `live` false.
- Paths: server/plugins/productionHealthPlugin.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 192

- Title: Correlation IDs
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: X-Request-Id
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:58 Europe/Berlin. `internalSoftwareClosures.test.mjs`. Geçerli `X-Request-Id` yanıtta aynı. `bad id` yerine üretilen kimlik döndü.
- Paths: server/server.js
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 193

- Title: Security event log
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: logSecurityEvent rate limit + guardian
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Hız sınırı olayları pencerede birleştiriliyor. csrf.test.mjs 4/4 geçti.
- Paths: server/lib/securityLog.js
- Remaining gap: Guardian olayı bu turda eşlenmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 194

- Title: Health / software report
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: /api/health/software
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. GET /api/health/software diagnosticOnly true, salesEnabled false, orchestrator false.
- Paths: server/plugins/productionHealthPlugin.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 195

- Title: No /tmp as durable app store
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Policy + dbPaths
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Test süreci geçici sqlite kullanıyor. Uygulama varsayılanı server/data.
- Paths: server/lib/dbPaths.js
- Remaining gap: Bütün yazımlar kalıcı diskte değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 196

- Title: Unit tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: vitest run
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu turda vitest dosyaları geçti. Tam paket koşulmadı.
- Paths: server/__tests__
- Remaining gap: Tek komutta tüm paket yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 197

- Title: Integration tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: software + commerce
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: 4/4 geçti. phase7CaptureRoute 1/1 geçti.
- Paths: server/__tests__/guestCheckoutFailClosed.test.mjs
- Remaining gap: Bütün entegrasyon paketi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 198

- Title: API security tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: fortressAuthz, csrf, cors, guest
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: CSRF 4/4 ve misafir ticaret 4/4 geçti.
- Paths: server/__tests__/csrf.test.mjs
- Remaining gap: Dört güvenlik dosyasının hepsi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 199

- Title: E2E tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Playwright
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Yapılandırma duruyor. Playwright koşulmadı.
- Paths: playwright.config.ts
- Remaining gap: Uçtan uca tur yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 200

- Title: Regression tests
- Status: PARTIAL
- Historical status: UNVERIFIED
- What it asks: Locked manifests on other branches
- Evidence: Commit 6e9d1926 on origin/cursor/software-completion-local-c293 contains server/__tests__/testReliabilityOpsIntegritySoftware.test.mjs and nine other *IntegritySoftware.test.mjs files. This HEAD has none of those files. Phase 31 listed them with git ls-tree and did not execute them.
- Paths: docs/buzzard-237-status-2026-11-23
- Remaining gap: The locked pack was not run against this branch.
- External dependency: The other branch must stay untouched. No merge was made.
- Next action: Run that pack in a disposable worktree before treating regression coverage as verified.

## Item 201

- Title: Load-related safe checks
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: Rate limiter unit
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 2/2 geçti, 11:00 Europe/Berlin. Bellek sınırı ve env seçimi.
- Paths: server/__tests__/rateLimitStore.test.mjs
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 202

- Title: Production build
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: next build isolated
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 25 Kasım 2026 07:00 Europe/Berlin. `npx next build` geçti. 2073 statik sayfa. Satış kapalı.
- Paths: package.json
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 203

- Title: Lint
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: next lint
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 25 Kasım 2026 06:59 Europe/Berlin. `npx next lint` geçti. ESLint uyarısı ve hatası yok.
- Paths: package.json
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 204

- Title: Typecheck
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: tsc --noEmit
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 25 Kasım 2026 06:59 Europe/Berlin. `npx tsc --noEmit` geçti. `e2e/device-regression-locales.spec.ts` ülke adı dizini daraltıldı.
- Paths: package.json
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 205

- Title: Release quality
- Status: UNVERIFIED
- Historical status: UNVERIFIED
- What it asks: CI UNKNOWN for PR head vs local
- Evidence: gh pr checks 515 reported no checks on cursor/237-morning-status-c293. The commit status API for 205accc592eeb809068cb61a242bf6a122da3b5a returned state pending and total_count 0.
- Paths: PR #515
- Remaining gap: This pull request has no CI result to compare with the local tests.
- External dependency: GitHub Actions or another check must run on this head.
- Next action: Add or trigger a check on this branch. Do not treat local tests as CI.

## Item 206

- Title: CSRF and CORS tests
- Status: VERIFIED
- Historical status: VERIFIED
- What it asks: csrf.test.mjs corsOrigins
- Evidence: Phase 31 re-ran the cited local test file on 01 December 2026, 19:53 Europe/Berlin. The assertions that match this item passed. Sales stayed closed. Cited test: 25 Kasım 2026 06:32 Europe/Berlin. `csrf.test.mjs` 4/4. `corsOrigins.test.mjs`: listede olmayan köken ve `null` reddedildi. `null` yalnız listede ise kabul edildi.
- Paths: server/__tests__/csrf.test.mjs
- Remaining gap: None for the cited local criterion. This is not a production launch.
- External dependency: None for the local criterion.
- Next action: Keep the cited test in the next local regression run.

## Item 207

- Title: Finance and idempotency tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: fortressAuthz / dualPayment
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Satış kilitliyken yakalama ve iade HTTP reddi 1/1.
- Paths: server/__tests__/phase7CaptureRoute.test.mjs
- Remaining gap: fortressAuthz dosyası koşulmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 208

- Title: Human approval tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: pusatApprovalExceptions, controlCenter bridge
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Boş onaycı ve ikinci karar 1/1.
- Paths: server/__tests__/items168to182Approvals.test.mjs
- Remaining gap: İstisna paketi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 209

- Title: Authz and IDOR tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: guestCommerceAccess
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Kimliksiz sepet ve ödeme 4/4 kapalı.
- Paths: server/__tests__/guestCheckoutFailClosed.test.mjs
- Remaining gap: Adı geçen dosya bu turda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 210

- Title: Dependency audit
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: npm audit --audit-level=high
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: npm audit --audit-level=high çıkış 0. Yüksek ve kritik 0. Orta 8.
- Paths: package-lock.json
- Remaining gap: Ağaç yüksek eşikte temiz, orta bulgu duruyor.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 211

- Title: Backup/restore tests
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: test:backup-restore dry-run
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Geçici dosyada kuru çalıştırma geçti. npm test:backup-restore depo veritabanını kullanacağı için çalıştırılmadı.
- Paths: scripts/restore-db.mjs
- Remaining gap: Paket betiği bu turda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 212

- Title: CI evidence
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: PR #430 checks
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: quality, e2e-storefront ve e2e-admin SUCCESS. İstek OPEN.
- Paths: PR #430
- Remaining gap: Tarihsel kontrol bu başlığa ait değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 213

- Title: Production environment configuration
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Cannot change production env
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Üretim ortamı bu turda değiştirilmedi.
- Paths: server/server.js
- Remaining gap: Üretim env yazma yasağının testi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 214

- Title: Deployment preparation
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Scripts exist; no deploy
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Betikler duruyor. Dağıtım yapılmadı.
- Paths: scripts/production-safety.mjs
- Remaining gap: Dağıtım provası yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 215

- Title: External integrations inventory
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: externalIntegrations.js
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. inventory live false. Her satır live false.
- Paths: server/lib/externalIntegrations.js
- Remaining gap: Canlı hesap bağlanmadı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 216

- Title: Secrets handling
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: No secrets in git
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu kayıtlara gizli değer yazılmadı.
- Paths: server/lib/jwtSecret.js
- Remaining gap: Depo taraması tamamlanmadı.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 217

- Title: Monitoring
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Local health only
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Yerel sağlık uçları duruyor.
- Paths: server/plugins/productionHealthPlugin.js
- Remaining gap: İzleme servisi yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 218

- Title: Commercial readiness
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Sales off is truthful catalog mode
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: isSalesEnabled false. phase7 yakalama reddedildi.
- Paths: server/lib/salesMode.js
- Remaining gap: Katalog modunun bütün yüzeyleri yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 219

- Title: Launch controls
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: goLiveApproval
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: PRODUCTION_SAFETY_LOCK true. Onay çağrılmadı.
- Paths: server/lib/commerce/goLiveApproval.js
- Remaining gap: Canlıya alma kararı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 220

- Title: Render persistence
- Status: UNVERIFIED
- Historical status: UNVERIFIED
- What it asks: Prior proof branch; this HEAD UNKNOWN
- Evidence: render.yaml declares a disk path /var/data. /var/data is absent on this machine. Phase 31 did not open the Render dashboard and did not call the Render API.
- Paths: server/lib/dbPaths.js
- Remaining gap: No live disk proof exists for this HEAD.
- External dependency: Render service buzzard-api and its disk.
- Next action: Read the live health path from an authorised Render session. Do not deploy from this audit.

## Item 221

- Title: DNS and access policy
- Status: UNVERIFIED
- Historical status: UNVERIFIED
- What it asks: No live DNS change
- Evidence: A public resolver read, not a provider login, returned NS ns1022.ui-dns.com, ns1061.ui-dns.org, ns1112.ui-dns.de and ns1083.ui-dns.biz, and A 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. No AAAA record was returned. This audit changed no DNS record.
- Paths: scripts/production-safety.mjs
- Remaining gap: The public addresses were not compared with an authorised DNS policy.
- External dependency: The DNS account for buzzard24.de.
- Next action: Compare these public records with the authorised zone. Do not change the zone from this audit.

## Item 222

- Title: Go-live verify script
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: verify-go-live.mjs
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Betik duruyor. Çalıştırılmadı.
- Paths: scripts/verify-go-live.mjs
- Remaining gap: Doğrulama çıktısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 223

- Title: Provider diagnostics
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: provider-diagnostics.mjs
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 11:21 Europe/Berlin. Betik çıkış 0. salesEnabled false, network false, live false.
- Paths: scripts/provider-diagnostics.mjs
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 224

- Title: Production safety script
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: production-safety.mjs
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Betik satışın kapalı kalmasını arıyor. API ayakta olmadığı için çalıştırılmadı.
- Paths: scripts/production-safety.mjs
- Remaining gap: Betiğin kendi çıktısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 225

- Title: First real customer order
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Irreversible
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Satış kapalı. Gerçek müşteri siparişi yazılmadı.
- Paths: server/lib/salesMode.js
- Remaining gap: İlk gerçek sipariş yok ve açılmayacak.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 226

- Title: Merge and production deploy
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Forbidden without human
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Bu turda birleştirme yapılmadı.
- Paths: PR #515
- Remaining gap: İnsan onayı olmadan birleştirme kanıtı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 227

- Title: Threat detection (safe)
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Guardian DANGEROUS_PATTERN
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: esatBey 5/5. Ağ çağrısı yok.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Tehdit nöbeti yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 228

- Title: Authorization enforcement (Guardian)
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: aiCanExecute
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: aiCanExecute ai.read ile ai.execute için false, aynı izinle true.
- Paths: server/lib/rbac.js
- Remaining gap: Guardian reddi bu fonksiyonda değil.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 229

- Title: Anomaly detection
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Rate + dangerous pattern
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: scanText parola dökümü ipucunda safe false. Hız sınırı ayrı testte geçti.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Satın alma ve havale kalıbı bu turda yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 230

- Title: Security telemetry
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: guardian.deny events
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Esat olay kaydı tutuyor.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Olay adı eşleşmedi.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 231

- Title: Containment safeguards
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Deny/fail-closed only; no autonomous destructive containment
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Kilitliyken yakalama reddedildi. Yıkıcı kapatma yok.
- Paths: server/__tests__/phase7CaptureRoute.test.mjs
- Remaining gap: Bütün kapsama yolları yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 232

- Title: Auditability
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: guardian.allow/deny system events
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: recordSystemEvent onayda çağrılıyor.
- Paths: server/lib/controlCenter.js
- Remaining gap: Guardian denetim adı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 233

- Title: Agent isolation
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Tool allow-list + identity required
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: İzin listesi eşleşmezse false.
- Paths: server/lib/rbac.js
- Remaining gap: Araç kimliği ayrıca yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 234

- Title: Incident response playbooks
- Status: PARTIAL
- Historical status: PARTIAL
- What it asks: Docs + deny path
- Evidence: Code or a partial test is recorded. Phase 31 did not promote it. Earlier note: Red yolu testte geçti.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Rehber bağlantısı yok.
- External dependency: None recorded as an external account for this item.
- Next action: Close the named gap locally. Do not open sales to do it.

## Item 235

- Title: Secret scanning in Guardian
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: scanSecrets
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 24 Kasım 2026 12:30 Europe/Berlin. `scanSecrets("aws_secret_access_key")` `allowed: false`.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 236

- Title: Dangerous pattern block
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: purchase/refund/wire/drop table
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 24 Kasım 2026 12:30 Europe/Berlin. `drop table`, `wire transfer`, `purchase order` ve `issue refund` `allowed: false` ve `hold: true`.
- Paths: server/lib/security/phase17Evidence.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.

## Item 237

- Title: Guardian evaluation fail-closed
- Status: PARTIAL
- Historical status: VERIFIED
- What it asks: evaluate() catches and denies
- Evidence: Historical record said verified. Phase 31 did not re-execute that evidence. Earlier note: 24 Kasım 2026 12:30 Europe/Berlin. `evaluate` tarayıcıyı çağırır. Tarayıcı fırlatırsa dönüş `EVALUATE_FAILED`, `allowed: false`.
- Paths: server/lib/security/esatBey.js
- Remaining gap: Ölçüt karşılandı. Phase 31 does not carry the earlier pass forward.
- External dependency: None beyond the named local command.
- Next action: Re-run the named check locally before calling this item verified.
