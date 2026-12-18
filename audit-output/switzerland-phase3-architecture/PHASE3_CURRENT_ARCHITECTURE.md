# Mevcut mimari

Okuma: 18 Aralık 2026, Europe/Berlin. Bu belge kodu değiştirmez. Yollar bu çalışma ağacındaki dosyalardır.

## Satış kilidi

`render.yaml` satır 118 ve 233, `BUZZARD_SALES_ENABLED` değerini `"0"` tutar. `server/lib/salesMode.js` bu değer `"1"` değilse satışı kapalı sayar. `"1"` olsa bile `server/lib/salesSafetyGate.js` içindeki on bir koşulun hepsi doğru olmadan `allowed` olmaz. Koşullar ürün kaynağı, ödeme, tedarikçi, sevkiyat, takip, iade, geri ödeme, uçtan uca test, güvenlik kapısı ve çalışma sağlığıdır. Acil durdurma `BUZZARD_EMERGENCY_STOP=1` satışı ayrıca kapatır.

## Market

Vitrin ülkeleri `data/buzzard_europe_countries.json` içindedir. `lib/market/source.ts` bu dosyayı ve `data/buzzard_europe_shipping.json` dosyasını okur. `lib/market/countries.ts` teslim edilebilir ülkeyi seçer. `AR` dil kaydıdır, teslim ülkesi değildir. Varsayılan ülke `DE`’dir.

İsviçre kaydı aynı dosyada `code: CH`, `currency: CHF`, `locale: de-CH`, `taxModel: Swiss VAT`, `taxRate: 0.081` olarak durur. Bu sayı vitrin kaydıdır. Tahsil edilebilir vergi oranı diye işaretlenmemiştir.

## Vergi

Tahsilat yolu `server/lib/commerce/taxProvider.js` dosyasıdır. Oranları `data/standard-vat.json` dosyasından okur. Tablo 27 AB kodu taşır. `CH` anahtarı yoktur. Bilinmeyen ülke `tax_rate_unknown` ve `blocked: true` döner. Bilinen ülkede bile sonuç `currency: EUR`, `chargeable: false`, `vatRateVerified: false`, `dryRun: true` ve `estimateOnly: true` taşır.

`server/lib/commercialIntegrations.js` aynı temeli çağırır ve `legalStatus: NEEDS_LEGAL_REVIEW`, `chargeable: false` yazar. Dış vergi adresi tanımlıysa da tutar üretmez, `tax_provider_configured` döner.

`server/lib/commerce/checkoutService.js` `validateCheckout` içinde ülke vitrin listesinde yoksa adresi reddeder. Ülke listede varsa vergi sağlayıcısını çağırır. Vergi `ok` değilse ödemeyi `BLOCKED` yapar. CH vitrin listesinde olduğu için adres adımını geçebilir ve vergi adımında durur.

`server/lib/pricing/isolatedMarketPrices.js` ülke oranını çağıran taraftan alır. Eksik ülke `unknown_country` olur. Bu dosya `standard-vat.json` dosyasını okumaz ve CH oranı gömmez.

Vitrin tahmini `lib/market/tax.ts` içindedir. `getMarketTaxRate` ülke kaydındaki `taxRate` değerini, kayıt yoksa `0.19` değerini döner. CH kaydı olduğu için vitrin 0.081 okur. Bu fonksiyon `chargeable` alanı taşımaz.

## Fiyat

`server/lib/pricing.js` satış fiyatını alış, yüzde marj ve para biriminden üretir. Varsayılan para birimi `EUR`’dur. Karşılaştırma fiyatı, 30 gün koşulu veya CHF ayrıntı fiyatı bu dosyada yoktur.

`server/lib/pim/priceStockSafety.js` kabul edilen para birimleri arasına `CHF` kodunu koyar. Kur tablosu değildir.

`server/lib/commercialIntegrations.js` `getExchangeRate` aynı para biriminde 1 döner. Farklı para biriminde, kur adresi yoksa tutar üretmez.

## Ürün

`server/lib/pim/productCore.js` ürün çekirdeğidir. `server/lib/pim/productValidation.js` SKU, EAN, marka, başlık, açıklama, kategori, görsel, fiyat, stok ve tedarikçi alanına bakar. Kozmetik dosyası, elektrikli cihaz işareti, pil, madde kısıtı veya ithalatçı rolü bu kontrolde yoktur.

