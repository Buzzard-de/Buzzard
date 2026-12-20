# Bağımlılık haritası

Ok, bir sonraki işin başlaması için gereken önceki karardır. Hukuki sorular birbirinin cevabı değildir.

## Kilit

`render.yaml` ve `server/lib/salesMode.js` her ticari yazmadan önce durur. `server/lib/salesSafetyGate.js` satış anahtarı açılsa bile on bir koşul ister. İsviçre kapıları bu on bir koşulun içinde yoktur. Satış kilidi, İsviçre kararı tamam diye açılmaz.

## Vergi zinciri

`data/buzzard_europe_countries.json` → `lib/market/source.ts` → `lib/market/tax.ts` vitrin tahminini besler.

`data/standard-vat.json` → `server/lib/commerce/taxProvider.js` → `server/lib/commercialIntegrations.js` ve `server/lib/commerce/checkoutService.js` tahsilat kapısını besler.

CH vitrin kaydı, tahsilat dosyasına bağlı değildir. Checkout, adres ülkesini vitrin listesinden geçirir, sonra tahsilat dosyasına sorar. CH bu iki kontrolde ayrı sonuç verir: adres geçebilir, vergi durdurur.

`server/lib/pricing/isolatedMarketPrices.js` kendi oran argümanına bağlıdır. İki vergi dosyasından da okumaz.

## Fiyat zinciri

`server/lib/pricing.js` alış fiyatına bağlıdır. Kur, `server/lib/commercialIntegrations.js` içindeki `getExchangeRate` sonucuna bağlıdır. Bu sonuç farklı para biriminde bugün tutar vermez. CHF fiyat, kur kararı olmadan EUR fiyattan türetilemez.

PBV karşılaştırma fiyatı, bugün olmayan bir fiyat geçmişine bağlıdır. Geçmiş, açık soru 8 ve 10 kapanmadan ilan kuralı olmaz.

## Ürün zinciri

`server/lib/pim/productValidation.js` kimlik kalitesine bağlıdır. Uygunluk kapısı, katalog kimliği ve sınıf alanına bağlıdır. Sınıf, açık soru 3 ve 4’e bağlıdır. Kozmetik kapısı soru 12–19’a, cihaz kapısı soru 20–24’e, madde kapısı soru 26, 27, 30 ve 31’e, pil kapısı soru 28’e, ambalaj kapısı soru 29’a bağlıdır.

İthalatçı alanı soru 1, 2, 5 ve 7’ye bağlıdır. Soru 25, eski VREG atfı ile cihaz kapısının aynı metne bağlanıp bağlanmayacağını tutar. Cihaz kapısı bu soru açıkken tek bertaraf kuralı uygulayamaz.

## Sipariş zinciri

`checkoutService.validateCheckout` stok, adres, kargo ve vergiye bağlıdır. Vergi `ok` değilse sipariş `READY` olmaz. `orderService` satış kilidine bağlıdır. Tedarikçi siparişi `supplierSafetyGate` ve `commerceGuards` üzerinden aynı kilide bağlıdır.

## Lojistik zinciri

Checkout `server/lib/commerce/shippingProvider.js` kullanır. Vitrin `lib/market/shipping.ts` kullanır. `server/lib/shippingEngine.js` üçüncü hesabı tutar. Üçü birbirini çağırmaz. `logisticsFulfillment.js` veri tabanı hizmetine bağlıdır. Canlı taşıyıcı bu dörde bağlı değildir.

`customsAi.js` `productValidator.validateCustoms` ve `productAi.enqueueReview` çağırır. Sipariş servisi bu tahmini otomatik kabul etmez. Bağ kurulmamıştır.

## Onay zinciri

`controlCenter.createApproval` insan kimliği ister ve yapay aktörü reddeder. `goLiveApproval` hazırlık anlık görüntüsü yazar ve satış anahtarını değiştirmez. İsviçre uzman kararı bu iki kayda yazılmaz. Yeni kuyruk, bu iki kaydın davranışını bozmadan ayrı durmalıdır. Ayrı kuyruk bu planda açılmaz.

## Veri

`customerPrivacyReadiness` ve `identitySecurity.createPrivacyRequest` mevcut hesap akışıdır. DSG kararı bu tablolara alan eklemeden durabilir. Alan eklemek göç ister. Göç bu planın dışındadır.

## Dosya yasağı

Şu yollar bir sonraki uygulama adımında da değişmeden kalır, ayrı onay yazılmadıkça:

- `audit-output/switzerland-phase1/`
- `audit-output/switzerland-phase2/`
- `audit-output/switzerland-phase2-corrections/`
- `audit-output/switzerland-phase2-final-source-audit/`
- `data/standard-vat.json`
- `render.yaml` içindeki satış değeri
