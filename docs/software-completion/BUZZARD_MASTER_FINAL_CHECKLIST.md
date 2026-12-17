# Buzzard ana kontrol listesi

Denetim zamanı: 13.12.2026, 16:20 (Europe/Berlin).
Bu dosya bir denetim ve sıralama kaydıdır. Yeni özellik içermez.

## Kaynaklar

| Katman | Konum | Anlamı |
|---|---|---|
| Canlı git | `main` @ `ca1a34b6` | Render API bu dalı izler. Satış kapalı. |
| Yerel yazılım dalı | `cursor/internal-software-completion-c293` @ `682e3a5c` | PR #529. Taban `cursor/b2b-supplier-discovery-c293`, `main` değil. |
| Açık PR’ler | #525–#530 | Hepsi açık, birleşmemiş, `mergeable: true`. |
| İş gücü kayıtları | `save-full-worktree-c293` | Sekiz gün programı. Takvim değiştirilmedi. |

Bu denetim test paketini yeniden çalıştırmadı. “TESTED” yalnız bu turda yeniden koşulan iş için kullanılır. Önceki yerel koşular kanıt olarak tarihleriyle yazılır ve taze CI sayılmaz.

GitHub birleşik durum, `682e3a5c` için `pending` ve 0 durum. PR #529 başı için yeşil CI bu turda görülmedi.

Sekiz gün programının bitişi `2026-12-15T19:58:00.000Z` (15.12.2026, 20:58 Europe/Berlin). Program tamamlandı ilan edilmez. Gün 8 kaydı bu dosyada açılmaz. `programDay()` bu saatte 6 döner.

## PR durumu

| PR | Baş | Taban | İçerik | Birleşme |
|---|---|---|---|---|
| #525 | `282e3315` | `main` | Vitrin: mobil ray, çerez, `/ar/` RTL, arama, stok metni | Açık |
| #526 | `3ed5c4f7` | `main` | Sorgu bağlantısı, statik katalog yedekleri, kilitliyken sepet | Açık |
| #527 | `e2872323` | `main` | Ödeme oturumu kilidi, üretimde sıfırlama jetonu gizli, bilinmeyen ülke vergisi | Açık |
| #528 | `9825c225` | `main` | Intelligence, orchestrator, guardian `autoDeployTrigger: off` | Açık. Blueprint uygulanırsa üç servis bir kez yeniden başlayabilir. |
| #529 | `682e3a5c` | `b2b-supplier-discovery` | 30 dil, iletişim tuzağı, webhook imzası, oran sınırı, taşıyıcı kilidi, izole Playwright | Açık. `main` değil. |
| #530 | `7f890633` | `main` | Yalnız #525 ve #526 | Açık. #527 ve #528 yok. |

Canlı `main` blueprint’inde intelligence, orchestrator ve guardian hâlâ `autoDeployTrigger: commit`. `off` değeri #528 ve #529 dosyalarında durur, Render’a uygulanmamıştır.

Kayıtlı yerel koşu, PR #529 gövdesi, kod `0137b9b7`, 13.12.2026: `tsc` 0, production build 2067/2067, Vitest 61 dosya / 574 geçti, `node --test` parça 24 ve 27–35 / 221 geçti, güvenlik kontrolü 0 ve iki `npm audit` uyarısı, geçici SQLite yedek sha256 `2c08fd5d570af6137a450be43c6019b2bc4dc48c3ae0655f3f0e6a7cd4a4ae73`. Bu koşu bu denetimde tekrarlanmadı.

---

## Bölüm 1 — Yazılım ve altyapı

### SW-01

- ID: SW-01
- SİSTEM: Frontend ve backend
- GÖREV: Katalog vitrini ve API’nin satış kapalı çalışması
- MEVCUT DURUM: PARTIAL
- KANIT: `app/`, `server/server.js`, `lib/shop/mode.ts` katalog modu. `render.yaml` API `buzzard-api`, sağlık `/api/health`. Tarihli yerel build ve Playwright #529 gövdesinde. Bu turda yeniden koşulmadı. Canlı kod `ca1a34b6`.
- EKSİK İŞ: #525–#530 birleşme sırası. Canlıya alma #528 kopyasından sonra.
- SORUMLU: Cursor kod sırası. Süleyman Bey birleşme ve dağıtım kararı.
- BAĞIMLILIK: DB-01, DB-02, PR-528
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Seçilen dal `main` dışında doğrulanır, üç canlı kopya alınır, sonra API dağıtılır. Satış 0 kalır.
- İNSAN ONAYI GEREKİYOR MU: Evet, dağıtım.

### SW-02

- ID: SW-02
- SİSTEM: Satış kilidi
- GÖREV: Ticari yazma yollarını kapalı tutmak
- MEVCUT DURUM: VERIFIED
- KANIT: `server/lib/commerce/goLiveApproval.js` `PRODUCTION_SAFETY_LOCK = true`. `salesSafetyGate.js` P0 bayrakları. `isSalesEnabled()` ortam ve kapı birlikte ister. `render.yaml` satış 0.
- EKSİK İŞ: Yok. Kilit açılmaz.
- SORUMLU: Kod kilidi durur. Açma kararı Süleyman Bey ve hukuk.
- BAĞIMLILIK: PAY-01, LOG-01, SEC-12
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Kilit, ödeme, tedarikçi, iade ve takip canlı bayrakları ile hukuk onayı birlikte gelmeden satış 1 olmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet, açmak için.

### SW-03

- ID: SW-03
- SİSTEM: Product Engine
- GÖREV: PIM ürün çekirdeği
- MEVCUT DURUM: CODE_READY
- KANIT: `server/lib/pim/productCore.js`, `productionSafetyGate.js`. Testler `part6Foundation`, `part15ProductCatalog`, `pimCatalogFoundation`.
- EKSİK İŞ: Canlı tedarikçi beslemesi yok. Satışa yayın yok.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-02, LOG-08
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Ürün kaydı testte geçer ve canlı yayın satış kilidine bağlı kalır.
- İNSAN ONAYI GEREKİYOR MU: Canlı katalog yazımı için evet.

### SW-04

- ID: SW-04
- SİSTEM: Order Engine
- GÖREV: Sipariş ve ödeme niyeti
- MEVCUT DURUM: CODE_READY
- KANIT: `orderService.js` satış 0 iken ticari sipariş bloklar. `part8Foundation.test.mjs`. Ödeme `paymentService.js` mock, `capturePayment` `PAYMENT_NOT_LIVE`.
- EKSİK İŞ: Gerçek tahsilat ve canlı sipariş yok.
- SORUMLU: Cursor kod. Süleyman Bey ödeme hesabı.
- BAĞIMLILIK: PAY-01, SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Satış kapalıyken sipariş oluşmaz. Satış açıkken bile canlı tahsilat ayrı bayrak ister.
- İNSAN ONAYI GEREKİYOR MU: Evet, canlı sipariş.

### SW-05

- ID: SW-05
- SİSTEM: Inventory Engine
- GÖREV: Stok durumu ve satın alma
- MEVCUT DURUM: CODE_READY
- KANIT: `stockEngine.js`, `stockBuyGate.js` kuru çalışma `APPROVED_DRY_RUN`. `part17OperationsReadiness.test.mjs`.
- EKSİK İŞ: Canlı stok kaynağı yok. AI stok satın alamaz.
- SORUMLU: Cursor
- BAĞIMLILIK: LOG-08, SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Müşteri siparişi olmadan tedarikçi satın alımı gönderilmez.
- İNSAN ONAYI GEREKİYOR MU: Evet, gerçek alım.

### SW-06

- ID: SW-06
- SİSTEM: Customer Engine
- GÖREV: Hesap, sipariş köprüsü, gizlilik isteği
- MEVCUT DURUM: PARTIAL
- KANIT: `server/lib/customer/*`, `customerAccountPlugin.js`, `part19CustomerExperienceReadiness.test.mjs`. Silme `PENDING_HUMAN_REVIEW`, `deletionIsFlagOnly: true`.
- EKSİK İŞ: Otomatik silme yok. Canlı hesap bu denetimde açılmadı.
- SORUMLU: Cursor kod. İnsan silme onayı.
- BAĞIMLILIK: SEC-07
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Dışa aktarma çalışır. Silme insan onayından önce veri silmez.
- İNSAN ONAYI GEREKİYOR MU: Evet, silme.

