# İsviçre ülke denetimi — Faz 1

Denetim tarihi: 18 Aralık 2026, Europe/Berlin.

Kayıt: dal `cursor/approval-gate-tests-c293`, HEAD `bcdeeabaa65f158c14d51bb01479191131082b55`. Çalışma ağacı denetime başlamadan temizdi. `render.yaml` içinde `BUZZARD_SALES_ENABLED` değeri `"0"`. `server/lib/salesMode.js` bu değer `1` değilse satışı kapalı tutar.

Bu dosya üretim kodunu değiştirmez. AB-27 tablosu `data/standard-vat.json` yerinde durur. İsviçre canlı satışa açılmadı.

## Ülke kimliği

| Alan | Değer | Kaynak durumu |
| --- | --- | --- |
| Ülke kodu | CH | Depoda vitrin ülkesi olarak var |
| ISO alpha-2 | CH | Ayrı bir ISO tablosu yok. Vitrin kodu CH |
| ISO alpha-3 | CHE | Depoda alan yok |
| Para birimi | CHF | Vitrin satırında CHF. Tahsilat motoru EUR yazar |
| Telefon | +41 | Depoda alan yok |
| Alan adı | .ch | Depoda alan yok |
| Başkent | Bern | Depoda alan yok |
| Diller | Almanca, Fransızca, İtalyanca, Romanşça | Vitrin tek dil yuvası kullanır: `de`, yerel `de-CH` |

## AB-27 ile vitrin listesi aynı şey değildir

AB-27 tahsilat tablosu `data/standard-vat.json` içindedir. 27 kod vardır. Yunanistan bu tabloda `EL` kodudur. İsviçre bu dosyada yoktur.

Vitrin listesi `data/buzzard_europe_countries.json` içindedir. 42 satır vardır. Bunların içinde AB üyeleri, AB dışı ülkeler, `AR` adlı dil yuvası ve `CH` vardır. Bu liste teslimat ülkesi seçimini besler. Tahsilat tablosunu beslemez.

`server/lib/commerce/taxProvider.js` ülke kodunu bu 27’lik tablodan okur. Oran yoksa `tax_rate_unknown` döner, `chargeable: false` kalır ve kur `EUR` yazar. Oranlar `UNVERIFIED_SNAPSHOT` ve `NEEDS_LEGAL_REVIEW` durumundadır. Canlı vergi servisi yoktur.

`server/lib/commerce/checkoutService.js` CH adresini vitrin listesinde bulduğu için ülke kodunu tanır. Vergi adımında oran yoktur. Ödeme adımına geçmeden `BLOCKED` olur. Bu davranış, İsviçre’nin satışa açık olduğu anlamına gelmez.

## Modül denetimi

Durum sözlüğü: `VAR` kod ve test izi var. `KISMI` bir parça var, İsviçre kapsamı yok veya doğrulanmamış. `YOK` modül veya ülke kaydı yok. `KILITLI` satış, canlı bağlaç veya hukuk onayı kapalı.

### 1. Country / Market Engine — KISMI

Dosyalar: `data/buzzard_europe_countries.json`, `data/buzzard_europe_shipping.json`, `lib/market/source.ts`, `lib/market/countries.ts`, `lib/market/types.ts`, `lib/market/context.tsx`, `lib/market/country-names.ts`, `lib/market/delivery.ts`.

Yapı: ülke kodu, ad, bayrak, tek dil, para birimi, yerel, vergi modeli, tek oran, teslim günü, RTL.

CH satırı okundu: ad `Schweiz`, dil `de`, yerel `de-CH`, para `CHF`, model `Swiss VAT`, oran `0.081`, teslim `3–6 Werktage`.

Eksik: alpha-3, telefon, alan adı, başkent, dört dil, kanton, indirimli oran, konaklama oranı. Teslim gününün taşıyıcı sözleşmesi yok.

Testler: `server/__tests__/m04CountryValidation.test.mjs`, `m06MarketRouteClass.test.mjs`, `m09CountryCodeStatus.test.mjs`, `m10CountryEquality.test.mjs`. Bu testler CH için ayrı bir İsviçre vergi dosyası doğrulamaz. Bu turda yeniden koşulmadı.

Aynı dosyada Lihtenştayn `Swiss VAT` modeliyle `0.19` oran taşır. ESTV, Lihtenştayn’ı İsviçre KDV alanı içinde sayar. %19 Almanya oranıdır. Bu satır bu fazda değiştirilmedi. İsviçre işine karıştırılmadan ayrıca hukuk onayına bırakılır.

### 2. VAT / Tax Engine — KISMI, tahsilat kapalı