`server/lib/productValidator.js` gümrük alanını biçim olarak kabul eder: GTIP, TARIC, menşe, oran, kısıt bayrağı ve inceleme. Alan boşsa geçer sayılır.

`server/lib/customsAi.js` kategori ve addan kaba GTIP tahmini üretir. Kaynak `heuristic_demo`’dur. Güven düşükse insan incelemesi kuyruğuna yazar. Tahmini kesin tarife diye işaretlemez. Varsayılan menşe ipucu `DE`’dir.

Katalog kimlikleri `docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.md` içindeki üst düzey `YES` satırlarıdır. `cat-41` yoktur.

## Tedarikçi

`server/lib/supplierIntegrationHub.js` ve `server/lib/supplier/` adaptörleri içe aktarma, sağlık ve hazırlık kapılarını tutar. `server/lib/supplier/supplierSafetyGate.js` satış kapalıyken veya `BUZZARD_SUPPLIER_ORDERS_ENABLED` `"1"` değilken tedarikçi siparişini bloklar. Canlı çekim ayrıca `REAL_SUPPLIER_LIVE_IMPORT` ister. Bu kapı İsviçre ürün uygunluğu taşımaz.

## Sipariş ve stok

`server/lib/commerce/orderService.js` ticari siparişi satış kapalıyken kurmaz. `server/lib/commerce/commerceGuards.js` bu kilidi sipariş ve tedarikçi gönderiminde uygular.

`server/lib/wmsInventory.js` depo ülke kodunu yazar. Varsayılan kod, gövde ülke vermezse `DE`’dir. İsviçre iade veya pil toplama yeri bu modülde yoktur.

## Lojistik

Üç ayrı hesap vardır.

- Vitrin: `lib/market/shipping.ts` ve `data/buzzard_europe_shipping.json`. CH için ücretsiz eşik 129 ve ağırlık kademeleri yazılıdır. Dosyada para birimi alanı yoktur.
- Kurallar: `server/lib/shippingEngine.js` ve `data/buzzard_shipping_rules.json`. Para birimi `EUR`’dur. CH ek ücreti 4.99’dur. Teslim alma yalnız `DE`’dir.
- Ödeme: `server/lib/commerce/shippingProvider.js`. Para birimi `EUR`’dur. Ülke `DE` değilse fiyata 5 ekler. `dryRun: true`, `shipmentCreated: false`, `liveCarrier: false` döner. Checkout bu sağlayıcıyı çağırır.

`server/lib/logisticsFulfillment.js` veri tabanındaki taşıyıcı hizmetini ülke metnine göre süzer. Canlı gümrük beyanı bu fonksiyonda yoktur.

## Müşteri verisi

`server/lib/customer/customerPrivacyReadiness.js` hesap dışa aktarma ve silme isteği yolunu yazar. Silme bayraktır, otomatik silme kapalıdır ve insan onayı ister. Modül GDPR hazırlığı olarak adlandırılmıştır. İsviçre DSG temsilcisi, dil veya yurt dışı aktarım kararı bu dosyada yoktur.

`server/lib/identitySecurity.js` `createPrivacyRequest` yalnız `export` ve `delete` kabul eder ve `identity_privacy_requests` tablosuna yazar.

## Denetim kaydı

`server/lib/coreAudit.js` `server/data/audit-log.json` dosyasına son 5000 kaydı yazar ve gizli alanları maskeler. `server/lib/audit.js` ayrı bir kayıt yoludur. İkisi İsviçre uyum olayı için ayrı bir şema taşımaz.

## Onay

`server/lib/controlCenter.js` `core_approvals` tablosuna bekleyen onay yazar. Yapay aktör onaylayamaz. Onaylayan insan kimliği boşsa `HUMAN_APPROVER_REQUIRED` döner. Bu kuyruk yapay görevler içindir.

`server/lib/commerce/goLiveApproval.js` `commerce_go_live` kaydı açar. `PRODUCTION_SAFETY_LOCK` sabiti doğrudur. Onay satışı kendiliğinden açmaz. Yorum bunu söyler.

İsviçre hukuk soruları için ayrı bir onay kuyruğu kodda yoktur.
