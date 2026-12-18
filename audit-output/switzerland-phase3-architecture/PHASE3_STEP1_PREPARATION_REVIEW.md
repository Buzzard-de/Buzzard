# Adım 1 hazırlık incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor `PHASE3_IMPLEMENTATION_PLAN.md` içindeki Adım 1’i uygulamadan inceler. Kaynak seçimi yapılmadı. Tutar, oran, kargo ve kod durur.

## Adımın gerçek kapsamı

Planın cümlesi şudur: üç kargo hesabından hangisinin vitrin, hangisinin kasa olduğunu yaz. Vergi vitrin kaydı ile `taxProvider` ayrımını koru. Kur kaynağını seç veya CHF fiyatın kurdan türetilemeyeceğini yaz. Adım dosya seçer, tutar yazmaz.

Bağımlılık yoktur. Açık teknik kararlar T1 ve T2’dir. T3, T4 ve T5 Adım 2, 3 ve sonraki gösterim işidir. Adım 1 onları kapatmaz.

Kod okuması, planın “üç hesap” cümlesinden bir fazla çağrı yolu gösterir. İleride yazılacak seçim belgesi bu dördüncü yolu da adlandırmalıdır. Bu rapor o seçimi yapmaz.

## İlgili dosyalar

Vitrin kargosu:

- `data/buzzard_europe_shipping.json` CH kaydı, ücretsiz eşik 129.
- `lib/market/source.ts` bu dosyayı yükler.
- `lib/market/shipping.ts` `calculateMarketShipping`.
- `lib/checkout/shipping.ts` aynı fonksiyonu çağırır. Standart yöntemde vitrin tutarını, ekspres yöntemde vitrin tutarına bir fark ekler.

Kural motoru:

- `data/buzzard_shipping_rules.json` para birimi `EUR`, CH ek ücreti 4.99, teslim alma yalnız `DE`.
- `server/lib/shippingEngine.js` bu dosyayı okur.
- `server/plugins/ordersPlugin.js` ve `server/plugins/logisticsPlugin.js` bu motoru çağırır.

Kasa sağlayıcısı:

- `server/lib/commerce/shippingProvider.js` ülke `DE` değilse fiyata 5 ekler, para birimi `EUR`, `dryRun: true`, `liveCarrier: false`.
- `server/lib/commerce/checkoutService.js` ödeme doğrulamasında bunu çağırır.
- `server/lib/logistics/shippingConnectorRegistry.js` aynı sağlayıcıyı çağırır.

Dördüncü hesap:

- `server/lib/dbShipping.js` CH için taban 12.99 ve ücretsiz eşik 129 yazar. Para birimi alanı yoktur.
- `server/lib/dbOrders.js` bu hesabı çağırır ve satır tutarını `price_eur` üzerinden toplar.

Vergi ayrımı:

- Vitrin: `data/buzzard_europe_countries.json` CH kaydı, `currency: CHF`, `taxRate: 0.081`. `lib/market/tax.ts` bu sayıyı tahmin olarak okur.
- Tahsilat: `data/standard-vat.json` içinde CH yoktur. `server/lib/commerce/taxProvider.js` CH için `tax_rate_unknown` döner. Sonuç `currency: EUR`, `chargeable: false`.
- `server/lib/commercialIntegrations.js` `calculateTaxSync` aynı bloke sonucu `legalStatus: NEEDS_LEGAL_REVIEW` ile taşır.
- `server/lib/commerce/checkoutService.js` vergi `ok` değilse kasayı `BLOCKED` yapar.
- `server/lib/dbOrders.js` vergi blokeliyse 422 döner.

Kur:

- `server/lib/commercialIntegrations.js` `getExchangeRate`. Aynı para biriminde kur 1 ve kaynak `internal`. Farklı para biriminde, `FX_PROVIDER_URL` olsa bile kur `null` döner. Kaynak `provider_configured` veya `provider_required` olur.
- `server/plugins/commercialIntegrationsPlugin.js` bu fonksiyonu yayımlar.
- `server/lib/pricing.js` varsayılan para birimi `EUR`’dur. Kur çağırmaz.
- `server/lib/pim/priceStockSafety.js` `CHF` kodunu kabul eder. Kur tablosu değildir.

Satış kilidi bu adımın girdisidir, çıktısı değildir: `render.yaml` satır 118 ve 233, `server/lib/salesMode.js`, `server/lib/salesSafetyGate.js`.

## Bağımlı motorlar

Market motoru vitrin ülke, vergi tahmini ve vitrin kargosunu üretir. Ticaret kasası `shippingProvider` ve `taxProvider` kullanır. Eski sipariş eklentisi `shippingEngine` kullanır. Veri tabanı siparişi `dbShipping` ve `calculateTaxSync` kullanır. Fiyat motoru kur motoruna bağlı değildir. Tedarikçi, stok, ürün uygunluğu, gümrük tahmini ve onay kuyruğu Adım 1’in seçiminden bağımsızdır. Adım 7, kargo seçimini ancak Adım 1 yazıldıktan sonra tekilleştirir. Bu inceleme Adım 7’ye geçmez.

## Etkilenen veri yapıları

