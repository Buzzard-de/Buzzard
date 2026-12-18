# T1–T5 birleşik karar incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu dosya beş teknik kararı birlikte okur. 18 Aralık 2026 kaydı: kullanıcı T1-b, T2-a, T5-a ve T3 mimari tercihini onayladı. T3 hukuk oranını kapatmaz. T4 açıktır. Teknik onay hukuk sorularını kapatmaz.

Kaynaklar: `PHASE3_IMPLEMENTATION_PLAN.md`, `PHASE3_OPEN_DECISIONS.md`, `PHASE3_T1_T2_DECISION_ANALYSIS.md`, `PHASE3_T3_T4_T5_DECISION_ANALYSIS.md`, `PHASE3_STEP1_PREPARATION_REVIEW.md`, `PHASE3_FINAL_REPORT.md`.

31 hukuk sorusu `PHASE3_OPEN_DECISIONS.md` içinde `Açık` kalır. Bu dosya onları cevaplamaz.

## Bağımlılık sırası

T1 ve T2 birbirinden bağımsızdır. İkisi Adım 1’dedir. Adım 1’in kendi bağımlılığı yoktur. Tutar yazmaz.

T3 Adım 2’dedir. Bağımlılığı Adım 1’dir. Kullanıcı, İsviçre yapılandırmasını AB tablosundan ayrı tutmayı mimari tercih olarak onayladı. Dosya ve oran yoktur. T3, T5’i cevaplamaz. Vitrin sayısını tahsilat dosyasına taşımak T5’i erken kapatır.

T4 Adım 3’tedir. Bağımlılığı Adım 1’dir. T3’e bağlı değildir. Kuyruk, 31 sorunun cevabı değildir.

T5 gösterim sorusudur. T2’nin kur cümlesi ve T3’ün dosya yolu bu soruyu kapatmaz. 0.081 sunucu oranının yerine geçmez.

Adım 7, kargo yollarını tek yazmayı Adım 1 ve Adım 3’ten sonraya bırakır. T1 seçimi Adım 7’yi başlatmaz. Satış kilidi beş karardan önce durur ve `"0"` kalır.

## T1. Kargo kaynağı

Mevcut durum: dört yol birbirini çağırmaz. Yol A vitrin, `lib/market/shipping.ts`. Yol B kural motoru, `server/lib/shippingEngine.js`. Yol C kasa, `server/lib/commerce/shippingProvider.js`. Yol D veri tabanı siparişi, `server/lib/dbShipping.js`. Planın ilk cümlesi üç yol sayar. Hazırlık incelemesi D’yi ekler.

Teknik seçenekler belgelerden: T1-a dört yolu ayrı bırakmak. T1-b rol yazmak ve birleştirmemek. T1-c ileride tek kaynak adayı göstermek. T1-d yolları şimdi bağlamak. T1-d Adım 1’in dışındadır.

Diğer kararlar: T2, T3, T4 ve T5 T1’in rol cümlesini beklemez. Adım 2 ve Adım 3, Adım 1 bitmeden açılmaz. Adım 7, T1’den sonra ve ayrı onayla durur.

Risk: aynı CH gönderisinde yollar ayrı tutar üretir. Rol cümlesi yasal kargo ücreti sanılabilir. `price_eur` ile CHF vitrin etiketi aynı para birimi değildir.

Önerilen yaklaşım, önceki analizdeki T1-b’dir. Rol yazar, tutar yazmaz, D’yi içerir, Adım 7’yi bekletir. T1-a da geçerlidir. Bu öneri T1’i kapatmaz.

İnsan onayı: kullanıcı T1-a, T1-b veya T1-c arasını seçer. Uzman, tutar yasal ücret diye işaretlenmeden önce gerekir. Soru 8 ve 11 bu işaret için açıktır.

Uygulama ön koşulu: kullanıcı seçimi. Kod, tutar ve çağrı grafiği değişmez. Birleştirme Adım 7 onayına kalır.

Durum: `READY FOR USER DECISION`. Tutarı yasal ücrete çevirmek `BLOCKED BY LEGAL REVIEW` kalır. Bu ikinci durum T1’i kapatmaz.

## T2. CHF kuru

Mevcut durum: `server/lib/commercialIntegrations.js` içindeki `getExchangeRate` farklı para biriminde `null` döner. `FX_PROVIDER_URL` dolu olsa da kur üretmez. `server/lib/pricing.js` EUR varsayar ve bu fonksiyonu çağırmaz. Vitrindeki CHF etiketi kur değildir. 0.081 kur değildir.