Dosyalar: `data/standard-vat.json`, `server/lib/commerce/taxProvider.js`, `server/lib/commercialIntegrations.js`, `lib/market/tax.ts`.

AB-27: 27 standart oran, doğrulanmamış anlık görüntü, ücretlendirilemez, hukuk incelemesi gerekir. Test izi `server/__tests__/internalCompletionLocks.test.mjs` içindedir. DE için `legalStatus` beklenen değer `NEEDS_LEGAL_REVIEW` olarak yazılmıştır.

İsviçre: vitrin `0.081` gösterir. Bu sayı, ESTV’nin 18 Aralık 2026’da yayımlanan normal oranıyla aynıdır. Kodda ESTV kaynağı, yürürlük tarihi ve indirimli oran yoktur. Tahsilat motoru CH için oran bulamaz ve kasayı durdurur. Para birimi tahsilatta EUR kalır.

Eksik: %2,6 ve %3,8, ürün sınıfı, CHF 5’lik alınmayan vergi, posta siparişi eşiği CHF 100.000, temsilci, girdi vergisi. Bu kurallar üretime yazılmadı.

### 3. Customs AI — KISMI, İsviçre tarifesi yok

Dosya: `server/lib/customsAi.js`.

AB izi: kategori veya addan `8708` ya da `6204` tahmini, TARIC benzeri sonek `9090`, `duty_rate: null`, `review_required: true`. Metin bunun hukuk veya tarife kesinliği olmadığını söyler.

İsviçre: Tares, Passar ve e-dec bağlı değildir. Sanayi gümrük vergisinin 1 Ocak 2024’te kalkması koda işlenmemiştir. Fasıl düzeyindeki bu kural, bir SKU’nun tarife numarası yerine geçmez. Tarım ve balık ürünleri bu kaldırmanın dışındadır.

### 4. Pricing Engine — VAR, ülke maliyeti yok

Dosyalar: `server/lib/pricing.js`, `server/lib/commerce/pricingIntegration.js`.

Korunan kural: varsayılan markup %38, taban marj %12. `quotePrice` önerir, fiyat yazmaz. Yapay zeka fiyat yazamaz. `applyPriceChange` canlı değildir.

Eksik: CHF zorunluluğu, EUR/CHF kuru, gümrük, taşıma, pazar yeri komisyonu ve İsviçre iade rezervi ayrı girdi olarak tanımlı değildir. Fonksiyon bu kalemleri çağıran gönderirse toplar. İsviçre için yeni oran üretilmedi.

Kur: `commercialIntegrations.getExchangeRate` aynı para biriminde 1 döner. Farklı birimde, sağlayıcı adresi yoksa `rate: null` döner. EUR/CHF değeri bu depoda yoktur.

### 5. Shipping / Logistics Engine — KISMI, iki ayrı rakam

Vitrin: `lib/market/shipping.ts` ve `data/buzzard_europe_shipping.json`. CH için ücretsiz gönderim eşiği 129, kademeler 12,99 / 18,99 / 29,99 / 44,99. Para birimi alanı yok.

Sunucu: `server/lib/commerce/shippingProvider.js`. DE dışı her ülkeye standart 4,99 üzerine 5 ekler, para birimi EUR, kuru deneme, taşıyıcı yok.

Kayıt: `server/lib/logistics/shippingConnectorRegistry.js`. Markalar dhl, dpd, ups, gls, hermes. Hepsi `live: false`, para birimi EUR. Swiss Post yoktur.

Swiss Post’un Ocak 2026 işletme listesi ayrı bir belgedir. Vitrin rakamlarıyla aynı değildir. Bu fazda vitrin rakamı değiştirilmedi.

### 6. Supplier Integration Engine — KILITLI

Dosyalar: `server/lib/supplier/localFeedNormalizer.js`, `supplierIdentity.js`, `xmlSupplierAdapter.js`, `sandboxPimOfferFlow.js`, `server/lib/adapters/tecdocSandboxService.js`.

`commercialIntegrations.importSupplierFeed` ürün sayısını 0 yazar. TecDoc, lisans ve anahtar olmadan `license_and_api_required` döner. İsviçre tedarikçi kaydı, stok akışı ve sözleşme yoktur. Bu turda hiçbir firmaya yazılmadı.

### 7. Product Engine — VAR, CH profili yok

Dosyalar: `server/lib/pim/productValidationPipeline.js`, `productValidationReport.js`, `fitmentSchema.js`, `machineryAttributes.js`, `googleMerchantPrep.js`, `server/lib/productValidator.js`.