### SW-07

- ID: SW-07
- SİSTEM: Market Engine
- GÖREV: Ülke, para ve pazaryeri kanalı
- MEVCUT DURUM: PARTIAL
- KANIT: `data/buzzard_europe_countries.json` 42 satır, `lib/market/countries.ts` AR’yi yalnız dil sayar, 41 teslimat pazarı. `marketplaceConnectorRegistry.js` 11 kanal, `anyLive: false`.
- EKSİK İŞ: 35 pazar listesi bu dalda ayrı bir sayaç olarak yok. 70–100 kanal canlı değil.
- SORUMLU: Cursor
- BAĞIMLILIK: LNG-04, OPS-02
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Her açık pazar için ülke, para, KDV ve kargo aynı tabloda ve `live: false` kalkmadan önce hesap vardır.
- İNSAN ONAYI GEREKİYOR MU: Evet, pazar açılışı.

### SW-08

- ID: SW-08
- SİSTEM: Pricing Engine
- GÖREV: Satış fiyatı ve KDV anlık görüntüsü
- MEVCUT DURUM: CODE_READY
- KANIT: `priceEngine.js` otomatik yayın yok. `pricingIntegration.js` `written: false`. `batch18PriceModel`, `batch19OfferSchema`.
- EKSİK İŞ: Yasal KDV onayı. Canlı fiyat yazımı yok.
- SORUMLU: Cursor. Mali müşavir oranlar.
- BAĞIMLILIK: PAY-06
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Bilinmeyen ülke fiyatı tahsil edilmez.
- İNSAN ONAYI GEREKİYOR MU: Evet, vergi.

### SW-09

- ID: SW-09
- SİSTEM: Supplier Integration Engine
- GÖREV: API, XML, CSV, TecDoc
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `realSupplierConnector.js` kuru çalışma. `supplierSafetyGate.js` `canConnectLive: false`. `baseAdapter.submitOrder` tedarikçi siparişini kapatır. TecDoc `tecdocSandboxService.js` `live: false`, `mock: true`. Inter Cars yalnız `docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json`.
- EKSİK İŞ: Hesap, sözleşme, anahtar. Inter Cars adaptörü yok.
- SORUMLU: Süleyman Bey hesap. Cursor adaptör, hesap geldikten sonra.
- BAĞIMLILIK: SW-02, SW-05
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Canlı çağrı yokken `canConnectLive` false kalır. Müşteri siparişi olmadan satın alma gitmez.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SW-10

- ID: SW-10
- SİSTEM: Search ve Category Engine
- GÖREV: Katalog arama ve kategori
- MEVCUT DURUM: CODE_READY
- KANIT: `categoryEngine.js`, `storefrontSearchService.js` `catalogMode`. Testler `part6`, `part18`, `categoryVisibility`. #525 arama `bremse` iddiası o PR’da, bu dalda yeniden koşulmadı.
- EKSİK İŞ: Canlı stok sayısı gösterilmez. TecDoc uyumu canlı değil.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-03
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Boş PIM sonucu statik kataloğa düşer. Uydurma stok yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Hayır, katalog modunda.

### SW-11

- ID: SW-11
- SİSTEM: AI Orchestrator
- GÖREV: Görev kuyruğu ve dış orkestratör
- MEVCUT DURUM: PARTIAL
- KANIT: `server/lib/aiOrchestrator.js` `processTask`. Kritik iş `WAITING_APPROVAL`. `getOrchestratorStatus()` URL yoksa `configured: false`. Test `aiOrchestrator.test.mjs` yalnız yetki. Servis `buzzard-orchestrator`, DB `/tmp/buzzard_orchestrator.db`.
- EKSİK İŞ: Kalıcı disk. URL ve model anahtarı. Uçtan uca görev kanıtı yok.
- SORUMLU: Cursor kod. Süleyman Bey Render diski.
- BAĞIMLILIK: DB-03, SW-12
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Orkestratör kalıcı diskte geri yüklenmiş olur. AI kendi onayını yazamaz.
- İNSAN ONAYI GEREKİYOR MU: Evet, kritik görev.

### SW-12

- ID: SW-12
- SİSTEM: Human Approval Center
- GÖREV: İnsan onay kaydı
- MEVCUT DURUM: CODE_READY
- KANIT: `controlCenter.js` `createApproval`, `decideApproval`, `approvalActorType`. `ai_agent` rolü HTTP kararında `AI_SELF_APPROVAL_DENIED` alır. `server/__tests__/sw12ApprovalGate.test.mjs`.
- EKSİK İŞ: Canlı insan kararı. Satış açılmaz.
- SORUMLU: Cursor test. İnsan karar.
- BAĞIMLILIK: SW-11
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: AI `decideApproval` ile kendi kritik işini kapatamaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SW-13

- ID: SW-13
- SİSTEM: Task Orchestrator
- GÖREV: `core_ai_tasks` iç durumu
- MEVCUT DURUM: CODE_READY
- KANIT: `server/__tests__/sw13sw15Orchestrator.test.mjs`. Kritik görev `WAITING_APPROVAL` kalır. Yetkisiz görev `FAILED` olur ve eskalasyon `OPEN` kalır. Sağlayıcı `stub` iken dış çağrı yoktur.
- EKSİK İŞ: Canlı model hesabı. Bu test onu açmaz.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-11, DB-03
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Görev ya insan onayında bekler ya da güvenli yerel işte kalır.
- İNSAN ONAYI GEREKİYOR MU: Kritik işte evet.

### SW-14

- ID: SW-14
- SİSTEM: Central Memory
- GÖREV: Kanıtlı bilgi deposu
- MEVCUT DURUM: PARTIAL
- KANIT: Python `intelligence/buzzard_ai_guardian_max.py` `KnowledgeBase`. Node yalnız `guardianBridge.js`. `server/__tests__` içinde bellek testi yok. Guardian DB `/tmp/buzzard_guardian.sqlite3`.
- EKSİK İŞ: API ile Guardian arasında kalıcı, testli köprü.
- SORUMLU: Cursor. Süleyman Bey disk.
- BAĞIMLILIK: DB-04
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Bellek kaydı yeniden başlatmada durur ve test bunu gösterir.
- İNSAN ONAYI GEREKİYOR MU: Hayır, taslak bellek için.

### SW-15

- ID: SW-15
- SİSTEM: Exception Management
- GÖREV: Eskalasyon
- MEVCUT DURUM: CODE_READY
- KANIT: `server/__tests__/sw13sw15Orchestrator.test.mjs`. Kritik hata `core_escalations` içine `OPEN` yazılır. Kapatma fonksiyonu yoktur.
- EKSİK İŞ: Operasyon sahibi. Kuyruk insan kapanışı bekler.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-12
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Kritik hata kayıt olur ve insan kuyruğuna düşer.
- İNSAN ONAYI GEREKİYOR MU: Evet, kapanış.

### SW-16

- ID: SW-16
- SİSTEM: Reporting ve Analytics
- GÖREV: Finans ve olay özeti
- MEVCUT DURUM: PARTIAL
- KANIT: `analyticsEngine.js` `computeFinanceAnalytics`. `analyticsDashboard.js`. Ayrı birim testi yok. Gelir, gerçek tahsilat yokken anlamlı değil.
- EKSİK İŞ: Vergi rezervi ve pazaryeri komisyonu bu motorda yok.
- SORUMLU: Cursor
- BAĞIMLILIK: PAY-08, PAY-09
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Rapor dipnotu tahmini veriyi canlı ciro diye göstermez.
- İNSAN ONAYI GEREKİYOR MU: Mali raporda evet.

---

## Bölüm 2 — Güvenlik ve hukuk

### SEC-01

