# T1 ve T2 karar analizi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor Faz 3 belgelerindeki T1 ve T2’yi inceler. Seçenek değerlendirilir. Hiçbiri kullanıcı adına kapatılmaz. Tutar, oran ve kur belirlenmez. Kod, veri tabanı ve Faz 2 dosyaları durur.

## Tanımlar

`PHASE3_OPEN_DECISIONS.md`:

- T1. Açık. Checkout kargosu, vitrin kargosu ve `shippingEngine` içinden hangisi CH tutarının kaynağıdır? Üçü bugün ayrıdır.
- T2. Açık. CHF kuru hangi kaynaktan gelir? `getExchangeRate` farklı para biriminde tutar vermez.

`PHASE3_IMPLEMENTATION_PLAN.md` Adım 1, T1 için vitrin ile kasayı ayırmayı, T2 için kur kaynağını seçmeyi veya CHF fiyatın kurdan türetilemeyeceğini yazmayı ister. Adım dosya seçer, tutar yazmaz. Adım 7, vitrin ile kasayı ancak bu seçimden sonra tek yazmayı erteler. Canlı taşıyıcı o adımda da yoktur.

T3 vergi dosyasının yolu, T4 onay kuyruğu ve T5 vitrindeki 0.081 ile sunucu blokesinin birlikte gösterilmesidir. Bu üçü bu raporda kapatılmaz.

`PHASE3_STEP1_PREPARATION_REVIEW.md`, planın üç hesabına `server/lib/dbShipping.js` yolunu ekler. T1’in belgeleri üç yol sayar. Kod dört hesap yolu gösterir. Dördüncü yol bu analizde ayrı durur. O da seçilmedi.

31 hukuk sorusu `PHASE3_OPEN_DECISIONS.md` içinde `Açık` kalır. Bu rapor onların metnini değiştirmez.

## Dört kargo yolu

Yollar birbirini çağırmaz. Aynı CH gönderisi için aynı fonksiyon değillerdir.

### Yol A. Vitrin

`data/buzzard_europe_shipping.json` CH kaydı, `lib/market/source.ts`, `lib/market/shipping.ts` içindeki `calculateMarketShipping`. `lib/checkout/shipping.ts` standart yöntemde bu sonucu kullanır. Ekspres yöntem, standart vitrin tutarına yöntem tabanları arasındaki farkı ekler. JSON dosyasında para birimi alanı yoktur. Ücretsiz eşik CH kaydına yazılmıştır ve genel eşikten ayrıdır.

### Yol B. Kural motoru

`data/buzzard_shipping_rules.json` ve `server/lib/shippingEngine.js`. Dosyanın para birimi `EUR`’dur. CH için ülke eki vardır. Ücretsiz eşik ülke kaydı değildir. Dosyanın genel eşiğidir. Teslim alma yönteminin ülke listesi yalnız `DE`’dir. Standart ve ekspres yöntemde ülke listesi yoktur. `server/plugins/ordersPlugin.js` hesabı, `server/plugins/logisticsPlugin.js` yöntem listesini çağırır.

### Yol C. Kasa

`server/lib/commerce/shippingProvider.js`. Para birimi `EUR`’dur. Ülke `DE` değilse tabana sabit bir ek uygulanır. Dönüş `dryRun: true`, `shipmentCreated: false`, `liveCarrier: false` taşır. `server/lib/commerce/checkoutService.js` ödeme doğrulamasında bunu çağırır. `server/lib/logistics/shippingConnectorRegistry.js` aynı sağlayıcıyı çağırır. Vitrin JSON dosyasını okumaz.

### Yol D. Veri tabanı siparişi

`server/lib/dbShipping.js` CH için ayrı taban ve ayrı ücretsiz eşik tutar. Para birimi alanı yoktur. Ağırlık artışı bu dosyanın kendi basamaklarıdır. `server/lib/dbOrders.js` satır toplamını `price_eur` ile kurar ve bu kargo fonksiyonunu çağırır. Ardından `calculateTaxSync` blokeliyse siparişi 422 ile durdurur.

`server/lib/logisticsFulfillment.js` bu dört yoldan biri değildir. Veri tabanındaki taşıyıcı hizmetini ülke metnine göre süzer. Canlı taşıyıcı da bu dört yola bağlı değildir.

## T1 seçenekleri

### T1-a. Dört yolu ayrı bırakmak

Bugünkü çağrılar durur. Avantajı, satış kilidi ve mevcut testler davranış değiştirmeden kalır. Riski, vitrin, eski sipariş, kasa ve veri tabanı siparişi aynı CH gönderisinde ayrı tutar üretir. Müşteri bir yolda gördüğü tutarı diğer yolda bulamaz. Geri dönüş yoktur çünkü değişiklik yoktur. Uyum riski, ayrı tutarların yasal kargo ücreti sanılmasıdır. Soru 8 ve 11 açık kaldığı için hiçbir tutar o ücret diye işaretlenemez.

