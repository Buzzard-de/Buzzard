# T3, T4 ve T5 karar analizi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor Faz 3 belgelerindeki T3, T4 ve T5’i inceler. T1 ve T2 metinleri değiştirilmez. 31 hukuk sorusu açık kalır. Kararlar kullanıcı adına kapatılmaz. Kod, vergi, kur, kargo, veri tabanı ve Faz 2 dosyaları durur.

## Tanımlar

`PHASE3_OPEN_DECISIONS.md`:

- T3. Açık. İsviçre oran dosyasının yolu nedir? Dosya yoktur. `standard-vat.json` içine yazılmaz.
- T4. Açık. İsviçre hukuk onayları `core_approvals` içinde mi durur, ayrı kuyruk mu ister? Ayrı kuyruk bu planda açılmaz.
- T5. Açık. Vitrindeki 0.081 ile sunucunun `tax_rate_unknown` sonucu, uzman oranı gelene kadar birlikte mi gösterilir? Tahsilat tarafı bugün zaten bloke eder.

Adım 2, T3 için ayrı bir dosya yolu önermeyi, dosyayı oluşturmamayı ve içine oran yazmamayı söyler. `chargeable` tahsil edilebilir olmaz. `standard-vat.json` içine CH konmaz. Oranları ancak vergi uzmanından sonraki bir onay yazar.

Adım 3, T4 için `core_approvals` ve `commerce_go_live` kayıtlarının yetip yetmeyeceğini insana bırakır. Yeni tablo açılmaz. Yapay aktör onaylayamaz.

T5’in belgelerdeki karşıtı, 0.081 sayısının sunucu oranı yerine geçmesidir. `PHASE3_SWITZERLAND_REQUIREMENTS.md` bunu reddeder. Ayrı bir gizleme veya yeni ekran tarifesi belgelerde yoktur. Bu rapor o tarife uydurmaz.

## T3. İsviçre oran dosyasının yolu

Amaç, AB-27 tahsilat tablosundan ayrı duracak dosyanın yerini belirlemektir. Amaç oran seçmek değildir.

Bugün dosya yoktur. Vitrin `data/buzzard_europe_countries.json` CH kaydında `taxRate: 0.081` tutar. `lib/market/tax.ts` bu sayıyı okur ve `chargeable` taşımaz. Tahsilat `data/standard-vat.json` dosyasını `server/lib/commerce/taxProvider.js` ile okur. CH anahtarı yoktur. Sonuç `tax_rate_unknown` ve `blocked: true` olur. Bilinen ülkede bile `chargeable: false`, `currency: EUR` ve `vatRateVerified: false` kalır. `server/lib/commercialIntegrations.js` aynı bloke sonucu `NEEDS_LEGAL_REVIEW` ile taşır. `server/lib/pricing/isolatedMarketPrices.js` iki dosyayı da okumaz. Oranı çağıran verir.

Belgelerdeki durumlar şunlardır. Ayrı dosya yoktur ve bu planda oluşturulmaz. CH, `standard-vat.json` içine yazılmaz. Vitrin kaydı tahsilat kaynağı değildir. İleride ayrı dosya ancak `chargeable: false` ile durur. Oranı tahsil edilebilir yapmak uzman ve insan onayı ister. Adım 2, onay gelince yol önerebilir. Yolun adı belgelerde yazılı değildir. Bu rapor ad uydurmaz.

Ayrı dosyanın yokluğu, AB tablosunu karıştırmaz. Dezavantajı, vitrin sayısı ile sunucu blokesinin iki yerde durmasıdır. `standard-vat.json` içine CH koymak belgelerde yasaktır. Vitrin kaydını tahsilat kaynağı yapmak T5’i erken kapatır. Dosyayı bu planda oluşturmak Adım 2’nin “oluşturma” yasağına girer. İçine oran yazmak vergi değeri belirler.