- ID: SEC-01
- SİSTEM: Esat Bey
- GÖREV: Savunma izleme
- MEVCUT DURUM: PARTIAL
- KANIT: `intelligence/buzzard_ai_complete/agents/esat_bey/agent.py` `scan_text`, `inspect`. Node `server/` içinde `esat` çağrısı yok. İş gücü `permissionEngine.js` `SECURITY_POLICY_CHANGE` Esat için kapalı.
- EKSİK İŞ: API isteklerini kesen katman değil. Saldırı aracı değil.
- SORUMLU: Cursor köprü, istenirse. Esat politika değiştiremez.
- BAĞIMLILIK: SW-11
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Olay kaydı oluşur. Esat satış, ödeme ve politika kilidini açamaz.
- İNSAN ONAYI GEREKİYOR MU: Politika değişiminde evet.

### SEC-02

- ID: SEC-02
- SİSTEM: Authentication ve authorization
- GÖREV: Yönetici, müşteri, servis, AI bölgeleri
- MEVCUT DURUM: CODE_READY
- KANIT: `server/core/auth/index.js`, `server/lib/rbac.js`, `routePermissions.js`, `globalAuthMiddleware.js`.
- EKSİK İŞ: Üretim parolaları ve 2FA hesapları bu denetimde açılmadı.
- SORUMLU: Süleyman Bey hesap. Cursor kod.
- BAĞIMLILIK: SEC-03
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Yönetici yolu oturumsuz 401. Müşteri jetonu yönetici rolü taşımaz.
- İNSAN ONAYI GEREKİYOR MU: Evet, üretim hesapları.

### SEC-03

- ID: SEC-03
- SİSTEM: Admin erişimi
- GÖREV: Oturum ve 2FA
- MEVCUT DURUM: CODE_READY
- KANIT: `server/lib/auth.js`, `adminTwoFactor.js`, `app/admin/layout.tsx` yönlendirme `/admin/login/`.
- EKSİK İŞ: Canlı yönetici oturumu bu turda açılmadı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SEC-02
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: 2FA açık yönetici, paylaşılan parola yok.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-04

- ID: SEC-04
- SİSTEM: CSRF
- GÖREV: Çerez ve başlık eşlemesi
- MEVCUT DURUM: PARTIAL
- KANIT: `server/lib/csrf.js` yalnız `BUZZARD_CSRF_ENFORCE=1` iken zorunlu. `securityAudit.js` aksi halde `csrf_not_enforced`. Bearer yönetici muaf.
- EKSİK İŞ: Üretimde zorunlu kılmak ve testi.
- SORUMLU: Cursor
- BAĞIMLILIK: SEC-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Üretimde durum değiştiren çerez istekleri jetonsuz 403.
- İNSAN ONAYI GEREKİYOR MU: Hayır.

### SEC-05

- ID: SEC-05
- SİSTEM: CORS
- GÖREV: Kaynak allowlist
- MEVCUT DURUM: VERIFIED
- KANIT: `server/server.js` `getAllowedOrigins`. Varsayılanlar localhost, `buzzard24.de`. Ek kaynak `BUZZARD_CORS_ORIGINS`.
- EKSİK İŞ: Yeni vitrin kökeni eklenirse liste güncellenir.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-01
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Bilinmeyen köken yazma isteği reddedilir.
- İNSAN ONAYI GEREKİYOR MU: Hayır.

### SEC-06

- ID: SEC-06
- SİSTEM: Rate limiting ve Redis
- GÖREV: Başarısız depoda kapatma
- MEVCUT DURUM: PARTIAL
- KANIT: `rateLimitStore.js` `takeSlot` depo `null` ise `store_unavailable` ve sınırlar. Redis `live: false`, `FILE_ENFORCED`. Anahtarlar `UPSTASH_REDIS_REST_*` blueprint’te `sync: false`. `BUZZARD_RATE_LIMIT_DISABLED=1` üretim doğrulamasında hata.
- EKSİK İŞ: Upstash hesabı ve canlı Redis kanıtı. Bellek sayacı yeniden başlatmada sıfırlanır.
- SORUMLU: Süleyman Bey Upstash. Cursor kod hazır.
- BAĞIMLILIK: Yok
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Redis yokken limit kapanır ve `live: false` kalır. Anahtar varken dosya yedeği durur.
- İNSAN ONAYI GEREKİYOR MU: Evet, hesap.

### SEC-07

- ID: SEC-07
- SİSTEM: GDPR erişim ve silme
- GÖREV: Dışa aktarma ve silme isteği
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `GET /api/account/export`. `POST /api/account/deletion-request`. `customerPrivacyReadiness.js` `autoErasurePipeline: false`. Python `gdpr_governance.py` Node silmeye bağlı değil.
- EKSİK İŞ: Hukuk metni, saklama süresi, gerçek silme prosedürü.
- SORUMLU: Hukuk. Cursor ancak onaydan sonra silme işi.
- BAĞIMLILIK: SEC-13
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: İnsan onayı olmadan kayıt silinmez. Onaylı silme testte kanıtlanır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-08

- ID: SEC-08
- SİSTEM: Resmî makam talepleri
- GÖREV: Talep kaydı, veri vermeme
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `server/lib/compliance/authorityRequest.js` `submitAuthorityRequest` → `LEGAL_REVIEW_REQUIRED`, `dataReleased: false`. HTTP rotası yok.
- EKSİK İŞ: Hukuk prosedürü ve yetkili operatör ekranı.
- SORUMLU: Hukuk ve Süleyman Bey
- BAĞIMLILIK: SEC-07
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Veri, hukuk kararı yazılmadan çıkmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-09

- ID: SEC-09
- SİSTEM: AB ülkeleri arası veri aktarımı
- GÖREV: Aktarım kararı
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `assessEuTransfer` `allowed: false`, `liveTransfer: false`.
- EKSİK İŞ: Hukuk değerlendirmesi. Aktarım açılmaz.
- SORUMLU: Hukuk
- BAĞIMLILIK: SEC-08
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: `liveTransfer` hukuk yazısı olmadan false kalır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-10

- ID: SEC-10
- SİSTEM: Küresel yaptırım kontrolleri
- GÖREV: Tarama
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `sanctionsAdapter.js` `screen` her zaman `clear: false`, `liveLists: false`. HTTP rotası yok.
- EKSİK İŞ: Lisanslı liste sağlayıcısı ve hukuk eşiği.
- SORUMLU: Hukuk ve Süleyman Bey
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Canlı liste yokken sonuç CLEAR yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-11

- ID: SEC-11
- SİSTEM: Gümrük AI
- GÖREV: GTIP ipucu
- MEVCUT DURUM: HUMAN_APPROVAL_REQUIRED
- KANIT: `customsAi.js` `assessCustoms` `review_required: true`. Metin hukuki tavsiye değil. `POST /api/admin/p1/ai/customs-assess`.
- EKSİK İŞ: Gümrük müşaviri onayı. AI kendi GTIP’sini kesinleştiremez.
- SORUMLU: Gümrük müşaviri. Cursor yalnız taslak.
- BAĞIMLILIK: SW-12
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Her sonuç insan incelemesinde kalır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### SEC-12

- ID: SEC-12
- SİSTEM: Webhook imzası
- GÖREV: Sağlayıcı imzası, tekrar, satış kilidi
- MEVCUT DURUM: CODE_READY
- KANIT: `webhookFoundation.js` `verifySignature`. HMAC ve Stripe `t=,v1=`, 300 saniye. Eksik imza 401. Satış kapalıyken 403 `webhook_blocked`, `live: false`. Sır `COMMERCE_WEBHOOK_SECRET`.
- EKSİK İŞ: Canlı Stripe ve PayPal sırrı. Bu turda test yeniden koşulmadı. `gapClosure` testi dosyada durur.
- SORUMLU: Cursor. Süleyman Bey sır.
- BAĞIMLILIK: PAY-01, PAY-04
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: İmzasız olay 401. Satış kapalıyken imzalı olay tahsilat yazmaz.
- İNSAN ONAYI GEREKİYOR MU: Canlı sır için evet.

### SEC-13