Teknik seçenekler: T2-a türetilemeyeceğini yazmak. T2-b dış sağlayıcıyı aday göstermek. T2-c sabit kur. T2-d vitrin para birimini kur saymak. T2-c ve T2-d bu onayın dışındadır. T2-b kur üretmez.

Diğer kararlar: dört kargo yolu kur çağırmaz. T5, T2 ile kapanmaz. CHF fiyat ilanı soru 8, 9, 10 ve 11 açıkken yapılamaz.

Risk: CHF etiketi dönüştürülmüş fiyat sanılır. Adresin varlığı kurun varlığı sanılır.

Önerilen yaklaşım T2-a’dır. Türetme yokluğunu yazar, sağlayıcı ve tutar seçmez. T2’yi kapatmaz.

İnsan onayı: kullanıcı T2-a’yı veya beklemeyi seçer. Sağlayıcı adaylığı sonraki ayrı onaydadır. Uzman, kurdan CHF ilan üretilmeden önce gerekir.

Uygulama ön koşulu: kullanıcı seçimi. Kur değeri yazılmaz. Fiyat motoru EUR varsayılanında kalır.

Durum: `READY FOR USER DECISION`. Kurdan fiyat ilanı `BLOCKED BY LEGAL REVIEW` kalır.

## T3. Vergi dosyasının yeri

Mevcut durum: ayrı dosya yoktur. `data/standard-vat.json` 27 AB kodudur ve CH içermez. `server/lib/commerce/taxProvider.js` CH için `tax_rate_unknown` döner. Vitrin 0.081 okur ve `chargeable` taşımaz. Yolun adı belgelerde yoktur.

Teknik seçenekler belgelerde şunlardır: dosya yokken durmak, CH’yi AB tablosuna koymamak, vitrin kaydını tahsilat kaynağı saymamak, Adım 2 onayında adsız bir yol önermek, dosyayı oluşturmamak, oran yazmamak, `chargeable` değerini yanlış bırakmak. Ad uydurulmaz.

Bağımlılık: Adım 1’in T1-b ve T2-a kaydı yazıldı. Kullanıcı, ayrı ve bağımsız İsviçre yapılandırmasını mimari tercih olarak onayladı. Dosya adı, dosya ve Tax Provider bağlantısı yoktur. Oran yazmak hukuk blokudur. İki eşik, temsilci ve soru 6 açıktır. Soru 6 tutar seçtirmez.

Risk: 0.081 tahsil edilmiş oran gibi okunur. AB tablosuna CH karışır. Dosya yolu T5’i kapatmış sayılır.

Kullanıcı bu yaklaşımı mimari tercih olarak onayladı. Dosya oluşturulmaz. Hukuk oranı açık kalır. T3 hukuken kapanmaz.

İnsan ve uzman: kullanıcı yol adını Adım 2 açılınca seçer. Vergi uzmanı oran yazılmadan önce gerekir. Adlandırılmış insan, `chargeable` doğru yapılmadan önce gerekir.

Uygulama ön koşulu: Adım 1’in kullanıcı seçimi. Ondan sonra da dosya ve oran yazılmaz.

Durum: kullanıcı onayı, mimari tercih. Oran içeriği `BLOCKED BY LEGAL REVIEW` kalır.

## T4. Onay kaydının yeri

Mevcut durum: İsviçre soruları `core_approvals` ve `commerce_go_live` kayıtlarına bağlı değildir. `server/lib/controlCenter.js` yapay aktörü reddeder. `server/lib/commerce/goLiveApproval.js` satış anahtarını değiştirmez. Ayrı hukuk kuyruğu yoktur ve bu planda açılmaz. Mevcut kuyruğa bağlamak da bu planda yapılmaz.

Teknik seçenekler: kayıtsız bırakmak, Adım 3’te iki kaydın yeterliliğini insana sormak, yeni tablo açmamak, yapay aktör yasağını korumak. Yeterlilik seçimi yapılmamıştır.

Bağımlılık: Adım 1. T3’e bağlı değildir. 31 soruyu kuyrukta cevaplamak hukuk blokudur. Kuyruk uzman yazısının yerine geçmez.

Risk: yapay görev onayı hukuk onayı sanılır. Canlıya geçiş kaydı İsviçre kararı sanılır. Satış kilidi bu sanıyla açılmaz.

Önerilen yaklaşım bekletmedir. İki kayıt bağlanmaz. Ayrı kuyruk açılmaz. T4 kapanmaz.