Ürün dili `product_translations.locale` ile tutulur. `de-CH`, `fr-CH`, `it-CH` ve Romanşça ürün metni bu denetimde aranmadı ve üretilmedi. Gümrük alanı serbest metindir. İsviçre tarife veya ürün güvenlik sınıfı yoktur.

### 8. Category Engine — VAR, dört dil yok

Dosyalar: `lib/categories/i18n.ts`, `server/lib/pim/categoryResolver.js`, `server/lib/taxonomyCanonical.js`, `data/buzzard_categories.json`, `public/taxonomy/`.

Kategori ağacı ülke değil dil taşır. Almanca, Fransızca ve İtalyanca arayüz dosyaları vardır. Bunlar İsviçre ülke varyantı değildir. Romanşça kategori dosyası yoktur. Başka dilden doldurma yapılmadı.

### 9. Inventory Engine — VAR, CH depo yok

Dosyalar: `server/lib/commerce/stockBuyGate.js`, `server/lib/pricing.js` içindeki `applySafetyStock`.

Stok, satış kapısı ve emniyet stoğu ülkeye göre ayrılmaz. İsviçre deposu, konsinyasyon veya gümrük antreposu kaydı yoktur.

### 10. Order Engine — VAR, CH kasada durur

Dosyalar: `server/lib/commerce/orderService.js`, `checkoutService.js`, `commerceValidation.js`, `server/core/commerceConstants.js`.

Teslim edilemez kod kümesi yalnız `AR` içerir. CH bu kümeye alınmamıştır, çünkü vitrin listesindedir. Vergi oranı olmadığı için doğrulama `tax_rate_unknown` ile bloke olur. Sipariş tipi ve durum makinesi ülkeye özel bir İsviçre akışı taşımaz. Satış kapalıyken ayrıca `sales_disabled` vardır.

### 11. Payment Integration — KILITLI

Dosya: `server/lib/commerce/paymentService.js`.

Sağlayıcılar mock, Stripe ve PayPal. İkisi de `realMoneyMovement: false` ve bu yapılandırmada 403 döner. Varsayılan para birimi EUR. TWINT, PostFinance, QR-bill ve İsviçre kart sözleşmesi yoktur. Galaxus’un kendi mağaza sayfası TWINT’i Galaxus müşterisi için yazar. Bu, Buzzard’ın TWINT bağlaçına sahip olduğu anlamına gelmez.

### 12. Returns / Refund Engine — VAR, İsviçre hukuku yok

Dosyalar: `server/lib/returnsRma.js`, `server/lib/customer/customerReturnReadiness.js`, `server/plugins/returnsRmaPlugin.js`.

Akış: talep, inceleme, iade, değişim, garanti kaydı. Süre, ülke ve cayma nedeni alanı bir AB direktifine veya İsviçre OR maddesine bağlı değildir. Para iadesi ödeme köprüsüne bırakılır. Canlı para hareketi yoktur.

AB’deki 14 günlük cayma, İsviçre çevrimiçi satışı için kmu.admin.ch üzerinde genel hak olarak durmaz. Buzzard’ın kendi cayma sözü verilmeden yazılmamalıdır. Bu söz bu fazda yazılmadı.

### 13. Marketplace Integration — KISMI, CH kanalı yok

Dosya: `server/lib/marketplace/marketplaceConnectorRegistry.js`.

Kanallar ve ülkeler: Amazon DE, eBay DE, Kaufland DE/AT/CZ/SK/PL, Allegro PL, bol NL/BE, Cdiscount FR, OTTO DE, eMAG RO/BG/HU, Skroutz GR, Google Shopping DE, Trendyol TR. Çağrı sandbox’tır, ilan yayını yoktur. CH bu listelerde yoktur. Galaxus, Ricardo ve Tutti kayıtlı değildir. Komisyon oranı uydurulmadı.

### 14. SEO / Marketing AI — KISMI

Dosyalar: `server/plugins/seoMarketingPlugin.js`, `lib/i18n/seo.ts`, `server/lib/pim/googleMerchantPrep.js`.

Hazır iz: `de-DE` tüccar akışı testte geçer (`server/__tests__/part18CustomerStorefrontReadiness.test.mjs`). `de-CH`, `.ch` alan adı ve dört dil için onaylı SEO metni yoktur. Onaysız çeviri yazılmadı.

### 15. Customer Service AI — KISMI

Dosyalar: `server/lib/aiChatService.js`, `server/lib/ai-chat-locale-responses.json`, `server/lib/notification-locale-templates.json`, `lib/email/locale-templates.json`.

