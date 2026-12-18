# T1, T2 ve T5 kullanıcı seçenekleri

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu dosya üç kararın seçeneklerini karşılaştırır. 18 Aralık 2026 kaydı: kullanıcı T1-b, T2-a ve T5-a onayını verdi. Karşılaştırma durur. Onay hukuk sorularını kapatmaz. Kod, tutar, kur, oran ve satış kilidi durur. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## T1. Kargo kaynağı

Dört yol birbirini çağırmaz. Aynı İsviçre gönderisinde aynı tutarı üretmezler. Para birimleri de aynı değildir.

### Yol A. Vitrin

`data/buzzard_europe_shipping.json`, `lib/market/shipping.ts`, `lib/checkout/shipping.ts`.

Görevi, vitrin ve vitrin kasası hesabında ağırlık kademesi üretmektir. CH kaydının kendi ücretsiz eşiği vardır. JSON dosyasında para birimi alanı yoktur.

Avantajı, ülkeye göre kademe taşımasıdır. Dezavantajı, ödeme doğrulamasının bu dosyayı okumamasıdır. Risk, eşiğin yasal kargo ücreti sanılmasıdır. Market motoru ve vitrin kasası bu yola bağlıdır. Sunucu kasası, eski sipariş eklentisi ve veri tabanı siparişi bağlı değildir.

### Yol B. Kural motoru

`data/buzzard_shipping_rules.json`, `server/lib/shippingEngine.js`. Çağıranlar `server/plugins/ordersPlugin.js` ve `server/plugins/logisticsPlugin.js`.

Görevi, EUR taban, ülke eki, ağırlık ve sınıfa göre eski sipariş hesabıdır. Para birimi dosyada `EUR`’dur. Ücretsiz eşik geneldir, CH kaydı değildir. Teslim alma yalnız `DE`’dir.

Avantajı, ülke ekinin ayrı durmasıdır. Dezavantajı, vitrindeki CH eşiğinden farklı bir genel eşik kullanmasıdır. Risk, EUR tutarın CHF ücret sanılmasıdır. Eski sipariş ve lojistik eklentisi bu yola bağlıdır. Vitrin ve sunucu kasası bağlı değildir.

### Yol C. Sunucu kasası

`server/lib/commerce/shippingProvider.js`. Çağıranlar `server/lib/commerce/checkoutService.js` ve `server/lib/logistics/shippingConnectorRegistry.js`.

Görevi, ödeme doğrulamasında kuru bir EUR tahmindir. Ülke `DE` değilse tabana sabit ek uygulanır. Dönüş `currency: EUR`, `dryRun: true`, `liveCarrier: false` taşır. Canlı gönderi açılmaz.

Avantajı, satış kapalıyken canlı taşıyıcı çağrısının olmamasıdır. Dezavantajı, ağırlık kademesi ve CH eşiği okumamasıdır. Risk, kuru ekin gerçek navlun sanılmasıdır. Ticaret kasası bu yola bağlıdır. Vergi blokesi bu kargo tutarından bağımsızdır. CH vergisi `ok` değilse kasa yine `BLOCKED` olur.

### Yol D. Veri tabanı siparişi

`server/lib/dbShipping.js`. Çağıran `server/lib/dbOrders.js`.

Görevi, CH için ayrı taban ve ayrı ücretsiz eşik tutmaktır. Para birimi alanı yoktur. Sipariş satırı `price_eur` ile toplanır. Vergi blokeliyse yanıt 422 olur.

Avantajı, CH eşiğinin vitrin eşiğiyle aynı kayıtta durmasıdır. Dezavantajı, EUR satır toplamının yanında para birimsiz kargo üretmesidir. Risk, bu tabanın CHF veya yasal ücret sanılmasıdır. Veri tabanı siparişi ve tahsilat vergisi bu yola bağlıdır. Vitrin bağlı değildir.

### Seçenekler