### T1-b. Rol yazmak, yolları birleştirmemek

Her yola bugünkü rolü yazılır: A vitrin, C kasa, B eski sipariş eklentisi, D veri tabanı siparişi. Kod ve tutarlar durur. Bu, Adım 1’in “hangisi vitrin, hangisi kasa” cümlesine uyar. Avantajı, dördüncü yolu atlamadan kaynağı adlandırması ve Adım 7’deki birleştirmeyi erken başlatmamasıdır. Diğer motorlara etkisi yoktur. Fiyat motoru kargo çağırmaz. Vergi kasayı ve `dbOrders` yolunu ayrıca bloklar. Satış kilidi `orderService` yolunu ayrıca kapalı tutar.

Riski, rol yazısının tek tutar seçilmiş gibi okunmasıdır. Geri dönüş, yazılan cümleyi geri çekmektir. Kod geri alınacak bir bağ kazanmaz. Uyum riski, rolün PBV veya gümrük kararı sanılmasıdır. Rol teknik çağrı yeridir.

### T1-c. İleride tek kaynak olacak dosyayı aday göstermek

Aday, dört yoldan biri olur. Kod bu raporda değişmez. Adaylık Adım 7 onayına kadar bağ değildir. Avantajı, sonraki birleştirmenin hangi fonksiyonu hedeflediğini görünür kılmasıdır. Riski, adayın tutarının şimdiden CH ücreti sayılması, diğer üç yolun unutulması ve `price_eur` ile CHF vitrin kaydının aynı para birimi sanılmasıdır. `shippingEngine` genel ücretsiz eşiği kullanır. Vitrin ve `dbShipping` CH eşiği taşır. Adaylık bu farkı silmez.

Geri dönüş, aday cümlesini silmektir. Çağıranlar durduğu için çalışan davranış geri alınmaz. Uyum riski, Adım 7’nin “tek yaz” işinin bu adaylıkla yapılmış sayılmasıdır. Plan o işi ayrı onayda tutar.

### T1-d. Yolları şimdi tek fonksiyona bağlamak

Bu seçenek Adım 1’in ve bu görevin yasağıdır. Kargo değeri ve çağrı grafiği değişir. Checkout, eski sipariş, vitrin ve `dbOrders` aynı anda etkilenir. Vergi blokesi kalkmaz. Satış kilidi açılmaz. Geri dönüş, dört çağıranın ayrı bağlanmasıdır. Bu rapor o bağı kurmaz.

Bu aşamadaki belgelerle en az sürtünen değerlendirme T1-b’dir. Rol yazar, tutar yazmaz, dördüncü yolu içerir ve Adım 7’yi bekletir. Bu değerlendirme T1’i kapatmaz. T1-a da geçerlidir. Kullanıcı ikisinden birini veya T1-c adayını ayrıca seçer. T1-d bu onayın konusu değildir.

## Vergi yolu

Vergi, T1 ve T2’den ayrıdır.

Vitrin yolu `data/buzzard_europe_countries.json` CH kaydını `lib/market/tax.ts` ile okur. Kayıt `currency: CHF` ve `taxRate: 0.081` taşır. Fonksiyon `chargeable` alanı taşımaz. Kayıt yoksa fonksiyon 0.19 döner. CH kaydı olduğu için bu varsayılan CH için çalışmaz.

Tahsilat yolu `data/standard-vat.json` dosyasını `server/lib/commerce/taxProvider.js` ile okur. CH anahtarı yoktur. Sonuç `tax_rate_unknown`, `blocked: true`, `currency: EUR`, `chargeable: false`, `vatRateVerified: false` olur. `server/lib/commercialIntegrations.js` `calculateTaxSync` aynı bloke sonucu `NEEDS_LEGAL_REVIEW` ile taşır. `checkoutService.validateCheckout` vergi `ok` değilse `BLOCKED` olur. `dbOrders.js` blokeli vergide 422 döner.

`server/lib/pricing/isolatedMarketPrices.js` oranları çağırandan alır. İki vergi dosyasını da okumaz.

Bu rapor 0.081 sayısını tahsilat oranı yapmaz. `standard-vat.json` içine CH koymaz. T3 ve T5 açık kalır. Soru 6, oran tutarını seçtirmez.

## T2 ve döviz yolu