İnsan ve uzman: kullanıcı yeterliliği Adım 3’te seçer. Soru 1–31 için uzman yazısı ve kullanıcının kabulü gerekir. Adlandırılmış onaycı, tahsil edilebilir vergi, fiyat ilanı, ithalatçı, ürün kapıları, gümrük kodu, satış anahtarı ve canlı tedarikçi için gerekir.

Uygulama ön koşulu: Adım 1 seçimi. Yeni tablo ve göç yoktur.

Durum: `BLOCKED BY TECHNICAL DEPENDENCY`. Soruları kuyrukla kapatmak `BLOCKED BY LEGAL REVIEW` kalır.

## T5. Vitrin ve sunucu sonucu

Mevcut durum: vitrin 0.081 okur. Sunucu `tax_rate_unknown` döner. Kasa `BLOCKED` olur. `dbOrders.js` 422 döner. Tahsilat `chargeable: false` kalır. Birlikte gösterimin ekran tarifesi belgelerde yoktur. Tarif uydurulmaz.

Teknik seçenekler: iki sonucu kendi katmanında bırakmak, 0.081’i sunucu oranına taşımamak, kasayı blokeli bırakmak. Taşımak belgelerde reddedilir. Gizleme ekranı tanımlı değildir.

Bağımlılık: T3 ve T2 bu soruyu kapatmaz. Uzman oranı gelmeden sayı tahsilata bağlanamaz. Bu hukuk blokudur. Birlikte durup durmama sorusu teknik olarak kullanıcıya açıktır.

Risk: blokeli kasanın yanındaki sayı ödenecek vergi sanılır.

Önerilen yaklaşım, iki sonucu kendi katmanında bırakmaktır. 0.081 kopyalanmaz. Bloke durur. T5 kapanmaz.

İnsan ve uzman: kullanıcı birlikte durmayı seçer. Vergi uzmanı, sayı sunucu oranına veya tahsilata bağlanmadan önce gerekir.

Uygulama ön koşulu: kullanıcı seçimi. Seçim kod ve ekran değiştirmez. Tahsil edilebilir oran ayrı uzman onayına kalır.

Durum: `READY FOR USER DECISION`. 0.081’i tahsilat oranı yapmak `BLOCKED BY LEGAL REVIEW` kalır.

## Karar matrisi

| Karar | Konu | Durum | Ek blok | Kapanış |
| --- | --- | --- | --- | --- |
| T1 | Kargo kaynağının rolü | Kullanıcı onayı T1-b | Tutarı yasal ücret saymak BLOCKED BY LEGAL REVIEW | Hukuken açık |
| T2 | CHF kurunun kaynağı | Kullanıcı onayı T2-a | Kurdan fiyat ilanı BLOCKED BY LEGAL REVIEW | Hukuken açık |
| T3 | Vergi yapılandırmasının yeri | Kullanıcı onayı, mimari tercih: AB tablosundan ayrı | Oran içeriği BLOCKED BY LEGAL REVIEW | Hukuken açık |
| T4 | Onay kaydının yeri | OPEN | Soruyu kuyrukla kapatmak BLOCKED BY LEGAL REVIEW | Açık |
| T5 | Vitrin sayısı ve sunucu blokesi | Kullanıcı onayı T5-a | Sayıyı tahsilat oranı yapmak BLOCKED BY LEGAL REVIEW | Hukuken açık |

T1-b, T2-a, T5-a ve T3 mimari tercihi teknik kayıttır. Hukuk sorusu kapanmış değildir. T4 açıktır.

## Hukuk

Soru 1–31 uzman yazısı ve kullanıcının kabulü olmadan kapanmaz. T1 için soru 8 ve 11, T2 için soru 8, 9, 10 ve 11, T3 için eşik, temsilci ve soru 6, T5 için aynı vergi soruları işaret gerektiren konulardır. T4, 31 sorunun tamamını taşır ve hiçbirini cevaplamaz.

## Uygulamaya geçiş

T1-b, T2-a, T5-a ve T3 mimari tercihi kayıtlıdır. Dosya, oran ve Tax Provider bağlantısı yoktur. Adım 3 ve Adım 7 açılmadı. Kod, veri tabanı, vergi, kur, kargo, Faz 2 dosyaları ve satış kilidi durur. `BUZZARD_SALES_ENABLED` `"0"` kalır. Sonraki adım ayrı kullanıcı onayı bekler.