- ID: SEC-13
- SİSTEM: Saklama ve silme
- GÖREV: Yedek saklama ve kişisel veri
- MEVCUT DURUM: PARTIAL
- KANIT: `backupAutomation.js` varsayılan 14 gün, en az 3 kopya. Müşteri silme otomatik değil (SEC-07).
- EKSİK İŞ: Hukuk saklama çizelgesi.
- SORUMLU: Hukuk süre. Cursor yedek kodu.
- BAĞIMLILIK: DB-01
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Yedek süresi ve kişisel veri süresi ayrı yazılır.
- İNSAN ONAYI GEREKİYOR MU: Evet, süreler.

### SEC-14

- ID: SEC-14
- SİSTEM: AGB, Widerruf, Versand
- GÖREV: Bağlayıcı metin
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `app/agb/page.tsx`, `app/widerruf/page.tsx`, `app/versand/page.tsx` Almanca gövde. `legalNotice.binding` bağlayıcı metnin Almanca olduğunu söyler. Çeviri ACCEPTED değil.
- EKSİK İŞ: Avukat incelemesi. 26 dil bu sayfaların gövdesini değiştirmez.
- SORUMLU: Hukuk
- BAĞIMLILIK: LNG-01
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Avukat metni onaylar. Onaya kadar satış açılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

---

## Bölüm 3 — Ödeme ve finans

### PAY-01

- ID: PAY-01
- SİSTEM: Stripe
- GÖREV: Tahsilat
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `paymentService.js` `StripeProvider.authorize` kapalı, `capturePayment` `PAYMENT_NOT_LIVE`. `commercialIntegrations.js` sır varsa ağa gidebilir. Sırlar blueprint’te `sync: false`. Satış kapısı bunu canlı yapmaz.
- EKSİK İŞ: Stripe hesabı, webhook sırrı, canlı bayrak. Bayraklar bu listede açılmaz.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-02, SEC-12, SEC-14
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Hesap ve hukuk varken bile `BUZZARD_PAYMENT_LIVE` ayrı açılır. Şimdi kapalı.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-02

- ID: PAY-02
- SİSTEM: PayPal
- GÖREV: Tahsilat
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `PayPalProvider` aynı kapalı yakalama. İstemci `lib/payments/providers.ts` mock.
- EKSİK İŞ: PayPal uygulaması ve sözleşme.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: PAY-01
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Canlı sipariş kimliği satış ve ödeme bayrakları olmadan yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-03

- ID: PAY-03
- SİSTEM: Banka entegrasyonu
- GÖREV: SEPA veya havale
- MEVCUT DURUM: NOT_STARTED
- KANIT: İstemci `mockProvider` içinde `sepa` adı var. Sunucuda canlı banka adaptörü yok.
- EKSİK İŞ: Banka sözleşmesi ve adaptör.
- SORUMLU: Süleyman Bey, sonra Cursor
- BAĞIMLILIK: PAY-01
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Mock etiket canlı tahsilat sayılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-04

- ID: PAY-04
- SİSTEM: Ödeme webhook’ları
- GÖREV: İmza ve mükerrer olay
- MEVCUT DURUM: CODE_READY
- KANIT: SEC-12. `commerce_webhook_events` mükerrer `event_id` 200 `duplicate`.
- EKSİK İŞ: Canlı sağlayıcı olayı.
- SORUMLU: Cursor kod. Süleyman Bey sır.
- BAĞIMLILIK: PAY-01
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Canlı olay, imza ve satış kapısı birlikte geçmeden ödeme yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet, canlı olay.

### PAY-05

- ID: PAY-05
- SİSTEM: Refund ve iade
- GÖREV: Para iadesi
- MEVCUT DURUM: CODE_READY
- KANIT: `orderService.js` `REFUNDED` için `BUZZARD_REFUND_LIVE=1` ve satış. Aksi `REFUND_NOT_LIVE`. `returnsRma.js` “v2.1 payment execution”. Stripe iade çağrısı yok.
- EKSİK İŞ: Sağlayıcı iade API’si ve muhasebe.
- SORUMLU: Cursor, hesap sonrası. Mali müşavir kayıt.
- BAĞIMLILIK: PAY-01, LOG-06
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: İade bayrağı kapalıyken para hareketi yok.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-06

- ID: PAY-06
- SİSTEM: 27 AB ülkesi KDV
- GÖREV: Standart oran tablosu
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `data/standard-vat.json` 27 üye, Yunanistan `EL`. `taxProvider.js` bilinmeyen ülke `tax_rate_unknown`, `chargeable: false`, `liveService: false`.
- EKSİK İŞ: İndirimli oran, OSS ve mali müşavir onayı. Tablo yazılım kanıtıdır, vergi görüşü değildir.
- SORUMLU: Mali müşavir
- BAĞIMLILIK: SW-08
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Bilinmeyen veya onaylanmamış oran tahsil edilmez.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-07

- ID: PAY-07
- SİSTEM: Ülke bazında vergi
- GÖREV: Teklif anında oran
- MEVCUT DURUM: LEGAL_REVIEW_REQUIRED
- KANIT: `commercialIntegrations.js` dış vergi sağlayıcısı olsa da `chargeable: false`, `NEEDS_LEGAL_REVIEW`. #527 bilinmeyen ülkeyi sessiz %19 yapmaz.
- EKSİK İŞ: Hukuki oran kaynağı.
- SORUMLU: Mali müşavir
- BAĞIMLILIK: PAY-06
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Almanya oranı varsayılan diye başka ülkeye yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-08

- ID: PAY-08
- SİSTEM: Marketplace komisyonları
- GÖREV: Kanal ücreti
- MEVCUT DURUM: NOT_STARTED
- KANIT: `pricingIntegration.quotePrice` girdi olarak `marketplaceFee` alır, `written: false`. 11 kanal `live: false`. Analitik motorda komisyon alanı yok.
- EKSİK İŞ: Sözleşme ücretleri ve yazma kilidi.
- SORUMLU: Süleyman Bey ücret. Cursor hesap.
- BAĞIMLILIK: OPS-03
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Ücret yazısı kanal canlı değilken yayınlanmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-09

- ID: PAY-09
- SİSTEM: Net kâr ve vergi rezervi
- GÖREV: Finans tahmini
- MEVCUT DURUM: PARTIAL
- KANIT: `computeFinanceAnalytics` tahmini brüt kâr ve katkı. Vergi rezervi alanı yok. Python `profitability/engine.py` ayrı ve Node canlı raporuna bağlı değil.
- EKSİK İŞ: Rezerv kuralı ve muhasebe.
- SORUMLU: Mali müşavir. Cursor alan, kural onayından sonra.
- BAĞIMLILIK: PAY-06, PAY-08
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Tahmin, tahsil edilmiş ciro diye sunulmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### PAY-10

- ID: PAY-10
- SİSTEM: Finansal raporlama
- GÖREV: Yönetim özeti
- MEVCUT DURUM: PARTIAL
- KANIT: SW-16. Canlı tahsilat olmadığı için rapor ticari sonuç taşımaz.
- EKSİK İŞ: Muhasebe dışa aktarımı.
- SORUMLU: Mali müşavir
- BAĞIMLILIK: PAY-01
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Rapor kaynağı sipariş defteri veya “tahmin” damgası taşır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

---

## Bölüm 4 — Lojistik ve tedarikçiler

Sınıf kodu her satırda MEVCUT DURUM alanındadır. Müşteri siparişi olmadan satın alma: `orderService.submitSupplierOrder` `supplier_order_blocked`. `createSupplierOrder` satış koruması ve sipariş numarası ister. Canlı tedarikçi gönderimi bu yollarda yok.

### LOG-01

- ID: LOG-01
- SİSTEM: DHL
- GÖREV: Fiyat, takip, etiket
- MEVCUT DURUM: MOCK
- KANIT: `shippingConnectorRegistry.js` `quote` yerel, `live: false`. `track` boş olay. `purchaseLabel` `requestSent: false`, satış kapalıysa `SALES_LOCKED`.
- EKSİK İŞ: DHL hesabı.
- SORUMLU: Süleyman Bey hesap. Cursor çağrıyı hesap ve satıştan sonra bağlar.
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Etiket isteği satış ve hesap olmadan ağdan çıkmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-02

