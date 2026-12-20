# 17 dosya uygulama planı

13 Aralık 2026, 20:46 Europe/Berlin. Bu belge plandır. Kod değişmedi. Commit, push ve merge yok. İnsan onayı beklenir.

Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`. PR #529 açık. Satış kilidi `render.yaml` satır 118 ve 233 üzerinde `"0"`. Önceki 1.922 karar durur.

## Kullanılacak mimari

| İş | Bu daldaki modül |
|---|---|
| Pazar | `lib/market` — `getDeliverableMarketCountry`, `calculateMarketShipping`, `getMarketTaxRate` |
| Ürün | `lib/products` — `getProductById`, `getRawProductById`. Sunucu kataloğu `server/lib/pim` |
| Sipariş | `server/lib/commerce/orderService.js` |
| Stok | `server/lib/commerce/stockBuyGate.js`, `cartService.validateStockForCheckout`, `server/lib/wmsInventory.js` |
| Denetim | `server/lib/coreAudit.js` |
| Doğrulama | `server/lib/commerce/commerceValidation.js` |
| Checkout | `server/lib/commerce/checkoutService.js` |

`lib/order-engine`, `lib/market-engine`, `lib/inventory-engine`, `lib/product-engine`, `lib/supplier-engine` ve `lib/fulfillment-control-tower` bu dalda çalışan motor değildir. Bu klasörler kopyalanmaz. Yeni ticaret sistemi kurulmaz. Ücretli SaaS, API veya ticari servis eklenmez.

## Aşama 1 — dört güvenlik dosyası

Bu dört dosya da olduğu gibi alınmaz.

### `lib/order-engine/security.ts`

Sorun: `rejectClientOrderModification` maliyet, marj, ödeme durumu ve tedarikçi alanını reddeder. `sanitizeClientOrderPatch` yasak olmayan her alanı kaydın üzerine yazar. `total`, `items` ve adres bu yasak listede yoktur. İstemci tutarı ve kalemleri değiştirebilir.

Etki: Aktif red `rejectClientTotals` ve `detectPriceTampering` içindedir. Müşteri ayrımı `assertCustomerResourceAccess` içindedir. Birleştirme fonksiyonu checkout ve sepete yazılırsa sunucu fiyatı bozulur.

Çözüm: Yalnızca reddetme listesi `commerceValidation` içine eklenir. `sanitizeClientOrderPatch` yazılmaz. Listeye `total`, `items`, `shipping`, `tax` ve `discount` da girer. Müşteri kontrolü mevcut fonksiyonda kalır.

Test: İstemci `paymentStatus`, `supplierCost`, `total` veya `items` gönderince 400. Başka müşterinin siparişi 403. Geçerli adres alanı durur.

Etkilenen dosyalar: `commerceValidation.js`, `checkoutService.js`, `cartService.js`. `orderService.js` yalnızca okuma sözleşmesi bozulmazsa.

### `lib/trade-route-fulfillment/targetCountry.ts`

Sorun: Teslimat ülkesi ile pazar kimliği farklıysa isteği keser. Pazar kimliğini iki harfli ülke sayar. `de-DE` geçersiz olur. Almanya pazarı ve Avusturya teslimatı da red olur. Bilinen ülke ikinci pazar kaydından gelir.

Etki: Checkout boş ülkede `shippingAddr.country || "DE"` kullanır. Bu, fiyat ve vergiyi Almanya yapar. `lib/market` ülkesi `getDeliverableMarketCountry` ile bilinir. `defaultMarketCountryCode` zaten DE döner. Sessiz DE ile çapraz teslimat yasağı ayrı kararlardır.

Çözüm: Bilinen ülke `getDeliverableMarketCountry` olur. Pazar kimliği ile teslimat ülkesi eşitliği, ürün kararı yazılmadan checkout'a girmez. Boş ülkenin DE olması ayrı bir onay maddesidir. Onay yoksa checkout satırı değişmez.

Test: İki harf olmayan kod red. Listede olmayan kod red. Bilinen iki farklı ülke, onay yokken bugünkü fiyatta kalır. Boş ülke, onay yokken bugünkü DE davranışında kalır.

Etkilenen dosyalar: `checkoutService.js`, `lib/market/countries.ts`. `shippingProvider.js` ve `lib/market/tax.ts` bu maddede fiyat formülünü değiştirmez.

### `lib/fulfillment-control-tower/incidents.ts`

Sorun: `acknowledgeIncident` ve `resolveIncident` yetki sormaz. Bulgu düşünce olay kendiliğinden kapanır. Kayıt, bu dalda olmayan `persistentStore.js` dosyasına gider.

Etki: Aktif sipariş ve sevkiyat kaydına bağlanırsa yetkisiz kapatma, açık sevkiyat hatasını siler. İkinci kule açılır.

Çözüm: Bu dosya import edilmez. Olay kaydı ancak mevcut yönetici denetimine, aktör kimliği zorunlu olarak yazılırsa ayrıca onaylanır. Otomatik kapatma yok. Bu planda sevkiyat durumunu değiştiren kod yazılmaz.

Test: Yetkisiz istek kayıt durumunu değiştirmez. `PASS` sonucu kayıt açmaz. Aynı parmak izi ikinci açık kayıt açmaz. Bu testler, onaydan sonra ve yalnızca kayıt yazılacaksa.

Etkilenen dosyalar: Onay çıkarsa `coreAudit.js` ve yönetici kimlik kontrolü. `fulfillmentPipeline.js` ve `orderService.js` durum makinesi değişmez.

### `lib/trade-route-fulfillment/tradeRoute.ts`

Sorun: Bilinmeyen ülkede ihracat, ithalat, gümrük, vergi ve KDV bayraklarının hepsi açılır. AB üyeliği ikinci pazar kaydındadır. Bayraklar D sınıfı `precheck.ts` ile birleşirse sabit yüzde 5 ve yüzde 19 üretir.

Etki: `getMarketTaxRate` bilinmeyen ülkede 0,19 döner. `taxProvider` bilinmeyen ülkede keser ve chargeable değildir. Rota bayrağı bu ikisinin yerine geçerse vergi yolu bölünür.

Çözüm: Sınıf adı, onay sonrası `lib/market` ülke listesinden türetilebilir. `requiresDutyAssessment` ve `requiresVatAssessment` hiçbir hesap fonksiyonuna bağlanmaz. `precheck.ts` alınmaz. `getMarketTaxRate` ve `taxProvider.calculateTax` formülü değişmez.

Test: Aynı ülke gümrük tutarı üretmez. Bilinmeyen kod vergi oranını değiştirmez. `taxProvider` bilinmeyen ülkede kesmeye devam eder.

Etkilenen dosyalar: İleride yalnızca yeni bir salt okunur sınıflama fonksiyonu. `lib/market/tax.ts`, `server/lib/commerce/taxProvider.js` ve `server/lib/customsAi.js` bu planda değişmez.

## Aşama 2 — değişiklik gerektiren 9 dosya

Dokuz dosya da klasör olarak alınmaz. Aşağıdaki tablo, onaydan sonra hangi kuralın hangi mevcut fonksiyona bakılacağını gösterir.

| Dosya | Mevcut fonksiyon | Plan |
|---|---|---|
| `money.ts` | `commerceValidation.roundMoney` | `addMoney`, `subtractMoney`, `multiplyMoney` kuruş tamsayısı olarak aynı dosyaya bakılır. `netFromGross` ve `grossFromNet` yazılmaz. EUR iki hane kalır. HUF ve KWD tablosu vergiye bağlanmaz |
| `order-engine/audit.ts` | `coreAudit.logAudit` | Üst alan adında anahtar, parola, token, kart geçen değer yazılmaz. Bellek listesi dosyanın yerini almaz. İç içe metin bu turda taranmaz |
| `customerView.ts` | `orderService.mapOrder` | Müşteri yanıtından `metadata` çıkarılır. Yönetici okuması ayrı kalır. İkinci `BuzzardOrder` tipi kullanılmaz. Aktif kalemde tedarikçi maliyeti kanıtı yoktur. Alan yoksa uydurulmaz |
| `validation.ts` | `validateQuantity`, `validateAddress` | Bu dosya daha zayıftır. Adet tam sayı ve üst sınır durur. E-posta `@` kontrolü onun yerine geçmez. Bilinmeyen ülke `getDeliverableMarketCountry` ile bakılır. `getProduct` ikinci üründen çağrılmaz. Ürün `getProductById` olur |
| `matrix.ts` | `orderService.transitionOrderStatus` | Çelişki cümleleri aktif durum adlarıyla yazılır. `SUPPLIER_PENDING` ve `SANDBOX_ACCEPTED` kopyalanmaz. Sonuç sipariş durumunu kendiliğinden değiştirmez |
| `market-engine/shipping.ts` | `lib/market/shipping.ts` ve `shippingProvider.calculateShipping` | Bölge etiketi fiyatı değiştirmez. Kayıtsız ülkeye dropshipping yeteneği yazılmaz. `calculateMarketShipping` formülü durur |
| `market-engine/supplier.ts` | `orderService.submitSupplierOrder` | Bilinmeyen pazar EU olmaz. Fonksiyon tedarikçi siparişi çağırmaz. Satış kilidi bu yolu kapalı tutar |
| `events.ts` | `coreAudit.logAudit` | Olay adı denetim kaydına gider. RAM listesi ve maskesiz gövde yazılmaz |
| `fulfillmentOrigin.ts` | Checkout ülkeyi boşsa DE yapar | Bilinmeyen menşe DE yapılmaz kuralı, onaylanan boş ülke maddesiyle aynı yerde ele alınır. `@/lib/supplier-engine` import edilmez |

## Aşama 3 — onaydan sonra uygulanacak iş

Onay tek tek madde olarak verilir. Onaysız madde yazılmaz. Sıra, çalışan parayı ve siparişi en sona bırakır.

1. Denetim maskesi `coreAudit.logAudit` içinde. Sipariş durumu değişmez.
2. İstemci alan reddi `commerceValidation` içinde. Birleştirme fonksiyonu yok.
3. Müşteri projeksiyonu, yönetici okumasından ayrı. `mapOrder` yönetici yolunu daraltmaz.
4. Ülke kodu `getDeliverableMarketCountry`. Çapraz teslimat yasağı ve boş ülkenin DE kalması ayrı onay.
5. Çelişki kontrolleri salt okunur. Durum makinesi aynı.
6. Sevkiyat etiketi fiyattan ayrı. Dropshipping varsayılanı yok.
7. Tedarikçi bölgesi sipariş çağırmaz. Bilinmeyen ülke EU olmaz.
8. Olay satırı mevcut denetime yazılır.
9. Kuruş toplama, iki haneli EUR testinden sonra `roundMoney` yanında durur. Vergi fonksiyonu değişmez.
10. Rota sınıfı, vergi bayrağı kapalıysa ve `lib/market` listesini kullanıyorsa. `precheck.ts` yok.

Bu planda yazılmayacaklar:

- `analytics.ts`. Sıfır kontrol yüzde 100 başarı sayar.
- Kontrol kulesi `audit.ts`. `coreAudit` aynı işi tutar.
- `returns.ts`. `returnsRma` iade kaydını tutar. `customerRefundEngine.js` reddedilmiş kalır.
- `availability.ts`. Üründe `countryAvailability` kanıtı yok.
- `createOrder.ts`, her iki `payment.ts`, `paymentSandbox.js`, `officialPaymentIngress.js`.
- `incidents.ts` dosyasının kendisi. Yetkisiz kapatma yok.

### Risk

| Risk | Koruma |
|---|---|
| Checkout fiyatı değişir | Ülke ve kuruş maddeleri ayrı onay. Onay yokken `|| "DE"` ve `roundMoney` durur |
| Vergi iki yerde hesaplanır | `netFromGross`, rota bayrağı ve `precheck.ts` bağlanmaz |
| İstemci tutarı yazar | `sanitizeClientOrderPatch` alınmaz. `total` ve `items` red listesine girer |
| İkinci sipariş deposu | `lib/order-engine/registry` alınmaz. Kayıt `commerce_orders` kalır |
| Tedarikçi siparişi | `submitSupplierOrder` kilitli kalır. Menşe fonksiyonu onu çağırmaz |
| Satış açılır | `BUZZARD_SALES_ENABLED` `"0"` kalır. Canlı ödeme ve iade bayrakları açılmaz |
| Çalışan test kırılır | Her madde kendi testiyle gider. Mevcut ticaret testleri aynı komutta durur |

### Testler

Onaylanan madde için, o maddenin testi yazılır ve mevcut ticaret testleri tekrar çalışır. Bu turda test çalıştırılmadı.

- Maske: `apiKey` değeri denetim dosyasında yok. `note` durur.
- Alan reddi: `total` ve `paymentStatus` 400. Geçerli sepet kalemi durur.
- Müşteri görünümü: yanıtta `metadata` yok. Yönetici okuması metadata'yı tutar.
- Ülke: iki harf olmayan kod red. Onaysız çapraz ülke bugünkü fiyatı verir.
- Çelişki: aktif durum adıyla sevk ve takip yok uyarısı. Sipariş satırı değişmez.
- Kuruş: 0,1 + 0,2 iki haneli EUR. Vergi fonksiyonunun dönüşü aynı.
- Kilit: satış `"0"`. Ücretli iptal `REFUND_NOT_LIVE`. Tedarikçi siparişi blok.

## Sonuç

Dört güvenlik dosyası incelendi. Dokuz dosyanın kuralı mevcut modüllere bağlanacak şekilde planlandı. Dosyaların kendisi alınmayacak. Uygulama bu belgenin onayından sonra başlar. Bu turda kod, commit, push ve merge yok.