Kur fonksiyonu `server/lib/commercialIntegrations.js` içindeki `getExchangeRate` işlevidir. `server/plugins/commercialIntegrationsPlugin.js` onu yayımlar. Aynı para biriminde kur 1 ve kaynak `internal` olur. Farklı para biriminde kur `null` olur. `FX_PROVIDER_URL` doluysa kaynak `provider_configured`, boşsa `provider_required` olur. Adres dolu olsa da fonksiyon kur döndürmez.

`server/lib/pricing.js` varsayılan para birimi `EUR`’dur ve bu fonksiyonu çağırmaz. `server/lib/pim/priceStockSafety.js` `CHF` kodunu kabul eder. Kur tablosu değildir. Vitrin ülke kaydındaki `CHF`, dönüşüm kuru değildir.

### T2-a. Türetilemeyeceğini yazmak

Bugünkü fonksiyonla CHF fiyat, EUR fiyattan türetilemez. Bu, planın izin verdiği alternatif cümledir. Avantajı, sahte kur yazmaması ve fiyat motorunu EUR varsayılanında bırakmasıdır. Kargo yolları da kur kullanmaz. Yol C EUR döner. Yol D `price_eur` toplar. Yol A para birimi taşımaz. Riski, vitrindeki CHF etiketinin dönüştürülmüş fiyat sanılmasıdır. Geri dönüş gerekmez. Uyum riski, cümlenin “CHF fiyat hiç gösterilmez” kararı sanılmasıdır. Cümle yalnız türetme yokluğunu söyler. Gösterim sorusu 8 ve T5 açıktır.

### T2-b. Dış kur sağlayıcısını aday göstermek

`FX_PROVIDER_URL` bir adres kapısıdır, kur değeri değildir. Adaylık, sağlayıcı sözleşmesi ve sonraki kod onayı olmadan kur üretmez. Avantajı, ileride tek kur yerini göstermesidir. Riski, adresin varlığını kurun varlığı sanmaktır. Geri dönüş, aday cümlesini silmektir. Fiyat, kasa ve sipariş bugün bu adresten okumaz. Uyum riski, onaylanmamış kurla CHF ayrıntı fiyat üretmektir. Soru 8, 9, 10 ve 11 açıkken o fiyat ilan edilemez.

### T2-c. Sabit kur yazmak

Bu seçenek tutar belirler. Görev bunu yasaklar. Vergi oranıyla da karışır. 0.081 bir kur değildir. Geri dönüş, yazılan sabiti silmektir. Bu rapor sabit yazmaz.

### T2-d. Vitrin para birimini kur saymak

`CHF` etiketi, EUR tutarı CHF tutara çeviren katsayı değildir. Bunu kur seçmek T2’yi yanlış kaynaktan kapatır. Fiyat motoru ve `getExchangeRate` bu etiketi okumaz.

Bu aşamadaki kodla en az sürtünen değerlendirme T2-a’dır. Kur yokluğunu yazar, sağlayıcı seçmez ve tutar üretmez. Bu değerlendirme T2’yi kapatmaz. T2-b ancak sonraki bir sağlayıcı onayında gündeme gelir. T2-c ve T2-d bu onayın konusu değildir.

## Diğer motorlar

Market motoru Yol A’yı ve vitrin vergi tahminini üretir. Ticaret kasası Yol C’yi ve tahsilat vergisini kullanır. Eski sipariş eklentisi Yol B’yi kullanır. Veri tabanı siparişi Yol D’yi ve tahsilat vergisini kullanır. Fiyat motoru dördüne de kur fonksiyonuna da bağlı değildir. Tedarikçi kapısı, stok, ürün doğrulaması, `customsAi.js` ve `core_approvals` T1 veya T2’den bağımsızdır. Satış kilidi bu seçimlerden önce durur. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## Geri dönüş ve uyumluluk

Bugünkü dört yol ve `null` kur, geri alınacak bir yama taşımaz. İleride T1-c veya T2-b koda bağlanırsa geri dönüş, eski çağıranı ve `rate: null` davranışını geri koymaktır. Bağ, `price_eur`, EUR kasa ve CHF vitrin etiketini tek para birimi yapmaz. Vergi blokesi kur veya kargo seçimiyle kalkmaz.

Hiçbir yolun bugünkü sayısı yasal CH ücreti, tahsil edilebilir KDV veya piyasa kuru diye uyumlu sayılmaz. Soru 1–31 `Açık` kalır. T1, T2, T3, T4 ve T5 `Açık` kalır.

## Durum

18 Aralık 2026 kaydı: kullanıcı bu analizden sonra T1-b ve T2-a onayını verdi. T3 daha sonra mimari tercih olarak ayrı İsviçre yapılandırması diye onaylandı. Dosya ve oran yoktur. Adım 7 başlamaz. T4 ve 31 hukuk sorusu açık kalır.