- ID: LOG-02
- SİSTEM: DPD
- GÖREV: Fiyat, takip, etiket
- MEVCUT DURUM: MOCK
- KANIT: LOG-01 ile aynı kayıt fonksiyonu.
- EKSİK İŞ: DPD hesabı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: LOG-01 ile aynı.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-03

- ID: LOG-03
- SİSTEM: GLS
- GÖREV: Fiyat, takip, etiket
- MEVCUT DURUM: MOCK
- KANIT: LOG-01 ile aynı.
- EKSİK İŞ: GLS hesabı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: LOG-01 ile aynı.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-04

- ID: LOG-04
- SİSTEM: UPS
- GÖREV: Fiyat, takip, etiket
- MEVCUT DURUM: MOCK
- KANIT: LOG-01. Yapılandırma `UPS_CLIENT_ID` ve `UPS_CLIENT_SECRET` olsa da `live: false`.
- EKSİK İŞ: UPS hesabı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Anahtar varlığı LIVE yapmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-05

- ID: LOG-05
- SİSTEM: Hermes
- GÖREV: Fiyat, takip, etiket
- MEVCUT DURUM: MOCK
- KANIT: `hermesCarrier` anahtar varsa `CONFIGURED_NOT_LIVE`, yoksa `MOCK`. Etiket yine `requestSent: false`.
- EKSİK İŞ: Hermes hesabı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: LOG-04 ile aynı.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-06

- ID: LOG-06
- SİSTEM: Takip ve iade gönderisi
- GÖREV: Canlı takip numarası ve iade etiketi
- MEVCUT DURUM: MOCK
- KANIT: `track()` taşıyıcı API’si çağırmaz. `fulfillmentPipeline.js` ve `createReturnLabel` `DEMO` numarası. İade isteği satış kapalıyken `return_readiness_only`.
- EKSİK İŞ: Taşıyıcı hesabı ve `BUZZARD_TRACKING_LIVE` / `BUZZARD_RETURN_LIVE`. İkisi de açılmaz.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: LOG-01
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Demo numara müşteriye canlı takip diye gösterilmez.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-07

- ID: LOG-07
- SİSTEM: Tedarikçi API, XML, CSV
- GÖREV: Besleme
- MEVCUT DURUM: CODE_READY
- KANIT: `xmlSupplierAdapter.js`, `localFeedNormalizer.js`, `realSupplierConnector.js`. `REAL_SUPPLIER_LIVE_IMPORT` varsayılan 0. `part23SupplierIntegrationReadiness.test.mjs`.
- EKSİK İŞ: Gerçek dosya veya API hesabı.
- SORUMLU: Süleyman Bey veri. Cursor içe aktarma.
- BAĞIMLILIK: SW-09
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: İçe aktarma kuru çalışmadan canlı yazıma insan kapısıyla geçer.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-08

- ID: LOG-08
- SİSTEM: Inter Cars
- GÖREV: Otomotiv distribütör bağlantısı
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `server/` altında Inter Cars adaptörü yok. Kayıt araştırma JSON’unda `sup-003`.
- EKSİK İŞ: Sözleşme, API ve adaptör.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-09
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Adaptör yokken bağlantı LIVE yazılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-09

- ID: LOG-09
- SİSTEM: TecDoc
- GÖREV: Araç uyumu
- MEVCUT DURUM: MOCK
- KANIT: `tecdocAdapter.js` mock araçlar. `tecdocSandboxService.js` `CONFIGURED_MOCK`. #525 TecDoc’u bağlı diye sunmaz.
- EKSİK İŞ: `TECDOC_API_KEY`, `TECDOC_PROVIDER_ID`.
- SORUMLU: Süleyman Bey lisans. Cursor çağrı.
- BAĞIMLILIK: SW-10
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Anahtar yokken uyum sonucu canlı katalog değildir.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LOG-10

- ID: LOG-10
- SİSTEM: Tarım, traktör, lastik tedarikçileri
- GÖREV: Kategori ve tedarik
- MEVCUT DURUM: NOT_STARTED
- KANIT: `machineryAttributes.js` şema. Lastik örneği `BZ-TIRE-2055516` katalog tohumu. Tedarikçi API’si yok.
- EKSİK İŞ: Tedarikçi seçimi ve hesap.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: LOG-07
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Kategori vitrini, tedarik sözleşmesi sayılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

---

## Bölüm 5 — Diller ve pazarlar

### LNG-01

- ID: LNG-01
- SİSTEM: 30 dil kataloğu
- GÖREV: Arayüz metinleri
- MEVCUT DURUM: HUMAN_APPROVAL_REQUIRED
- KANIT: `lib/i18n/types.ts` 30 kod: de, en, tr, ar, bg, bs, cs, da, el, es, et, fi, fr, hr, hu, it, lt, lv, mk, nl, no, pl, pt, ro, sk, sl, sq, sr, sv, uk. Dosya: 4 TS + 26 JSON = 30. `translate()` eksik anahtarda `…`. `lib/i18n` altında ACCEPTED yok. 1.908 kayıt kuyruğu bu ağaçta yok.
- EKSİK İŞ: İnsan çeviri onayı. Hukuki sayfa gövdeleri Almanca kalır.
- SORUMLU: İnsan çevirmen. Cursor makine metnini ACCEPTED yapmaz.
- BAĞIMLILIK: SEC-14
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Onaylı dil ayrı durum alır. Makine metni onaylı sayılmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LNG-02

- ID: LNG-02
- SİSTEM: RTL Arapça
- GÖREV: `dir=rtl` ve `/ar/`
- MEVCUT DURUM: CODE_READY
- KANIT: `RTL_LOCALES: ["ar"]`. `LocaleProvider` `documentElement.dir`. `e2e/gap-closure.spec.ts` Arapça senaryosu içerir. Bu denetim tarayıcıyı yeniden açmadı.
- EKSİK İŞ: Taze görsel onay.
- SORUMLU: Cursor test, istenirse. Görsel onay ayrı.
- BAĞIMLILIK: UX-02
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: `/ar/` URL’de kalır ve `dir=rtl` olur.
- İNSAN ONAYI GEREKİYOR MU: Görsel imza için evet.

### LNG-03

- ID: LNG-03
- SİSTEM: İş gücü çeviri kapısı
- GÖREV: OPUS-MT ve M2M-100
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `eight-day/program-status.json` `d8-translation-gate` FAILED, `MODEL_NOT_INSTALLED`. `ctranslate2` ve `sentencepiece` yok. Model dizinleri boş. İndirme onayı yok. Malta için onaylı ticari model yok.
- EKSİK İŞ: Onaylı ağırlık ve paket. Sahte çeviri yazılmaz.
- SORUMLU: Süleyman Bey indirme onayı. Cursor onaysız indirmedi.
- BAĞIMLILIK: LNG-01
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Model kurulmadan kapı COMPLETED olmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### LNG-04

- ID: LNG-04
- SİSTEM: Ülke, para, KDV, kargo
- GÖREV: Pazar tabloları
- MEVCUT DURUM: PARTIAL
- KANIT: 41 teslimat pazarı. KDV tablosu 27 AB üyesi. Kargo `data/buzzard_europe_shipping.json` ve `data/buzzard_shipping_rules.json`. Ayrı “35 pazar” sayacı bu dalda yok. 70–100 hedefi 11 sandbox kanal.
- EKSİK İŞ: 27 AB açılışının her biri için hukuk, ödeme ve taşıyıcı. Fazla pazar satırı satış değildir.
- SORUMLU: Cursor tablo. Hukuk ve Süleyman Bey açılış.
- BAĞIMLILIK: PAY-06, LOG-01
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Açık ülke = teslimat + onaylı KDV + kargo hesabı + satış hâlâ kapalı.
- İNSAN ONAYI GEREKİYOR MU: Evet, ülke açılışı.

---

## Bölüm 6 — Kullanıcı deneyimi