Sohbet dilleri mevcut arayüz dillerini izler. Romanşça şablon yoktur. Hukuk metni bu sohbet dosyalarına İsviçre hükmü olarak yazılmadı.

### 16. Translation / Localization — KISMI

Dosyalar: `lib/i18n/types.ts`, `lib/i18n/locales/de.ts`, `fr` için `lib/i18n/locales/messages/fr.json`, `it` için `lib/i18n/locales/messages/it.json`, `server/lib/storefront/storefrontI18nReadiness.js`.

`SUPPORTED_LOCALES` içinde `de`, `fr`, `it` vardır. `rm` yoktur. Zorunlu hazırlık dilleri `de`, `en`, `ar` olarak yazılmıştır. Fransızca isteğe bağlıdır. İtalyanca bu zorunlu listede değildir. Ülke yerel kodu `de-CH` ile arayüz dili `de` birbirine eşitlenmiştir. Bu, İsviçre Almancası, İsviçre Fransızcası veya İsviçre İtalyancası onayı değildir. Başka dilden kopya konmadı.

### 17. Guardian Security — VAR, CH politikası yok

Dosyalar: `intelligence/buzzard_ai_guardian_max.py`, `intelligence/buzzard_guardian_api.py`, `server/lib/guardianBridge.js`.

Guardian bellek, onay, olay ve maliyet tutar. Satış kilidi ortam değişkenidir. İsviçre yaptırımı, veri koruma ülkesi veya ihracat kontrolü için ayrı bir Guardian kuralı bu denetimde bulunmadı. Canlı Guardian veritabanı bu turda okunmadı.

### 18. Compliance / Sanctions — YAPI VAR, karar yok

Dosyalar: `server/lib/compliance/sanctionsAdapter.js`, `server/lib/compliance/authorityRequest.js`.

CH, yerel ülke kümesindedir. Karar hiç `CLEAR` olmaz. Liste indirilmez. SECO kararnameleri bağlı değildir. Yetkili talep kaydı `LEGAL_REVIEW_REQUIRED` döner ve müşteri verisi vermez. AB yaptırım listesi İsviçre listesi kabul edilmedi.

### 19. Financial Reporting — KISMI

Dosyalar: `server/lib/finance/taxReserves.js`, `server/lib/analyticsDashboard.js`, `server/lib/analyticsEngine.js`.

Acil rezerv, Almanya dışında net kârın %25’idir. Vergi rezervi ayrı kovadır. Modül para taşımaz. Bu %25, İsviçre KDV oranı değildir. CH bu fonksiyona verilirse Almanya dışı kovağa düşer. Bu davranış İsviçre mali raporu olarak onaylanmadı.

Analitik tablo `country_code` gruplar. CHF defteri ve kur farkı satırı yoktur.

### 20. Human Approval Center — VAR

Dosyalar: `server/lib/aiOrchestrator.js`, `server/lib/commerce/goLiveApproval.js`, `server/__tests__/humanApproval.test.mjs`, `server/__tests__/sw12ApprovalGate.test.mjs`.

Kritik görev `WAITING_APPROVAL` durumunda kalır. Yapay zeka kendi onayını veremez. İsviçre vergi oranı, cayma metni, tarife ve fiyat yazımı bu kapıdan geçmeden üretime girmez. Bu faz onay istemez. Sonraki uygulama ayrıca onay ister.

### 21. National Days / Country Events — YOK

Kodda ülke tatil takvimi bulunamadı. `holiday` geçen ürün dalı yem otomatıdır, takvim değildir. Kanton tatilleri bu turda yüklenmedi. 1 Ağustos’un yazılım kuralı haline getirilmesi için resmî takvim satırı ve insan onayı gerekir. Takvim uydurulmadı.

### 22. Analytics / Reporting — KISMI

Dosyalar: `server/lib/analyticsDashboard.js`, `analyticsEngine.js`, `analyticsV39.js`.

Ülke kodu, sipariş, ciro ve brüt kâr gruplanır. Para birimi ayrımı ve İsviçre resmi vergi raporu yoktur. Canlı ciro bu turda okunmadı.

## Satış kilidi

İsviçre satırı vitrinde görünür. Kasa, vergi tablosunda CH olmadığı için durur. Satış anahtarı ayrıca 0’dır. Bu üç durum birlikte, İsviçre’nin canlı ülke olmadığı sonucunu verir.

## Bu turda yapılmayanlar

Kod değişmedi. AB-27 oranları değişmedi. Test paketi yeniden koşulmadı. Render’a bağlanılmadı. Ücretli API alınmadı. Çeviri üretilmedi. Tedarikçiye yazılmadı.