Market motoru vitrin sayısını üretir. Kasa ve `server/lib/dbOrders.js` tahsilat blokesine bağlıdır. Fiyat motoru, kur fonksiyonu ve dört kargo yolu bu dosyaya bağlı değildir. T1-b ve T2-a bu bağın dışında kayıtlıdır. Adım 2’nin bağımlılığı Adım 1 kaydıdır. Adım 2 ayrı onay olmadan başlamaz.

Güvenlik riski, 0.081 sayısının tahsil edilmiş oran gibi okunmasıdır. Uyum riski, açık olan iki eşik, istisna ve temsilci sorularının bir dosya yoluyla kapanmış sayılmasıdır. Soru 6 da oran tutarını seçtirmez.

Vergi uzmanı, oran yazılmadan önce gerekir. Adlandırılmış insan onaycısı, `chargeable` doğru yapılmadan önce gerekir. Kullanıcı, yolun adını Adım 2 açıldığında kendisi seçer. Bu rapor yolu seçmez.

Önerilen yaklaşım, belgedeki Adım 2 cümlesidir: yol ancak o adım onaylanınca önerilir, dosya oluşturulmaz, oran yazılmaz, CH AB tablosuna konmaz, `chargeable` yanlış kalır. Bu yaklaşım T3’ü kapatmaz.

## T4. Onay kaydının yeri

Amaç, İsviçre hukuk kararının hangi kayıtta duracağını seçmektir. Amaç onay vermek değildir.

`server/lib/controlCenter.js` `core_approvals` tablosuna bekleyen kayıt yazar. Kuyruk yapay görevler içindir. Yapay aktör onaylarsa `AI_SELF_APPROVAL_DENIED` döner. Onaylayan kimliği boşsa `HUMAN_APPROVER_REQUIRED` döner. `server/lib/commerce/goLiveApproval.js` `commerce_go_live` kaydı açar. `PRODUCTION_SAFETY_LOCK` sabittir. Onay satış anahtarını değiştirmez. İsviçre soruları bu iki kayda bağlı değildir. Ayrı hukuk kuyruğu kodda yoktur.

Belgelerdeki durumlar şunlardır. Sorular bugün kayıtsız durur. İnsanın, iki mevcut kaydın yetip yetmeyeceğini seçmesi Adım 3’tedir ve yapılmamıştır. Ayrı kuyruk bu planda açılmaz. Mevcut kuyruğa bağlamak da bu planda yapılmaz. Yeni tablo açılmaz.

Kayıtsız durmak, yapay görev onayını hukuk onayı sanmayı önler. Dezavantajı, 31 sorunun bir insan kuyruğunda izlenmemesidir. İz sürme bu belgededir. `core_approvals` içine taşımak, hukuk sorusunu yapay görev akışına bağlar. `commerce_go_live` içine taşımak, canlıya geçiş kaydıyla karıştırır. İkisi de satış kilidini açmaz. Ayrı kuyruk açmak planın açık yasağıdır ve göç ister. Göç bu planda yoktur.

Onay motoru satış motorundan ayrıdır. `salesMode.js` ve `salesSafetyGate.js` bu kayıtlardan İsviçre kararı okumaz. Gizlilik silme isteği kendi insan onayını `customerPrivacyReadiness.js` içinde tutar. O akış T4’ün hukuk kuyruğu değildir. T1, T2 ve T3 bu seçime bağlı değildir.

Güvenlik riski, yapay aktörün hukuk sorusunu kapatmasıdır. Mevcut kod bunu `core_approvals` için reddeder. Yeni bir bağ bu reddi taşımadan kurulursa risk büyür. Uyum riski, kuyruğa yazılmış bir satırın 31 sorudan birini cevaplamış sayılmasıdır. Kuyruk kararı, uzman yazısının yerine geçmez.

İnsan, Adım 3’te yeterliliği seçer. Uzman, soru 1–31 için ayrıca gerekir. Adlandırılmış onaycı, tahsil edilebilir vergi, fiyat ilanı, ithalatçı sıfatı, ürün kapıları, gümrük kodu, satış anahtarı ve canlı tedarikçi için gerekir. Bu rapor o seçimleri yapmaz.