Görsel tasarım onayı bu bölümde yoktur. İşlev kanıtı ile karıştırılmaz. `e2e/gap-closure.spec.ts` genişlikleri: 360, 390, 430, 768, 1024, 1280, 1440, 1920. **480 bu listede yok.** 13.12.2026 16:03 ölçümü başka iş ağacında, oturumsuz, satış kapalı, taşma yok: ana sayfa, `/hilfe/`, `/warenkorb/`, `/konto/login/`. Giriş yapılmış hesap kabuğu açılmadı. O ölçüm bu dalın taze testi değildir.

### UX-01

- ID: UX-01
- SİSTEM: Ana sayfa, kategori, arama, ürün
- GÖREV: Katalog gezintisi
- MEVCUT DURUM: PARTIAL
- KANIT: #525 ve #529 tarihli yerel Playwright. Bu turda yeniden açılmadı. Kod `app/[locale]/page.tsx`, kategori ve ürün rotaları.
- EKSİK İŞ: 480 px bu dalın Playwright listesinde. Görsel imza.
- SORUMLU: Cursor, sonraki test turu.
- BAĞIMLILIK: SW-10
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Dokuz genişlikte taşma ve karışık dil raporu taze koşudan gelir.
- İNSAN ONAYI GEREKİYOR MU: Görsel için evet.

### UX-02

- ID: UX-02
- SİSTEM: TecDoc araç seçimi
- GÖREV: Vitrin seçici
- MEVCUT DURUM: MOCK
- KANIT: LOG-09. Seçici canlı uyum diye sunulmaz.
- EKSİK İŞ: Lisans.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: LOG-09
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Mock sonuç “uygundur” canlı hükmü taşımaz.
- İNSAN ONAYI GEREKİYOR MU: Evet, lisans.

### UX-03

- ID: UX-03
- SİSTEM: Sepet ve checkout
- GÖREV: Satış kapalıyken sorgu
- MEVCUT DURUM: CODE_READY
- KANIT: `isCheckoutEnabled` satış 1 ister. `CheckoutForm.tsx` aksi halde `CatalogInquiryPanel`. #526 sorgu bağlantısı. İzole Playwright bir kez e-posta alanını arayıp sorgu ekranında geçti. Bu turda tekrar yok.
- EKSİK İŞ: Taze koşu. Ödeme adımı satış açılınca ayrıca test edilir.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-02
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Satış 0 iken ödeme düğmesi ve tahsilat yok.
- İNSAN ONAYI GEREKİYOR MU: Hayır, kilitliyken.

### UX-04

- ID: UX-04
- SİSTEM: Hesap ve iletişim
- GÖREV: Oturum açmadan form ve hesap yolu
- MEVCUT DURUM: PARTIAL
- KANIT: `ContactForm` bal küpü ve 1,5 s sunucu süresi `contactStoragePlugin.js`. Hesap koruması `/konto/` oturumsuz `/konto/login/` yönlendirir. Gerçek ileti ve gerçek oturum bu programda yasak, açılmadı. 480 px hesap kabuğu (`.account-app`) görülmedi.
- EKSİK İŞ: Giriş yapılmış kabuğun 480 px ölçümü, oturum açmadan mümkün değil.
- SORUMLU: Cursor ölçüm, test hesabıyla ve ayrıca onayla.
- BAĞIMLILIK: SEC-03
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: İletişim formu gerçek posta göndermeden doğrulanır. Hesap kabuğu ancak test oturumuyla ölçülür.
- İNSAN ONAYI GEREKİYOR MU: Gerçek müşteri oturumu için evet.

### UX-05

- ID: UX-05
- SİSTEM: Erişilebilirlik, hata ve boş durum
- GÖREV: ARIA ve boş ekranlar
- MEVCUT DURUM: PARTIAL
- KANIT: Bileşenlerde `aria-*` ve `a11y.skipToContent`. `jest-axe` / axe CI yok. `docs/PART10_FINAL_REPORT.md` axe’in bağlı olmadığını yazar.
- EKSİK İŞ: Axe koşusu ve boş/hata durumlarının genişlik turu.
- SORUMLU: Cursor
- BAĞIMLILIK: UX-01
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Axe veya eşdeğeri kritik sayfalarda kayıtlıdır.
- İNSAN ONAYI GEREKİYOR MU: Hayır, otomatik kontrol.

---

## Bölüm 7 — AI ekipleri

Yetki kaynağı iş gücü ağacı `server/lib/buzzardNative/core/permissionEngine.js`. Tehlikeli izinler (`STOCK_BUY`, `SALES_ACTIVATE`, `PAYMENT_ACTIVATE`, `PHONE_LIVE_CALL`, `SEO_LIVE_PUBLISH`) `SAFE` listesinde değildir. Çeviri öz onayı `SELF_REVIEW_FORBIDDEN`. Bu kod `main` üzerinde değildir. Canlı vitrin bu rolleri çalıştırmaz.

### AI-01

- ID: AI-01
- SİSTEM: Mira, Leon, Amelia, Adrian
- GÖREV: Etkileyici ve marka elçisi taslağı
- MEVCUT DURUM: CODE_READY
- KANIT: `identityRegistry.js`, `departments/seoMarketing.js` `spend: false`, `published: false`. `paidAdsGate.test.mjs` Mira `PAYMENT_ACTIVATE` false.
- EKSİK İŞ: Yayın, reklam hesabı, görsel üretim.
- SORUMLU: İnsan yayın onayı. Cursor taslak.
- BAĞIMLILIK: OPS-08
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: Taslak yayınlanmaz, para harcanmaz, müşteriye mesaj gitmez.
- İNSAN ONAYI GEREKİYOR MU: Evet, yayın.

### AI-02

- ID: AI-02
- SİSTEM: Price, Stock, SEO, Customer, Sales Analysis, Category asistanları
- GÖREV: Taslak ve rapor
- MEVCUT DURUM: CODE_READY
- KANIT: İş gücü departmanları ve sekiz gün planı 11 görev COMPLETED, hepsi taslak kodu (`PRICE_PROPOSAL_READY`, `STOCK_SUGGESTION_READY`, `SEO_DRAFT_READY`, `CUSTOMER_DRAFT_READY`, `ANALYTICS_REPORT_READY`, `CATEGORY_CLASSIFIED`). Satış ve stok alımı yok.
- EKSİK İŞ: Bu taslaklar canlı fiyat veya stok yazmaz.
- SORUMLU: Cursor
- BAĞIMLILIK: SW-02, SW-12
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Asistan kendi onayını ve canlı yazımı yapamaz.
- İNSAN ONAYI GEREKİYOR MU: Canlı yazımda evet.

### AI-03

- ID: AI-03
- SİSTEM: Customs AI ve Esat Bey ve Doğu Bey
- GÖREV: Gümrük taslağı, güvenlik izleme, araştırma
- MEVCUT DURUM: PARTIAL
- KANIT: SEC-11, SEC-01. Doğu Bey `SAFE` araştırma. Tehlikeli işlem `HUMAN_GATE_REQUIRED`.
- EKSİK İŞ: Node API ile Esat arasında zorunlu kapı yok.
- SORUMLU: Cursor köprü. İnsan politika.
- BAĞIMLILIK: SEC-01, SEC-11
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Üç rol de satış, ödeme ve stok alımını açamaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### AI-04

- ID: AI-04
- SİSTEM: STT
- GÖREV: Konuşmadan metin
- MEVCUT DURUM: PARTIAL
- KANIT: `liveLadder` `local-stt` `FILE_LOOP_ONLY`. Canlı çağrı yok.
- EKSİK İŞ: Üretim konuşma tanıma hesabı bu listede alınmaz.
- SORUMLU: Cursor yerel döngü. Hesap ayrıca.
- BAĞIMLILIK: AI-06
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: Dosya döngüsü canlı telefon sayılmaz.
- İNSAN ONAYI GEREKİYOR MU: Canlı STT için evet.

### AI-05

- ID: AI-05
- SİSTEM: TTS
- GÖREV: Metinden ses
- MEVCUT DURUM: PARTIAL
- KANIT: `local-tts` `ESPEAK_SYNTHETIC`.
- EKSİK İŞ: Marka sesi ve canlı hat.
- SORUMLU: Cursor
- BAĞIMLILIK: AI-04
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: espeak çıktısı yayın sesi değildir.
- İNSAN ONAYI GEREKİYOR MU: Yayın için evet.

