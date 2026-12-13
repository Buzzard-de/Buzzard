# 17 dosya: iyileştirme ve eksik iş analizi

13 Aralık 2026, 20:36 Europe/Berlin. Yalnızca okuma. Kod değişmedi. Dosya taşınmadı ve silinmedi. Commit, push, PR, merge, deploy ve canlı veritabanı yok.

Önceki 1.922 karar duruyor. Bu 17 dosya `BİRLEŞTİR` olarak kalır. Aşağıdaki öneri o kararın yerine geçmez. `INTEGRATION_CANDIDATE` onay değildir. Satış kilidi `0`.

## Güvenlik kontrolü

| Alan | Bu tur | Önceki 62 dosya denetimi |
|---|---|---|
| Dal | `cursor/internal-software-completion-c293` | Aynı |
| HEAD | `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194` | Aynı |
| İzlenen yerel dosya | 12 | Aynı |
| İzlenmeyen kaynak | 3 | Aynı |
| PR | [#529](https://github.com/Buzzard-de/Buzzard/pull/529) açık | Aynı |
| Satış | `render.yaml` satır 118 ve 233, `"0"` | Aynı |

Fark yok. 12 izlenen dosya ve 3 korunan kaynak yerinde. MD5 kontrolü tuttu.

## Özet karar

17 dosyanın hiçbiri olduğu gibi kopyalanmaz. Öneri, dosyanın içindeki kural içindir.

| Dosya | Eski sınıf | Öneri |
|---|---|---|
| `lib/market-engine/money.ts` | B | Değişiklik gerektiriyor |
| `lib/order-engine/security.ts` | B | Güvenlik incelemesi gerekiyor |
| `lib/order-engine/audit.ts` | B | Değişiklik gerektiriyor |
| `lib/order-engine/customerView.ts` | B | Değişiklik gerektiriyor |
| `lib/order-engine/validation.ts` | B | Değişiklik gerektiriyor |
| `lib/trade-route-fulfillment/targetCountry.ts` | B | Güvenlik incelemesi gerekiyor |
| `lib/fulfillment-control-tower/matrix.ts` | C | Değişiklik gerektiriyor |
| `lib/fulfillment-control-tower/incidents.ts` | C | Güvenlik incelemesi gerekiyor |
| `lib/fulfillment-control-tower/analytics.ts` | C | Kullanılmamalı |
| `lib/fulfillment-control-tower/audit.ts` | C | Mevcut kodla zaten karşılanıyor |
| `lib/market-engine/availability.ts` | C | Karar için kanıt yetersiz |
| `lib/market-engine/shipping.ts` | C | Değişiklik gerektiriyor |
| `lib/market-engine/supplier.ts` | C | Değişiklik gerektiriyor |
| `lib/order-engine/events.ts` | C | Değişiklik gerektiriyor |
| `lib/order-engine/returns.ts` | C | Mevcut kodla zaten karşılanıyor |
| `lib/trade-route-fulfillment/fulfillmentOrigin.ts` | C | Değişiklik gerektiriyor |
| `lib/trade-route-fulfillment/tradeRoute.ts` | C | Güvenlik incelemesi gerekiyor |

| Öneri | Dosya |
|---|---:|
| Entegrasyona aday, dosya olduğu gibi | 0 |
| Mevcut kodla zaten karşılanıyor | 2 |
| Değişiklik gerektiriyor | 9 |
| Güvenlik incelemesi gerekiyor | 4 |
| Kullanılmamalı | 1 |
| Karar için kanıt yetersiz | 1 |

## B sınıfı

### 1. `lib/market-engine/money.ts`

Kaynak: `origin/main`, `1631e638df05`, 78 satır. Fonksiyonlar: `toMinorUnits`, `fromMinorUnits`, `roundMoney`, `addMoney`, `subtractMoney`, `multiplyMoney`, `netFromGross`, `grossFromNet`, `getCurrencyDecimalDigits`, `formatCurrencyIntl`.

Aktif karşılık `commerceValidation.roundMoney`. O fonksiyon her tutarı iki kuruşa yuvarlar: `Math.round(n * 100) / 100`. Checkout, vergi ve sevkiyat fiyatı bunu kullanır.

Aynı özellik kısmen var. Toplama ve çarpma için ayrı kuruş fonksiyonu yok. KDV'yi brütten ayırma aktif `taxProvider` ve `computeOrderTotals` içindedir. `money.ts` tahsilat yapmaz.

Avantaj: toplama kuruş tamsayısında yapılır. HUF ve ISK için 0, KWD, BHD ve OMR için 3 ondalık tanır. Aktif kod her para birimini iki hane sayar.

Katkı yeri: `server/lib/commerce/commerceValidation.js`. Etkilenenler: `checkoutService`, `shippingProvider`, `taxProvider`, `pricingIntegration`. `netFromGross` vergi modülüne bağlanırsa `taxProvider` ikinci kez KDV hesaplar.

Öneri: **Değişiklik gerektiriyor.** Taşınacak parça `addMoney`, `subtractMoney` ve `multiplyMoney`. `netFromGross` ve `grossFromNet` vergi yoluna girmez. Ondalık tablosu, iki haneli EUR sözleşmesi bozulmadan test edilmeden `roundMoney` yerine geçmez.

Test: 0,1 + 0,2 kuruş toplamı. EUR iki hane. HUF sıfır hane bu dosyada kalır, aktif vergiye yazılmaz. Bilinmeyen para birimi iki hanede kalır.

### 2. `lib/order-engine/security.ts`

Kaynak: `origin/cursor/ai-orchestrator-foundation-c293`, `fb38d057e62a`, 64 satır. Fonksiyonlar: `isServerOnlyOrderField`, `rejectClientOrderModification`, `canCustomerAccessOrder`, `sanitizeClientOrderPatch`.

Aktif karşılık: `rejectClientTotals` istemci toplamını reddeder. `detectPriceTampering` fiyat farkını keser. `assertCustomerResourceAccess` müşteri kimliği uyuşmazsa 403 döner ve olayı yazar. Alan listesi aktif kodda yok.

`rejectClientOrderModification` maliyet, marj, ödeme durumu, sipariş durumu ve tedarikçi alanını reddeder. Anahtar, parola, token ve CVV içeren alan adını da reddeder.

`sanitizeClientOrderPatch` yasak olmayan her alanı mevcut kaydın üzerine yazar. `total`, `items`, `customerEmail` ve adres bu listede yoktur. Bu fonksiyon tek başına bağlanırsa istemci tutarı ve kalemleri değiştirebilir.

Öneri: **Güvenlik incelemesi gerekiyor.** Reddetme fonksiyonu `commerceValidation` yanına adaydır. Birleştirme fonksiyonu aday değildir. Müşteri erişimi zaten `assertCustomerResourceAccess` içindedir. İkinci kopya açılmaz.

Etkilenenler: `checkoutService`, `cartService`, `orderService.getOrder`.

Test: istemci `paymentStatus` veya `supplierCost` gönderince red. İstemci `items` gönderince de red, ancak bu kural yazıldıktan sonra. Başka müşterinin siparişi 403.

### 3. `lib/order-engine/audit.ts`

Kaynak: aynı sipariş dalı, `fb38d057e62a`, 57 satır. Fonksiyonlar: `recordOrderAudit`, `getOrderAuditLog`, `recordStatusTransition`. Gizli alan adı `[REDACTED]` olur. Liste bellekte kalır, en fazla 2.000 kayıt.

Aktif `auditCommerceAction` `coreAudit.logAudit` çağırır. O yazı `server/data/audit-log.json` dosyasına gider ve son 5.000 kaydı tutar. `secretsRedacted: true` yalnızca bir etiket olarak metadata'ya konur. Alan adı taranmaz. Değer olduğu gibi yazılır.

Aynı denetim işi var. Maskeleme yoktur. Bu dosyanın avantajı maskedir. Dezavantajı süreç yeniden başlayınca kaybın silinmesidir.

Öneri: **Değişiklik gerektiriyor.** Maskeleme döngüsü `coreAudit.logAudit` içine bakılır. Bellek listesi `audit-log.json` yerine geçmez. İç içe değerler taranmaz. Yalnızca üst alan adı maskelenir. Bu sınır yazılır.

Etkilenenler: `orderService.auditCommerceAction` ve denetim dosyasını okuyan yönetim ekranı.

Test: metadata anahtarı `apiKey` ise dosyada değer yok. Anahtar `note` ise metin durur. Yeniden başlatınca kayıt durur.

### 4. `lib/order-engine/customerView.ts`

Kaynak: `b059cee30142`, 37 satır. `toCustomerOrderView` ürün adı, adet, brüt fiyat, şehir, ülke ve posta kodu bırakır. Tedarikçi maliyeti ve iç atama yoktur.

Aktif `mapOrder` sipariş satırının tamamını döner: kalem JSON'u, metadata, ödeme durumu, vergi ve toplam. `getOrder` müşteri kimliğini `assertCustomerResourceAccess` ile kontrol eder. Ayrı bir müşteri projeksiyonu yoktur.

Aktif sepet kalemi sunucu fiyatını kullanır. Tedarikçi maliyeti bu şemada kanıtlanmadı. İkinci sipariş tipindeki `BuzzardOrder` aktif `commerce_orders` satırı değildir.

Öneri: **Değişiklik gerektiriyor.** Dosya kopyalanmaz. `mapOrder` için kısa bir müşteri projeksiyonu yazılırsa metadata ve ham kalem JSON'u çıkabilir. Bu, mevcut şema okunduktan sonra olur.

Etkilenenler: sipariş okuma ucu ve hesap ekranı.

Test: müşteri yanıtında `metadata` ve tedarikçi alanı yok. Başka müşteri 403. Tutar sunucu toplamıyla aynı.

### 5. `lib/order-engine/validation.ts`

Kaynak: `fb38d057e62a`, 53 satır. `validateCreateOrderInput` müşteri, e-posta, pazar, kanal, idempotency, ürün ve adresi kontrol eder.

Aktif `validateQuantity` adedi tam sayı ve üst sınırla keser. `validateAddress` satır, şehir, posta kodu ve iki harfli ülke ister. Checkout istemci toplamını ve indirimini reddeder. Idempotency `commerce/idempotency.js` içindedir.

Bu dosya adedi tam sayı yapmaz ve üst sınır koymaz. E-posta kontrolü `@` aramaktır. Adreste şehir ve posta kodu yoktur. Pazar ve ürün kontrolü `getMarket` ve `getProduct` ister. İkisi de bu dalda yoktur.

Öneri: **Değişiklik gerektiriyor.** `commerceValidation` değiştirilmez. Bilinmeyen pazar kontrolü, aktif ülke listesine bağlanmadan aday değildir.

Etkilenenler: `checkoutService.validateCheckout`.

Test: adet 1,5 ve ülke `DEU` bugün reddediliyor mu. Bilinmeyen pazar ancak liste varsa reddedilir.

### 6. `lib/trade-route-fulfillment/targetCountry.ts`

Kaynak: `origin/cursor/buzzard-master-final-c293`, `4fac6aad1fdf`, 90 satır. `normalizeCountryCode`, `isKnownMarketCountry`, `resolveTargetCountry`.

Teslimat ülkesi ile pazar kimliği farklıysa `TRADE_ROUTE_COUNTRY_MISMATCH` döner. Ülke sessizce DE olmaz. Bilinmeyen kod reddedilir.

Aktif checkout, ülke boşsa `shippingAddr.country || "DE"` kullanır. `validateAddress` yalnızca iki karakter ister. Pazar ile teslimat ülkesini karşılaştıran kod yoktur.

Avantaj: uydurma DE ve sessiz uyuşmazlık yok. Risk: pazar kimliğini ülke kodu sayar. `de-DE` geçersiz pazar olur. Almanya pazarı ile Avusturya teslimatı da red olur. `isKnownMarketCountry` ikinci pazar kaydına bağlıdır.

Öneri: **Güvenlik incelemesi gerekiyor.** Boş ülkenin DE yapılması ayrıca incelenir. Ülke eşitliği kuralı, çapraz teslimat ürün kararı olmadan checkout'a yazılmaz.

Etkilenenler: `checkoutService`, `shippingProvider`, `taxProvider`.

Test: boş ülke bugün DE fiyatı üretiyor mu. İki farklı geçerli ülke kasıtlı olarak red mi, yoksa izinli mi. İki harf olmayan kod red.

## C sınıfı

### 7. `lib/fulfillment-control-tower/matrix.ts`

Kaynak: `13bc61a83a7a`, 82 satır. `evaluateStateCompatibilityMatrix`, `aggregateOverallLevel`. Yalnızca kendi tiplerini import eder.

İş: ödenmiş siparişte rezervasyon yok, sevk var takip yok, teslim var sevkiyat yok, iptalde aktif rezervasyon, sandbox numarasının canlı sayılması, kapalı tedarikçi.

Aktif `orderService` geçişleri kilitler. Bu çelişki matrisi yoktur. Durum adları ikinci motordandır: `SUPPLIER_PENDING`, `SANDBOX_ACCEPTED`. Aktif ticarette bu adlar yoktur. Olduğu gibi çağrılırsa ya hiç tutmaz ya da yanlış alarm verir.

Öneri: **Değişiklik gerektiriyor.** Kontrol cümleleri `commerce` durum adları ve `fulfillmentPipeline` kayıtlarıyla yeniden yazılır. Dosya import edilmez. İkinci kule açılmaz.

Bağımlılık: `./types` içindeki ikinci şema.

Test: sevk durumunda takip numarası yoksa uyarı. İptal edilmiş siparişte açık rezervasyon. Aktif durum adlarıyla sahte `SUPPLIER_PENDING` alarmı yok.

### 8. `lib/fulfillment-control-tower/incidents.ts`

Kaynak: `13bc61a83a7a`, 136 satır. Parmak izi `fulfillmentId:category:code`. `upsertIncidentFromFinding`, `acknowledgeIncident`, `resolveIncident`. `PASS` bulgu olay açmaz.

`acknowledgeIncident` ve `resolveIncident` aktörün yetkisini sormaz. `resolveOpenIncidentsForFulfillment` bulgu düşünce olayı kendiliğinden kapatır. Kayıt `persistence.ts` üzerinden gider. O dosya `server/lib/fulfillment/persistentStore.js` arar. Bu dalda o dosya yoktur. Yazı bellekte kalır. Yazma yolu durur.

Öneri: **Güvenlik incelemesi gerekiyor.** Yetkisiz kapatma ve otomatik çözüm, canlı sevkiyat kaydına bağlanmadan kabul edilmez.

Bağımlılık: `./persistence`, `crypto.randomUUID`.

Test: yetkisiz aktör olayı kapatamaz. Aynı parmak izi ikinci olay açmaz. `PASS` kayıt yazmaz.

### 9. `lib/fulfillment-control-tower/analytics.ts`

Kaynak: `13bc61a83a7a`, 31 satır. Bellek sayacı, en fazla 200. `checkedFulfillments` sıfırsa başarı oranı 1 olur. Kritik sayı, tedarikçi hata oranı diye adlandırılır.

Aktif sevkiyat kayıtlarından okumaz. Bağlı olmadığı koşunun oranını Buzzard ölçüsü gibi gösterir. Sıfır kontrol, yüzde 100 başarıdır.

Öneri: **Kullanılmamalı.** Canlı pano ölçüsü olmaz. Sıfır kontrolün başarı sayılması veri bütünlüğünü bozar.

Bağımlılık: kule koşu kaydı. Aktif `fulfillmentPipeline` değil.

Test gerekmez. Dosya bağlanmaz.

### 10. `lib/fulfillment-control-tower/audit.ts`

Kaynak: `13bc61a83a7a`, 25 satır. Bellek listesi, en fazla 500. Maskeleme yok.

Aktif `coreAudit` aynı işi dosyaya yazar ve daha çok kayıt tutar. Bu dosya onu güçlendirmez.

Öneri: **Mevcut kodla zaten karşılanıyor.** İkinci denetim listesi açılmaz. Maskeleme ihtiyacı 3 numaralı dosyadadır, bunda değildir.

### 11. `lib/market-engine/availability.ts`

Kaynak: `origin/main`, `1631e638df05`, 49 satır. `isProductAvailableInMarket`.

Pazar aktif değilse kapalı. Ülke haritası boşsa `REVIEW_REQUIRED` ve satışa açık değil. Kısıt veya `out_of_stock` ise blok.

Aktif stok kontrolü `cartService.validateStockForCheckout` ve `stockBuyGate` içindedir. Ülke uygunluk haritası bu daldaki ürün kaydında aranmadı. `isMarketActive` ikinci pazar kaydındadır.

Öneri: **Karar için kanıt yetersiz.** Üründe `countryAvailability` alanı gösterilmeden eksik iş sayılmaz. Stok işi zaten sepette yapılır.

Bağımlılık: `./registry`.

Test, alan kanıtı çıkarsa: boş harita satış açmaz. Kısıtlı ülke blok. Stok kontrolü bu fonksiyona taşınmaz.

### 12. `lib/market-engine/shipping.ts`

Kaynak: `1631e638df05`, 29 satır. `getMarketShippingCapabilities`, `getShippingRegion`, `describeShippingRegion`. Dosya bunun fiyat olmadığını yazar.

Pazar kaydı yoksa dönüş `standard`, `supplier_direct`, `dropshipping` olur. Bilinmeyen ülke dropshipping yeteneği kazanır.

Aktif `shippingProvider.calculateShipping` standart, ekspres ve teslim alma fiyatı verir. Bölge etiketi yoktur. Fiyat ile etiket karışırsa ikinci sevkiyat tarifesi oluşur.

Öneri: **Değişiklik gerektiriyor.** Etiket, fiyat fonksiyonuna bağlanmadan ve varsayılan dropshipping listesi silinmeden kullanılmaz.

Bağımlılık: `getMarket`. Etkilenen: `shippingProvider`. Fiyat değişmez.

Test: kayıtsız ülke dropshipping döndürmez. Bu fonksiyonun çıktısı `calculateShipping` fiyatını değiştirmez.

### 13. `lib/market-engine/supplier.ts`

Kaynak: `1631e638df05`, 26 satır. `getEligibleSupplierRegions`, `getSupplierRegion`. Sipariş göndermez.

Pazar yoksa bölge `EU` olur. Bu, menşei bilinmiyorsa ülke uydurmama kuralının tersidir.

Aktif tedarikçi yolu `orderService.submitSupplierOrder` içindedir ve satış kilidinde `supplier_order_blocked` döner. Bölge tercihi yoktur.

Öneri: **Değişiklik gerektiriyor.** Bilinmeyen pazar EU olmaz. Fonksiyon tedarikçi siparişine bağlanmaz.

Bağımlılık: pazar kaydı ve `market_engine_extensions.json`.

Test: bilinmeyen ülke `EU` döndürmez. Çağrı `submitSupplierOrder` tetiklemez.

### 14. `lib/order-engine/events.ts`

Kaynak: `fb38d057e62a`, 27 satır. `emitOrderEvent`, `getOrderEvents`, `hasOrderEvent`. Bellek, en fazla 2.000. Maskeleme yok.

Aktif siparişte ayrı olay akışı yok. Denetim `coreAudit` üzerindedir. Olay adı fikri yenidir. Depo bu dosyada değildir.

Öneri: **Değişiklik gerektiriyor.** Olay adı kalabilir. Yazı `coreAudit` üzerinden gider. RAM listesi ve maskesiz metadata taşınmaz.

Bağımlılık: `./types` içindeki `OrderEventType`.

Test: aynı siparişin durum olayı denetim dosyasında durur. Süreç yeniden başlayınca kayıp olmaz. Gizli alan maskelenir.

### 15. `lib/order-engine/returns.ts`

Kaynak: `fb38d057e62a`, 36 satır. `createReturnRefundFoundation` tutarları 0 yapar. `initReturnRequest` durumu `REQUESTED` yapar. `documentRefundChain` bir metin döner. Para hesaplamaz.

Aktif `returnsRma.createReturn` iade kaydı açar. `processRefund` uygun durumda `refund_status` alanını `succeeded` yazar ve ödemeyi v2.1 API'sine bırakır. Tutar gövdeden veya kayıttan gelir. Bu iskelet o zinciri uygulamaz.

`REDDET` dosyası `server/core/returnRecovery/customerRefundEngine.js` ayrı durur. Bu 17 dosyanın kararı onu değiştirmez.

Öneri: **Mevcut kodla zaten karşılanıyor.** İkinci iade durumu açılmaz. Metin zinciri eksik işi kapatmaz.

Test: bu dosya `rma_returns` yazmaz. `processRefund` davranışı bu incelemede değiştirilmez.

### 16. `lib/trade-route-fulfillment/fulfillmentOrigin.ts`

Kaynak: `4fac6aad1fdf`, 93 satır. `resolveFulfillmentOrigin`. Menşe çözülmezse `ORIGIN_UNKNOWN`. DE yazmaz.

Asıl çözüm `@/lib/supplier-engine/internationalOrigin` içindedir. O modül bu dalda yoktur. Dosya burada çalışmaz. Alttaki yedek alanlar test içindir ve bilinen pazar kodu ister. O kontrol de `targetCountry` üzerinden ikinci pazar kaydına gider.

Aktif checkout boş teslimat ülkesini DE yapar. Menşe için ayrı bir fonksiyon yoktur.

Öneri: **Değişiklik gerektiriyor.** Bilinmeyen menşein DE olmaması kuralı ayrıca yazılabilir. Bu dosya import edilmez. Tedarikçi motoru bu işle açılmaz.

Test: menşe alanı boşken sonuç DE değildir ve `ok: false` olur. Tedarikçi siparişi oluşmaz.

### 17. `lib/trade-route-fulfillment/tradeRoute.ts`

Kaynak: `b059cee30142`, 69 satır. `classifyTradeRoute`. Aynı ülke, AB içi, AB dışı, AB'ye giriş ve AB dışı arası.

Bilinmeyen kodda rota `UNKNOWN` olur ve ihracat, ithalat, gümrük, vergi ve KDV bayraklarının hepsi true olur. AB üyeliği `isEuCountry` ile ikinci pazar kaydından gelir.

Aktif `customsAi.assessCustoms` ürün ipucu verir. Rota sınıfı yoktur. `taxProvider` ülke oranını `standard-vat.json` içinden okur. AB kümesi orada değildir.

Bayraklar `precheck.ts` ile birleşirse sabit yüzde 5 ve yüzde 19 hesaba gider. O dosya bu 17'nin dışındadır ve D sınıfındadır.

Öneri: **Güvenlik incelemesi gerekiyor.** Sınıf adları faydalıdır. Vergi ve gümrük bayrakları, oran üreten ön kontrole bağlanmadan kabul edilmez. AB listesi ikinci pazar motorundan alınmaz.

Bağımlılık: `market-engine/registry`, `targetCountry`.

Test: aynı ülke gümrük bayrağı açmaz. Bilinmeyen kod oran üretmez. `taxProvider` sonucu değişmez.

## Sonuç

17 dosya okundu. Olduğu gibi entegrasyon adayı yok. İki dosya mevcut işle karşılanıyor: kontrol kulesi denetim listesi ve iade iskeleti. Biri kullanılmamalı: kontrol kulesi başarı oranı. Biri kanıtsız: ülke uygunluğu. Dördü güvenlik incelemesi bekler: istemci alan birleştirme, ülke uyuşmazlığı, olay kapatma, rota vergi bayrakları. Dokuzu ancak ilgili kural ayıklandıktan sonra mevcut modüle bakılır.

İkinci ticaret veya lojistik sistemi açılmadı. Aktif yol `server/lib/commerce` ve `server/lib/logistics` olarak kalır. Satış kilidi `0`.