Önerilen yaklaşım, belgedeki bekletmedir: iki kayıt İsviçre sorularına bağlanmaz, ayrı kuyruk açılmaz, yapay aktör yasağı durur. Yeterlilik kararı kullanıcıya kalır. Bu yaklaşım T4’ü kapatmaz.

## T5. Vitrin sayısı ve sunucu blokesi

Amaç, 0.081 ile `tax_rate_unknown` sonucunun uzman oranı gelene kadar birlikte durup durmayacağını seçmektir. Amaç oranı eşitlemek değildir.

İki sonuç bugün ayrı katmanlardadır. Vitrin 0.081 okur. Sunucu CH için `tax_rate_unknown` döner. `checkoutService.validateCheckout` vergi `ok` değilse `BLOCKED` olur. `dbOrders.js` blokeli vergide 422 döner. Tahsilat `chargeable: false` kalır. Birlikte gösterimin ekran düzeni belgelerde tarif edilmemiştir. Tarif uydurulmaz.

Belgelerdeki durumlar şunlardır. Birlikte durma sorusu açıktır. Tahsilat bugün bloke eder. 0.081 sunucu oranının yerine geçmez. Seçim belgesi bu sayıyı sunucu oranı diye yazarsa T5 erken kapanır. Oranı tahsil edilebilir yapmak T5’ten ayrı bir uzman ve insan onaydır.

Birlikte durmanın avantajı, vitrin tahminini tahsilatmış gibi silmemesi ve kasayı blokeli bırakmasıdır. Dezavantajı, 0.081 sayısının tahsil edilmiş oran gibi okunabilmesidir. `PHASE3_GAP_ANALYSIS.md` ve `PHASE3_FINAL_REPORT.md` bu riski yazar. 0.081’i sunucu oranına taşımak belgelerde reddedilir. Kasayı bu sayıyla açmak `chargeable: false` kuralını bozar.

Market motoru vitrin sayısını üretir. Kasa ve veri tabanı siparişi sunucu blokesine bağlıdır. Kur yolu ve dört kargo yolu T5’i cevaplamaz. T2’nin “CHF fiyat türetilemez” cümlesi T5’i kapatmaz. T3’ün dosya yolu da bu gösterim sorusunu cevaplamaz.

Güvenlik riski, bloke kasanın yanında duran sayının ödenecek vergi sanılmasıdır. Uyum riski, sayının uzman oranı gelmeden yasal İsviçre oranı diye kullanılmasıdır. Soru 6 ve Faz 2’deki eşik soruları açık kalır.

Kullanıcı, birlikte gösterimin sürüp sürmeyeceğini seçer. Vergi uzmanı, sayı sunucu oranına veya tahsilata bağlanmadan önce gerekir. Bu rapor ikisini de seçmez.

Önerilen yaklaşım, iki sonucu kendi katmanında bırakmaktır. 0.081 tahsilat dosyasına kopyalanmaz. Sunucu blokesi durur. Birlikte gösterim sorusu açık kalır. Bu yaklaşım T5’i kapatmaz.

## Ortak durum

18 Aralık 2026 kaydı: kullanıcı T1-b, T2-a ve T5-a onayını verdi. Ardından T3 için ayrı ve bağımsız İsviçre yapılandırmasını mimari tercih olarak onayladı. Dosya adı, dosya, Tax Provider bağlantısı ve oran yoktur. T4 açıktır. Hukuk oranı açıktır. Soru 1–31 açıktır. `BUZZARD_SALES_ENABLED` `"0"` kalır. `data/standard-vat.json` 27 AB kodu olarak kalır. CH anahtarı yoktur. `tax_rate_unknown` ve `BLOCKED` sürer.

Kullanıcı bu üç kararı ayrıca seçmeden Adım 2, Adım 3 ve gösterim değişikliği başlamaz.