### AI-06

- ID: AI-06
- SİSTEM: Telefon
- GÖREV: Canlı arama
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `voiceReadiness.js` `liveCalls: false`. `PHONE_LIVE_CALL` tehlikeli izin. Twilio `councilVoice.js` `BLOCKED`.
- EKSİK İŞ: SIP veya Twilio hesabı. Bu turda arama yok.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: AI-04, AI-05
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: Hesap ve insan kapısı olmadan arama çıkmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### AI-07

- ID: AI-07
- SİSTEM: WebRTC, canlı video, avatar
- GÖREV: Görüntülü oturum ve gerçek avatar
- MEVCUT DURUM: NOT_STARTED
- KANIT: `digitalHumanCore.js` `webrtc: "NOT_STARTED"`, `sessionOpened: false`. `realismGate.js` kadro varlıkları `BLOCKED`.
- EKSİK İŞ: Oturum, varlık ve yayın onayı.
- SORUMLU: Cursor iskelet. İnsan yayın.
- BAĞIMLILIK: AI-01
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: `sessionOpened` false iken canlı yayın iddiası yok.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### AI-08

- ID: AI-08
- SİSTEM: Sekiz gün iş gücü süreci
- GÖREV: Tek koşucu ve izleyici
- MEVCUT DURUM: PARTIAL
- KANIT: 13.12.2026 16:08 (Europe/Berlin) süreç kontrolü. Koşucu pid 2368084, faz IDLE, tek `cli.js run`. İzleyici pid 2783025, `attached: true`, `spawned: false`. `heartbeat.json` o anda geçerli JSON. Slot sahibi 2368084. `LIVE_HOME_LOCKED` duruyor. İkinci koşucu yok. Günlük kayıtlar: 8, 10, 12, 13 Aralık ve 13 Aralık Gün 7. 9 ve 11 Aralık dosyası yok. Gün 8 dosyası yok.
- EKSİK İŞ: Gün 8, 14.12.2026 08:00 (Europe/Berlin) kapısından sonra. Bitiş 15.12.2026 20:58. Takvim bu dosyada değişmez.
- SORUMLU: Mevcut iş gücü turu. Yeni koşucu yok.
- BAĞIMLILIK: LNG-03
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Bitişten önce program tamamlandı yazılmaz. İkinci `cli.js run` açılmaz.
- İNSAN ONAYI GEREKİYOR MU: Gün 8 içeriği için ayrı talimat.

---

## Bölüm 8 — Operasyon ve ticari hazırlık

Hiçbir satır canlı ticari sistem değildir.

### OPS-01

- ID: OPS-01
- SİSTEM: 27 AB ülkesi açılışı
- GÖREV: Ülke bazında satışa hazırlık
- MEVCUT DURUM: NOT_STARTED
- KANIT: KDV tablosu ve teslimat listesi var. Satış kilidi, ödeme, taşıyıcı ve hukuk kapalı.
- EKSİK İŞ: Ülke başına ödeme, KDV onayı, kargo hesabı, hukuk.
- SORUMLU: Süleyman Bey ve hukuk
- BAĞIMLILIK: PAY-06, LOG-01, SEC-14
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Bir ülke ancak dört kapı da yazılınca aday olur. Satış yine ayrı karar.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-02

- ID: OPS-02
- SİSTEM: 35 pazar yapılandırması
- GÖREV: 35’lik resmi liste
- MEVCUT DURUM: NOT_STARTED
- KANIT: Bu dalda 35’lik pazar sayacı yok. 41 teslimat satırı başka bir listedir.
- EKSİK İŞ: Hangi 35 ülkenin hedeflendiğinin yazılı listesi.
- SORUMLU: Süleyman Bey liste. Cursor tablo.
- BAĞIMLILIK: LNG-04
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Liste, teslimat tablosu ve KDV tablosu aynı kimlikleri kullanır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-03

- ID: OPS-03
- SİSTEM: Marketplace ve 70–100 hedef
- GÖREV: Kanal yayını
- MEVCUT DURUM: MOCK
- KANIT: Bu dalda 11 kanal, `publishBlocked: true`, `anyLive: false`. İş gücü ağacında Avrupa kataloğu 196 kayıt, canlı değil. Kleinanzeigen `NO_OFFICIAL_API`.
- EKSİK İŞ: Her kanal için hesap. 70–100 hedefi kod hedefi değildir.
- SORUMLU: Süleyman Bey hesap
- BAĞIMLILIK: PAY-08, SW-02
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Kanal `live: true` ancak hesap, fiyat ve stok kapıları geçince.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-04

- ID: OPS-04
- SİSTEM: Dropshipping
- GÖREV: Tedarikçiye iletim
- MEVCUT DURUM: CODE_READY
- KANIT: `forwardDropshipOrder` satış koruması, `supplierOrderId: null`. Müşteri siparişi olmadan satın alma SW-05 ve LOG bölümündeki blokta.
- EKSİK İŞ: Tedarikçi hesabı.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-09, SW-04
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: İletim, müşteri siparişi ve satış kapısı olmadan kimlik üretmez.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-05

- ID: OPS-05
- SİSTEM: Sipariş, iade, müşteri hizmetleri
- GÖREV: Operasyon masası
- MEVCUT DURUM: PARTIAL
- KANIT: Sipariş motoru kilitli. İade LOG-06. İletişim formu gerçek ileti göndermeden durur. Canlı temsilci hesabı yok.
- EKSİK İŞ: Destek kutusu ve iade adresi.
- SORUMLU: Süleyman Bey operasyon
- BAĞIMLILIK: UX-04, PAY-05
- ÖNCELİK: P1
- TAMAMLANMA KRİTERİ: Destek yanıtı insan kuyruğundadır. AI müşteriye tek başına kapanış yazmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-06

- ID: OPS-06
- SİSTEM: Pazarlama, SEO, Kleinanzeigen, etkileyici
- GÖREV: İçerik ve reklam
- MEVCUT DURUM: NOT_STARTED
- KANIT: `data/buzzard_seo_marketing_spec.json` taslak. İş gücü `spend: false`. Kleinanzeigen izleme listesi ve `NO_OFFICIAL_API`. Reklam hesabı yok.
- EKSİK İŞ: Metin onayı, reklam hesabı, bütçe.
- SORUMLU: İnsan içerik. Süleyman Bey hesap.
- BAĞIMLILIK: AI-01, LNG-01
- ÖNCELİK: P3
- TAMAMLANMA KRİTERİ: Harcama ve yayın kapalı kalır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### OPS-07

- ID: OPS-07
- SİSTEM: Kargo maliyeti, fiyat rekabeti, kâr kuralı
- GÖREV: Ticari kural
- MEVCUT DURUM: PARTIAL
- KANIT: Yerel kargo tahmini `live: false`. Fiyat motoru yayınlamaz. Kâr tahmini PAY-09.
- EKSİK İŞ: Gerçek tarife ve rekabet kaynağı.
- SORUMLU: Süleyman Bey tarife. Mali müşavir kâr eşiği.
- BAĞIMLILIK: LOG-01, PAY-09
- ÖNCELİK: P2
- TAMAMLANMA KRİTERİ: Tahmin, satın alınmış etiket fiyatı diye gösterilmez.
- İNSAN ONAYI GEREKİYOR MU: Evet.

---

## Bölüm 9 — Veritabanı ve yedekleme

Canlı Render veritabanına bu denetimde bağlanılmadı. Diskin gerçekten bağlı olduğu Render konsolundan ayrıca doğrulanır.

### DB-01

- ID: DB-01
- SİSTEM: API SQLite
- GÖREV: Kalıcı katalog ve ticaret verisi
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: Blueprint `buzzard-api` plan starter, disk `/var/data`, `BUZZARD_DB_PATH=/var/data/buzzard.db`, yedek `/var/data/backups`. `sqliteOnlineBackup.js` bu yolu `LIVE_PATH_BLOCKED` sayar. Geçici dosyada tarihli geri yükleme var. Canlı dosyanın kopyası yok.
- EKSİK İŞ: Operatör kopyası ve o kopyanın geri yükleme testi.
- SORUMLU: Süleyman Bey Render erişimi
- BAĞIMLILIK: SW-01
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Canlı dosyaya dokunulmadan alınan kopya, geçici yerde integrity ok verir.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### DB-02