| Seçenek | Ne yapar | Avantaj | Dezavantaj |
| --- | --- | --- | --- |
| T1-a | Dört yol ayrı kalır | Davranış değişmez | Aynı gönderide ayrı tutarlar sürer |
| T1-b | Her yola bugünkü rol yazılır, bağ kurulmaz | Dört yol adlandırılır, tutar yazılmaz | Tek ücret oluşmaz |
| T1-c | İleride tek kaynak olacak yol aday gösterilir | Adım 7’nin hedefi görünür | Aday tutar şimdiden ücret sanılabilir |
| T1-d | Dört yol şimdi tek fonksiyona bağlanır | Tek hesap | Adım 1’in dışındadır. Tutarlar ve çağrılar değişir |

Tek kaynak seçilirse, seçilmeyen üç çağıran ileride seçilen fonksiyonu kullanır. Bu iş Adım 7’dedir ve bu dosyada yapılmaz. Değişecek olanlar şunlardır: vitrin kademesi, EUR ülke eki, kasadaki sabit ek ve veri tabanı tabanı aynı fonksiyona iner. Para birimi kendiliğinden CHF olmaz. Canlı taşıyıcı açılmaz. Vergi blokesi kalkmaz. Satış kilidi açılmaz. Hangi sayının kalacağı bu seçeneklerde yazılmaz.

Güvenlik riski, ayrı tutarlardan birinin müşteriye kesin navlun diye gösterilmesidir. T1-d bu riski koda taşır. T1-a ve T1-b kodu değiştirmez.

Diğer motorlar: fiyat motoru kargo çağırmaz. Kur fonksiyonu kargo çağırmaz. Stok, tedarikçi ve ürün doğrulaması T1’e bağlı değildir. Satış kilidi T1’den önce durur.

Önerilen seçenek T1-b’dir. Rolü yazar, tutarı yazmaz, dört yolu tutar ve Adım 7’yi ayrıca bekletir. T1-a da seçilebilir. T1-c adaylıktır, bağ değildir. Bu öneri T1’i kapatmaz.

Hukuk uzmanı, bir tutar yasal kargo ücreti diye işaretlenmeden önce gerekir. Soru 8 ve 11 açıktır. T1-b bu işareti koymaz.

## T2. CHF kur kaynağı

`getExchangeRate` aynı para biriminde kuru 1 ve kaynağı `internal` döner. Farklı para biriminde kur `null` olur. `FX_PROVIDER_URL` doluysa kaynak `provider_configured`, boşsa `provider_required` olur. Adres dolu olsa da fonksiyon dışarı çıkıp kur okumaz. Zaman damgası yoktur. Ücret hesabı yoktur.

`server/lib/pricing.js` bu fonksiyonu çağırmaz ve EUR varsayar. `server/lib/pim/priceStockSafety.js` `CHF` kodunu kabul eder. Bu kod kur değildir. Vitrindeki CHF etiketi de kur değildir. 0.081 kur değildir.

| Seçenek | Doğruluk | Güncellik | Maliyet | Güvenilirlik |
| --- | --- | --- | --- | --- |
| T2-a. Türetilemeyeceğini yazmak | Kur uydurulmaz | Kur olmadığı için güncellik yoktur | Dış çağrı yoktur | `null` dönüşü kodda durur |
| T2-b. Dış sağlayıcıyı aday göstermek | Kod kur okumaz, doğruluk ölçülemez | Zaman damgası yoktur | Sözleşme ücreti kodda yoktur, maliyet bilinmez | Adres doluyken de `null` döner |
| T2-c. Sabit kur | Varsayılmaz | Sabit değer bayatlar | Yazılmaz | Bu onayın dışındadır |
| T2-d. CHF etiketini kur saymak | Etiket katsayı değildir | Değildir | Değildir | Yanlış kaynaktır |

Mevcut sistemle uyumlu olan T2-a’dır. Fonksiyonun bugünkü `null` sonucuyla çelişmez. T2-b uyumlu bir aday cümlesidir. Kur üretmediği için fiyat motorunu değiştirmez. T2-c ve T2-d mevcut fonksiyonla uyumlu değildir.

