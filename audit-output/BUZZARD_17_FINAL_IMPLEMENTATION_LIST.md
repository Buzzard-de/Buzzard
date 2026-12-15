# Nihai uygulama listesi

13 Aralık 2026, 20:48 Europe/Berlin. Kaynak `BUZZARD_17_IMPLEMENTATION_PLAN.md`. Bu liste onay belgesidir. Kod yazılmadı. Commit, push, merge ve deploy yok.

Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`. PR #529 açık. Satış kilidi `"0"`.

Onay, madde kimliğiyle verilir. Onaysız madde yazılmaz. `KAPALI` maddeler ikinci bir evet olmadan açılmaz.

## Sıra

Bağımlılık yukarıdan aşağıyadır. Aynı basamaktaki maddeler birbirini beklemez.

| Basamak | Madde | Neden bu sırada |
|---|---|---|
| 1 | M01, M02 | Denetim maskesi ve alan reddi. Sipariş durumu ve fiyat formülü değişmez |
| 2 | M03 | M02 reddedilen alanlar müşteri yanıtına geri konmaz |
| 2 | M07 | M01 maskesi olmadan olay gövdesi yazılmaz |
| 3 | M04, M05, M06 | Salt okuma veya ülke kodu. Fiyat formülü değişmez |
| 4 | M08 | Kuruş hesabı en sonda. Vergi fonksiyonu durur |
| Kapalı | M09–M13 | Ayrı evet. M09, M04 sonrası. M10, M04 ve M09 sonrası |

## Yazılacak maddeler

Her biri **ONAY GEREKLİ**.

### M01 — Denetim maskesi

- Kaynak kural: `lib/order-engine/audit.ts` içindeki alan adı maskesi. Dosya kopyalanmaz.
- Mevcut yer: `server/lib/coreAudit.js`, fonksiyon `logAudit`.
- İş: Üst alandaki ad `apiKey`, `secret`, `password`, `token`, `authorization`, `bearer`, `credential` veya `card` ise değer yazılmaz. `secretsRedacted` etiketi tek başına maske sayılmaz.
- Bağımlılık: Yok.
- Yan etki: Denetim dosyasındaki yeni kayıtlarda bu alanlar boşalır. Eski kayıtlar durur. Sipariş durumu değişmez. İç içe metin bu maddede taranmaz.
- Geri alma: `logAudit` önceki gövdesine döner. Yeni test silinir.
- Test: Anahtar `apiKey` ise değer dosyada yok. Anahtar `note` ise metin durur. Satış `"0"`.

### M02 — İstemci alan reddi

- Kaynak kural: `lib/order-engine/security.ts` içindeki `rejectClientOrderModification`. `sanitizeClientOrderPatch` yazılmaz.
- Mevcut yer: `server/lib/commerce/commerceValidation.js`, fonksiyon `rejectClientTotals`. Çağıranlar `checkoutService.js` ve `cartService.js`.
- İş: Red listesine `paymentStatus`, `supplierCost`, `supplierId`, `margin`, `total`, `items`, `shipping`, `tax`, `discount` eklenir. Geçerli adres alanı durur. Müşteri ayrımı `commerceGuards.assertCustomerResourceAccess` içinde kalır.
- Bağımlılık: Yok. M03 bundan sonra gelir.
- Yan etki: Bu alanları gönderen istek 400 olur. Sunucu fiyatı ve sepet kalemi yolu değişmez.
- Geri alma: Eklenen anahtarlar listeden çıkar. `rejectClientTotals` önceki haline döner.
- Test: `paymentStatus`, `supplierCost`, `total`, `items` için 400. Geçerli adres ve sunucu fiyatlı kalem durur. Başka müşteri 403.

### M03 — Müşteri projeksiyonu

- Kaynak kural: `lib/order-engine/customerView.ts`. `BuzzardOrder` tipi kullanılmaz.
- Mevcut yer: `server/lib/commerce/orderService.js`, fonksiyon `mapOrder`. Müşteri yolu `getOrder`.
- İş: Yalnızca müşteri yanıtından `metadata` çıkar. `mapOrder` yönetici okumasını daraltmaz. Kalemde tedarikçi maliyeti yoksa alan uydurulmaz.
- Bağımlılık: M02.
- Yan etki: Müşteri sipariş yanıtının şekli değişir. Yönetici yanıtı aynı kalır. Tutar değişmez.
- Geri alma: Müşteri yolu yine `mapOrder` döner.
- Test: Müşteri yanıtında `metadata` yok. Yönetici okuması `metadata` tutar. Başka müşteri 403. Toplam sunucu toplamıdır.

### M04 — Bilinen ülke kodu

- Kaynak kural: `lib/trade-route-fulfillment/targetCountry.ts` içindeki iki harf ve bilinen ülke kontrolü. Pazar eşitlemesi ve boş ülkenin DE olmaması bu madde değildir.
- Mevcut yer: `lib/market/countries.ts`, fonksiyon `getDeliverableMarketCountry`. Checkout `checkoutService.js` içinde `validateAddress`.
- İş: İki harf olmayan veya teslimat listesinde olmayan kod reddedilir. `shippingAddr.country || "DE"` satırı değişmez. Fiyat ve vergi formülü değişmez.
- Bağımlılık: Yok. M09 ve M10 bunu bekler.
- Yan etki: Bugün iki karakter olup listede olmayan kod 400 olur. Boş ülke bugünkü DE davranışında kalır. Bilinen iki farklı ülke bugünkü fiyatta kalır.
- Geri alma: Yeni kontrol çağrısı kaldırılır. `validateAddress` önceki kuralına döner.
- Test: `DEU` ve listede olmayan kod red. `DE` ve listedeki başka ülke kabul. Boş ülke bu maddede DE kalır.

### M05 — Salt okunur çelişki kontrolü

- Kaynak kural: `lib/fulfillment-control-tower/matrix.ts`. Dosya import edilmez.
- Mevcut yer: `server/lib/commerce/orderService.js`, fonksiyon `transitionOrderStatus`. Yeni fonksiyon onun yanına yazılır. Onu çağırmaz.
- İş: Aktif durum adlarıyla salt okuma. Sevk var takip yok uyarısı üretir. `SUPPLIER_PENDING` ve `SANDBOX_ACCEPTED` kopyalanmaz. Sipariş satırı güncellenmez.
- Bağımlılık: Yok.
- Yan etki: Yeni uyarı nesnesi. `commerce_orders` yazılmaz. Satış kilidi değişmez.
- Geri alma: Yeni fonksiyon ve testi silinir. `transitionOrderStatus` durur.
- Test: Aktif sevk durumunda takip yoksa uyarı. İptal kaydı açık rezervasyonla uyarı. Sipariş satırı aynı. Ücretli geçiş `PAYMENT_NOT_LIVE` kalır.

### M06 — Salt okunur rota sınıfı

- Kaynak kural: `lib/trade-route-fulfillment/tradeRoute.ts` içindeki sınıf adı. Vergi ve gümrük bayrakları yazılmaz.
- Mevcut yer: `lib/market/countries.ts`. Vergi `lib/market/tax.ts` fonksiyon `getMarketTaxRate` ve `server/lib/commerce/taxProvider.js` fonksiyon `calculateTax`. İkisi de değişmez.
- İş: Aynı ülke, AB içi ve AB dışı adı `lib/market` listesinden okunur. `requiresDutyAssessment` ve `requiresVatAssessment` yoktur. `precheck.ts` alınmaz.
- Bağımlılık: Yok. M04 ile aynı ülke listesini kullanır, onu beklemek zorunda değildir.
- Yan etki: Yeni salt okunur fonksiyon. Vergi oranı ve checkout tutarı değişmez.
- Geri alma: Yeni fonksiyon silinir.
- Test: Aynı ülke gümrük tutarı üretmez. Bilinmeyen kod `calculateTax` sonucunu değiştirmez. Bilinmeyen ülkede `taxProvider` kesmeye devam eder.

### M07 — Olay satırı

- Kaynak kural: `lib/order-engine/events.ts`. RAM listesi alınmaz.
- Mevcut yer: `server/lib/coreAudit.js`, fonksiyon `logAudit`.
- İş: Olay adı mevcut denetime yazılır. Gövde M01 maskesinden geçer.
- Bağımlılık: M01.
- Yan etki: Denetim dosyasına yeni satır eklenir. Sipariş durumu değişmez.
- Geri alma: Olay yazan çağrı kaldırılır. M01 maskesi ayrıca geri alınmaz.
- Test: Olay satırı denetim dosyasında durur. Süreç yeniden başlayınca kayıt durur. Gizli alan maskelenir.

### M08 — Kuruş toplama

- Kaynak kural: `lib/market-engine/money.ts` içindeki `addMoney`, `subtractMoney`, `multiplyMoney`. `netFromGross` ve `grossFromNet` yazılmaz.
- Mevcut yer: `server/lib/commerce/commerceValidation.js`, fonksiyon `roundMoney`.
- İş: Kuruş toplama `roundMoney` yanında durur. Onun yerine geçmez. EUR iki hane kalır. HUF ve KWD tablosu vergiye bağlanmaz.
- Bağımlılık: M02 ve M04 bittikten sonra. Vergi maddeleri kapalı kalır.
- Yan etki: Yeni fonksiyon çağrılmazsa tutar değişmez. Çağrılırsa yalnızca toplama kuruşa yuvarlanır. `calculateTax` ve `getMarketTaxRate` aynı kalır.
- Geri alma: Yeni fonksiyonlar silinir. `roundMoney` önceki gövdesinde kalır.
- Test: 0,1 + 0,2 iki haneli EUR. `calculateTax` dönüşü öncekiyle aynı. Satış `"0"`.

## Kapalı maddeler

Bunlar da **ONAY GEREKLİ**. Varsayılan **KAPALI**. İkinci evet yoksa kod yazılmaz.

### M09 — Boş ülke ve bilinmeyen menşe

- Kaynak kural: `fulfillmentOrigin.ts` ve checkout içindeki `shippingAddr.country || "DE"`. `@/lib/supplier-engine` import edilmez.
- Mevcut yer: `checkoutService.js`. Ülke listesi `getDeliverableMarketCountry`.
- İş: Boş ülke sessizce DE olmaz. Bilinmeyen menşe DE yazılmaz.
- Bağımlılık: M04.
- Yan etki: Boş adresli checkout fiyatı ve vergisi değişir. Bu yüzden kapalıdır.
- Geri alma: `|| "DE"` satırları geri konur.
- Test: Onaydan sonra boş ülke 400. `DE` açıkça gelirse bugünkü fiyat. Tedarikçi siparişi oluşmaz.

### M10 — Ülke eşitliği

- Kaynak kural: `resolveTargetCountry` içindeki pazar ile teslimat ülkesi farkı.
- Mevcut yer: `checkoutService.js`. Pazar `lib/market`.
- İş: İki bilinen ülke farklıysa red. `de-DE` pazar kimliği ülke sayılmaz.
- Bağımlılık: M04, M09.
- Yan etki: Çapraz teslimat kesilir. Ürün kararı olmadan açılmaz.
- Geri alma: Eşitlik kontrolü silinir. M04 ülke kodu kontrolü durabilir.
- Test: Onay yokken iki ülke bugünkü fiyatı verir. Onay varsa fark 400. Aynı ülke kabul.

### M11 — Olay kaydı, kapatma yok

- Kaynak kural: `incidents.ts` parmak izi. Dosya import edilmez. `acknowledgeIncident` ve otomatik çözüm yazılmaz.
- Mevcut yer: `coreAudit.logAudit`. Durum `transitionOrderStatus` ve `fulfillmentPipeline.js`.
- İş: Ancak aktör kimliği zorunluysa salt okunur denetim satırı. Sevkiyat durumu değişmez.
- Bağımlılık: M01, M07.
- Yan etki: Yetkisiz kapatma yazılırsa açık hata silinir. Bu yüzden kapalıdır.
- Geri alma: Yeni satır türü kaldırılır.
- Test: Yetkisiz istek durum değiştirmez. `PASS` kayıt açmaz. Aynı parmak izi ikinci açık kayıt açmaz.

### M12 — Sevkiyat etiketi

- Kaynak kural: `lib/market-engine/shipping.ts`. Dosya kopyalanmaz.
- Mevcut yer: `lib/market/shipping.ts` fonksiyon `calculateMarketShipping`. Sunucu `shippingProvider.calculateShipping`.
- İş: Etiket fiyat fonksiyonuna bağlanmaz. Kayıtsız ülkeye dropshipping yazılmaz.
- Bağımlılık: Yok.
- Yan etki: Fiyat değişirse checkout bozulur. Bu yüzden kapalıdır.
- Geri alma: Etiket fonksiyonu silinir. Fiyat fonksiyonları durur.
- Test: Etiket çıktısı `calculateMarketShipping` ve `calculateShipping` tutarını değiştirmez.

### M13 — Tedarikçi bölgesi

- Kaynak kural: `lib/market-engine/supplier.ts`. Dosya kopyalanmaz.
- Mevcut yer: `orderService.submitSupplierOrder`.
- İş: Bilinmeyen ülke EU olmaz. Fonksiyon `submitSupplierOrder` çağırmaz.
- Bağımlılık: Yok.
- Yan etki: Sipariş yoluna bağlanırsa satış kilidi delinir. Bu yüzden kapalıdır.
- Geri alma: Bölge fonksiyonu silinir.
- Test: Bilinmeyen ülke `EU` döndürmez. Çağrı tedarikçi siparişi oluşturmaz. Dönüş `supplier_order_blocked`.

## Uygulanmayacaklar

Bunlar için kod yazılmaz. Onayları da uygulama açmaz.

| Kimlik | Konu | Neden |
|---|---|---|
| N01 | `sanitizeClientOrderPatch` | Yasak olmayan alanı kaydın üzerine yazar |
| N02 | `incidents.ts` dosyası ve otomatik kapatma | Yetki yok. `persistentStore.js` bu dalda yok |
| N03 | `precheck.ts`, vergi bayrakları, `netFromGross` | Sabit oran ve ikinci vergi hesabı |
| N04 | `analytics.ts` | Sıfır kontrol yüzde 100 başarı sayar |
| N05 | Kontrol kulesi `audit.ts` | `coreAudit` aynı işi tutar |
| N06 | `returns.ts` ve `customerRefundEngine.js` | İade kaydı `returnsRma`. İade motoru reddedilmiş |
| N07 | `availability.ts` | `countryAvailability` kanıtı yok |
| N08 | `createOrder.ts`, iki `payment.ts`, `paymentSandbox.js`, `officialPaymentIngress.js` | Tahsilat ve ikinci sipariş yolu |
| N09 | `lib/order-engine`, `lib/market-engine`, `lib/inventory-engine`, `lib/product-engine`, `lib/supplier-engine`, `lib/fulfillment-control-tower` | İkinci mimari |
| N10 | Satış kilidi, canlı ödeme, deploy, merge | Kilit `"0"` kalır |

## Onay çizelgesi

| Madde | Onay | Varsayılan |
|---|---|---|
| M01 Denetim maskesi | Gerekli | Kapalı |
| M02 Alan reddi | Gerekli | Kapalı |
| M03 Müşteri projeksiyonu | Gerekli | Kapalı |
| M04 Bilinen ülke | Gerekli | Kapalı |
| M05 Çelişki kontrolü | Gerekli | Kapalı |
| M06 Rota sınıfı | Gerekli | Kapalı |
| M07 Olay satırı | Gerekli | Kapalı |
| M08 Kuruş toplama | Gerekli | Kapalı |
| M09 Boş ülke | Gerekli, ikinci evet | Kapalı |
| M10 Ülke eşitliği | Gerekli, ikinci evet | Kapalı |
| M11 Olay kapatma kaydı | Gerekli, ikinci evet | Kapalı |
| M12 Sevkiyat etiketi | Gerekli, ikinci evet | Kapalı |
| M13 Tedarikçi bölgesi | Gerekli, ikinci evet | Kapalı |
| N01–N10 | Uygulanmaz | Kapalı |

İlk uygulama dalgası ancak M01–M08 içinden açıkça evet denen maddelerdir. M09–M13 bu evetin içinde sayılmaz.