- ID: DB-02
- SİSTEM: Intelligence
- GÖREV: Ayrı servis verisi
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `buzzard-intelligence` free plan. Bu dalda `autoDeployTrigger: off`. Canlı `main` hâlâ `commit`. Kalıcı disk satırı yok. İçerik yolu bu blueprint’te `/var/data` değil.
- EKSİK İŞ: Disk veya kabul edilmiş veri kaybı. Kopya.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: PR-528
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Kopya alınmadan blueprint senkronu ve `main` dağıtımı yok.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### DB-03

- ID: DB-03
- SİSTEM: Orchestrator
- GÖREV: Görev veritabanı
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `BUZZARD_DB=/tmp/buzzard_orchestrator.db`. Free plan. Yeniden başlatma `/tmp` siler. Yedek yardımcısı bu yolu bloklar.
- EKSİK İŞ: Kalıcı disk ve kopya.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-11
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Görevler diskte kalır ve geri yükleme testi vardır.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### DB-04

- ID: DB-04
- SİSTEM: Guardian
- GÖREV: Bellek ve yedek klasörü
- MEVCUT DURUM: BLOCKED_EXTERNAL
- KANIT: `BUZZARD_GUARDIAN_DB=/tmp/buzzard_guardian.sqlite3`, `BUZZARD_BACKUP_DIR=/tmp/guardian_backups`. İkisi de blok listesinde.
- EKSİK İŞ: Disk, kopya, geri yükleme.
- SORUMLU: Süleyman Bey
- BAĞIMLILIK: SW-14
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Yedek klasörü `/tmp` altında kalmaz.
- İNSAN ONAYI GEREKİYOR MU: Evet.

### DB-05

- ID: DB-05
- SİSTEM: Yedek yardımcısı
- GÖREV: Geçici veritabanında snapshot
- MEVCUT DURUM: TESTED
- KANIT: `sqliteOnlineBackup.js` canlı üç yolu ve iki yedek klasörünü reddeder. PR #529 gövdesindeki geçici koşu integrity ok, sha256 `2c08fd5d…ae73`. Bu denetim canlı yola dokunmadı ve testi yeniden koşmadı. TESTED burada yalnız o tarihli geçici koşunun kaydıdır.
- EKSİK İŞ: Canlı kopyanın aynı yardımcıyla geri yüklenmesi.
- SORUMLU: Süleyman Bey kopya. Cursor yardımcı hazır.
- BAĞIMLILIK: DB-01
- ÖNCELİK: P0
- TAMAMLANMA KRİTERİ: Canlı yol `LIVE_PATH_BLOCKED` vermeye devam eder.
- İNSAN ONAYI GEREKİYOR MU: Canlı kopya için evet.

---

## Bölüm 11 — Tamamlanma sırası

### A. Cursor’ın tek başına yapabileceği işler

Bağımlılık sırası:

1. SEC-04 CSRF üretimde zorunlu ve testi. Satışa dokunmaz.
2. SW-12 ve SW-15 onay ve eskalasyon testleri.
3. SW-16 analitik testi, tahmini damga ile.
4. UX-01 ve UX-05 taze Playwright, 480 dahil dokuz genişlik, axe. Gerçek ileti ve gerçek oturum yok.
5. AI-03 Esat’ın Node kapısına bağlanması, yalnız izleme.
6. OPS-02 için 35 pazar listesi ancak Süleyman Bey kimlikleri verirse kodlanır. Liste gelmeden uydurulmaz.

Bunlar GO üretmez.

### B. Render veya teknik hesap

Sıra sabit:

1. DB-01, DB-02, DB-03, DB-04 kopyaları. Geri yükleme geçici yerde.
2. PR #528 blueprint, kopyadan sonra. Uygulama üç servisi bir kez yeniden başlatabilir.
3. SEC-06 Upstash. `live: false` kalır, dosya zorlaması durur.
4. SW-11 ve SW-14 URL’leri, disk durunca.
5. #525, #526, #527, #530 birleşme kararı. `main` birleşmesi API’yi dağıtır. Üç free servis `main` üzerinde hâlâ `autoDeployTrigger: commit` iken birleşmez.

### C. Süleyman Bey hesap, sözleşme, manuel iş

Sıra:

1. Stripe, PayPal, banka (PAY-01–03).
2. DHL, DPD, GLS, UPS, Hermes (LOG-01–06).
3. TecDoc lisansı (LOG-09).
4. Inter Cars ve diğer distribütörler (LOG-08, LOG-10).
5. Pazaryeri hesapları (OPS-03). Kleinanzeigen resmi API olmadığı için hesap olsa da LIVE olmaz.
6. Redis, telefon, model ağırlığı ancak yazılı onayla (SEC-06, AI-06, LNG-03).
7. Üretim yönetici 2FA (SEC-03).

### D. Hukuk ve mali müşavir

Satıştan önce:

1. SEC-14 AGB, Widerruf, Versand.
2. PAY-06 ve PAY-07 KDV, OSS, bilinmeyen ülke.
3. SEC-07, SEC-08, SEC-09, SEC-13 kişisel veri, makam, aktarım, saklama.
4. SEC-10 yaptırım listesi.
5. SEC-11 gümrük.
6. PAY-09 kâr ve vergi rezervi.

### E. Canlıdan sonra

1. 70–100 pazaryeri yayını (OPS-03).
2. Etkileyici ve Kleinanzeigen reklamı (OPS-06, AI-01, AI-07).
3. Telefon, WebRTC, avatar (AI-04–07).
4. Ülke ülke 27 AB açılışı, D tamam ve C hesapları durunca (OPS-01).
5. Rekabet fiyatı ve otomatik ilan (OPS-07, PAY-08).

E grubu, A–D bitmeden başlamaz. Satış kilidi E’nin önkoşuludur ve bu liste onu açmaz.

---

## Bölüm 12 — Nihai değerlendirme

Üç karar ayrıdır. Hepsi 13.12.2026, 16:20 (Europe/Berlin) kod ve PR kanıtına göredir.

### 1. SOFTWARE COMPLETION — NO-GO

Yerel dalda katalog, 30 arayüz dili, kilitli ticaret, imzalı webhook ve geçici yedek kodu duruyor. Tamamlanmış yazılım sayılmaz. Gerekçe: PR #529 `main` değil ve CI bu turda boş. Merkez bellek, istisna yönetimi ve analitik kısmi. 480 px bu dalın Playwright listesinde yok. Axe yok. Çeviriler ACCEPTED değil. İş gücü çeviri kapısı `MODEL_NOT_INSTALLED`. Inter Cars adaptörü yok. 35 pazar ve 70–100 kanal tanımsız veya sandbox.

### 2. TECHNICAL PRODUCTION READINESS — NO-GO

Canlı git `ca1a34b6`. `main` birleşmesi API’yi dağıtır. Üç free servis canlı blueprint’te hâlâ her `main` commit’inde dağıtılır. Orchestrator ve Guardian verisi `/tmp`. Canlı kopya ve geri yükleme kanıtı yok. Redis canlı değil. CSRF varsayılanı kapalı. `PRODUCTION_SAFETY_LOCK` true. Bu denetim Render’a bağlanmadı.

### 3. COMMERCIAL SALES READINESS — NO-GO

Satış 0. Ödeme yakalama `PAYMENT_NOT_LIVE`. Beş taşıyıcı `live: false` ve etiket göndermez. Tedarikçi siparişi bloklu. KDV tahsilatı `chargeable: false`. Hukuki metin ve mali onay açık. Yaptırım listesi canlı değil. AI stok alamaz, ödeyemez, satış açamaz, kendi onayını veremez.

Sekiz gün programı 15.12.2026, 20:58 (Europe/Berlin) bitişine kadar açık bir iş programıdır. Bu kontrol listesi o programı tamamlanmış saymaz.