Güvenlik riski, `null` kurla CHF fiyat türetmek ve CHF etiketini çevrilmiş fiyat sanmaktır. T2-a bu türetmeyi yazmaz.

Diğer motorlar: dört kargo yolu kur çağırmaz. Kasa EUR döner. Veri tabanı siparişi `price_eur` toplar. Vitrin kargosunun para birimi yoktur. Vergi blokesi kurdan bağımsızdır.

Önerilen seçenek T2-a’dır. CHF fiyatın bugünkü fonksiyonla EUR fiyattan türetilemeyeceğini yazar. Sağlayıcı, sabit kur ve tutar seçmez. T2’yi kapatmaz.

Hukuk uzmanı, kurdan CHF fiyat ilanı üretilmeden önce gerekir. Soru 8, 9, 10 ve 11 açıktır. T2-a ilan üretmez.

## T5. Vergi sonuçları

Vitrin `lib/market/tax.ts` ile 0.081 okur. Bu fonksiyon `chargeable` taşımaz. Sunucu `server/lib/commerce/taxProvider.js` CH için `tax_rate_unknown` döner. Sonuç `blocked: true`, `chargeable: false`, `currency: EUR` olur. `checkoutService.validateCheckout` vergi `ok` değilse `BLOCKED` olur. `dbOrders.js` 422 döner.

`BLOCKED` korunarak duran seçenekler:

| Seçenek | Vitrin | Sunucu | Kasa | Uyum |
| --- | --- | --- | --- | --- |
| T5-a. İki sonuç kendi katmanında kalır | 0.081 tahmin olarak durur | `tax_rate_unknown` durur | `BLOCKED` durur | Belgelerle uyar |
| T5-b. 0.081 sunucu oranına kopyalanır | Sayı tahsilat gibi okunur | Bloke kalkabilir | `BLOCKED` korunmaz | Reddedilir |
| T5-c. 0.081 ile kasa açılır | Tahmin ödeme olur | `chargeable` doğru sanılır | `BLOCKED` bozulur | Reddedilir |

T5-b ve T5-c, `BLOCKED` kuralını tutmaz. Seçilebilir değillerdir. Gizleme ekranı belgelerde yoktur. Yeni ekran tarifesi yazılmaz.

Güvenlik riski, `BLOCKED` kasanın yanında duran 0.081 sayısının ödenecek vergi sanılmasıdır. T5-a sayıyı tahsilat dosyasına kopyalamaz. Riski silmez. Sayının tahmin olduğunu ayrıca söyler.

Diğer motorlar: market motoru vitrin sayısını üretir. Ticaret kasası ve veri tabanı siparişi sunucu blokesine bağlıdır. Kur yolu ve dört kargo yolu T5’i cevaplamaz. `data/standard-vat.json` içine CH konmaz.

Önerilen seçenek T5-a’dır. İki sonuç kendi katmanında kalır. Kasa `BLOCKED` kalır. 0.081 tahsilat oranı yapılmaz. T5 kapanmaz.

Hukuk uzmanı, bu sayı sunucu oranına veya tahsilata bağlanmadan önce gerekir. Soru 6 ve Faz 2’deki eşik ile temsilci soruları açıktır. T5-a bu bağı kurmaz.

## Sizin seçiminiz

T1 için T1-a, T1-b veya T1-c yazabilirsiniz. T1-d bu listenin dışındadır.

T2 için T2-a yazabilirsiniz. T2-b ancak sonraki sağlayıcı onayıdır. T2-c ve T2-d yazılmaz.

T5 için T5-a yazabilirsiniz. T5-b ve T5-c `BLOCKED` kuralını bozar.

Kayıt T1-b, T2-a ve T5-a olarak işlendi. T3 daha sonra mimari tercih olarak onaylandı. Dosya ve oran yoktur. Adım 3 ve Adım 7 başlamaz. 31 hukuk sorusu ve T4 açık kalır.