Adım 1 uygulanırsa yazılmasına izin verilen şey bir seçim cümlesidir. Şu yapılar okunur, değiştirilmez:

- `buzzard_europe_countries.json` içindeki CH kaydı
- `buzzard_europe_shipping.json` içindeki CH kademeleri
- `buzzard_shipping_rules.json` içindeki `countrySurcharges.CH` ve `currency`
- `dbShipping.js` içindeki `base.CH` ve `free.CH`
- `standard-vat.json` içindeki 27 AB kodu
- `shippingProvider` dönüşündeki `currency`, `dryRun`, `liveCarrier`
- `getExchangeRate` dönüşündeki `rate` ve `source`
- `dbOrders.js` içindeki `price_eur`

Yeni tablo, göç, kur kaydı ve CH vergi dosyası bu adımda yoktur.

## Teknik ön koşullar

Dört kargo çağrısı ve iki vergi yolu bu raporda adlandırıldı. Seçim belgesi yazılmadan önce başka bir kod ön koşulu yoktur. Kur fonksiyonu farklı para biriminde tutar vermez. Bu, T2 için “CHF fiyat bugünkü fonksiyonla EUR fiyattan türetilemez” cümlesini mümkün kılar. Cümle bir kur sağlayıcısı seçmek değildir. Sağlayıcı seçilirse bu adım onu bağlamaz ve anahtar yazmaz.

Adım 1’in kendi metni tutar yazmayı yasaklar. Seçim, dosya adı ve çağıran fonksiyondur. Seçilen dosyadaki 4.99, 5, 12.99 veya 0.081 yeni tutar diye yazılmaz.

## Hukuki onay

31 soru `PHASE3_OPEN_DECISIONS.md` içinde yeniden okundu. Hepsi `Açık` durumundadır. Hiçbiri bu incelemede kapatılmadı.

Adım 1 bu soruların cevabını gerektirmez. Soru 8 ve 11 fiyat ve kargo gösterimine yakındır. Bir dosyayı teknik kaynak seçmek, o tutarın PBV’ye uygun olduğu anlamına gelmez. Soru 6 ve T3 vergi oranını ilgilendirir. Adım 1 oranı seçmez. Soru 1–5, 7 ve 12–31 ürün, ithalatçı ve uygunluk kapısıdır. Adım 4 ve 6’ya aittir.

Uzman onayı, seçilen tutar İsviçre’de gösterilecek fiyat veya yasal kargo ücreti diye işaretlenmeden önce gerekir. Adım 1 o işareti koymaz.

## İnsan onayı

T1 ve T2 kullanıcı kararıdır. Bu rapor kararı vermez. Kullanıcı onaylamadan seçim belgesi yazılmaz, kod değiştirilmez ve Adım 2 açılmaz.

Onay metni en az şunları ayırmalıdır: vitrin çağrısı, kasa çağrısı, eski sipariş eklentisi, veri tabanı siparişi. Birini silmek veya diğerine bağlamak Adım 1’in kapsamı dışındadır. O iş Adım 7’dedir ve ayrıca onay ister.

## Riskler

Plan yalnız üç hesap sayar. `dbShipping.js` ve `lib/checkout/shipping.ts` atlanırsa seçim eksik kalır. Dört yolun tutarları aynı CH gönderisinde aynı değildir.

`dbOrders.js` satırı `price_eur` ile toplar. CH vitrin kaydı CHF der. Bu ikisini Adım 1’de tek para birimi yapmak kapsamı aşar.

Vitrindeki 0.081, tahsilatın `tax_rate_unknown` sonucuyla yan yana durur. Seçim belgesi bu sayıyı sunucu oranı diye yazarsa T5 erken kapanır.

Kur `null` iken CHF fiyat türetmek, adımın yasakladığı tutar yazımıdır. `FX_PROVIDER_URL` tanımlı olsa bile fonksiyon kur döndürmez. Adres var diye kur var sayılmaz.

Kargo veya vergi dosyasını “seçildi” diye değiştirmek Adım 1’i uygulamaya çevirir. Bu inceleme onu yapmaz.

## Test gereksinimleri

Bu adımın ürünü belge olacağı için çalışma zamanı testi gerekmez. Belge kontrolü şunları arar:

- Dört kargo yolu ve iki vergi yolu adıyla geçer.
- Yeni tutar, yeni oran ve yeni kur yoktur.
- `data/standard-vat.json` 27 koddur ve `CH` yoktur.
- `render.yaml` satır 118 ve 233 `"0"` kalır.
- Faz 2 klasörleri ve 31 soru değişmez.
- `server/__tests__/internalCompletionLocks.test.mjs`, `server/__tests__/teamLocalIntegration.test.mjs` ve `server/__tests__/phases33to50Local.test.mjs` bu adımda çalıştırılmaz. Kod değişmediği için yeniden koşulmaları da gerekmez. Kod değişirse adım kapsamı aşılmış olur.

## Durum

Bu bölüm onaydan önceki hazırlık durumudur. 18 Aralık 2026 kaydı: kullanıcı T1-b, T2-a ve T5-a onayını verdi. Kod, Adım 2 ve Adım 7 yine başlamadı.
