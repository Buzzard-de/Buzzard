# Adım 1 tamamlanma kapısı

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor Adım 1’in tamamlanıp tamamlanmadığını mevcut Faz 3 belgelerine göre kontrol eder. Yeni teknik karar vermez. T3 ve T4 kapatılmaz. Kod, tutar, kur, oran, veri tabanı ve Faz 2 dosyaları değişmez. Adım 2 açılmaz.

## Okunan belgeler

- `PHASE3_IMPLEMENTATION_PLAN.md`
- `PHASE3_OPEN_DECISIONS.md`
- `PHASE3_STEP1_PREPARATION_REVIEW.md`
- `PHASE3_T1_T2_DECISION_ANALYSIS.md`
- `PHASE3_T3_T4_T5_DECISION_ANALYSIS.md`
- `PHASE3_T1_T5_CONSOLIDATED_DECISION_REVIEW.md`
- `PHASE3_T1_T2_T5_FINAL_USER_OPTIONS.md`
- `PHASE3_DEPENDENCY_MAP.md`
- `PHASE3_FINAL_REPORT.md`
- `PHASE3_SWITZERLAND_REQUIREMENTS.md`

## Doğrulanan kullanıcı kararları

`PHASE3_OPEN_DECISIONS.md` kayıt tarihi 18 Aralık 2026’dır. Üç onay orada yazılıdır.

- T1-b. Dört kargo yolunun görevi belgelenir. Vitrin `lib/market/shipping.ts`. Kural motoru `server/lib/shippingEngine.js`. Sunucu kasası `server/lib/commerce/shippingProvider.js`. Veri tabanı siparişi `server/lib/dbShipping.js`. Birleştirme yoktur. Tek kaynak bağlantısı Adım 7’den önce uygulanmaz.
- T2-a. `getExchangeRate` CHF fiyat üretmek için kullanılmaz. Sabit kur yoktur. Kur sağlayıcısı seçilmez.
- T5-a. Vitrindeki 0.081 ile sunucudaki `tax_rate_unknown` sonucu ayrı kalır. Sunucu `BLOCKED` kalır. 0.081 tahsilat oranına dönüştürülmez.

Aynı üç onay `PHASE3_IMPLEMENTATION_PLAN.md` Adım 1 kaydında, birleşik incelemede ve seçenek dosyasının 18 Aralık 2026 kaydında da durur.

## Adım 1’in kapsamı

Planın Adım 1 cümlesi: üç kargo hesabından hangisinin vitrin, hangisinin kasa olduğunu yaz. Vergi için vitrin kaydı ile `taxProvider` ayrımını koru. Kur kaynağını seç veya CHF fiyatın kurdan türetilemeyeceğini yaz. Adım dosya seçer, tutar yazmaz. Bağımlılık yoktur.

Hazırlık incelemesi bu cümleye iki sınır ekler. Plan üç hesap sayar. Kod dört çağrı yolu gösterir. Seçim belgesi dördüncü yolu da adlandırır. Onay metni vitrin çağrısını, kasa çağrısını, eski sipariş eklentisini ve veri tabanı siparişini ayırır. Bir yolu silmek veya diğerine bağlamak Adım 7’dedir.

Aynı inceleme Adım 1’in açık teknik kararlarını T1 ve T2 diye yazar. T3, T4 ve T5’i Adım 2, Adım 3 ve sonraki gösterim işi diye yazar. Adım 1 onları kapatmaz.

T1 analizinde T1-b, planın “hangisi vitrin, hangisi kasa” cümlesine uyan seçenek diye yazılıdır. Rol yazar, tutar yazmaz, dördüncü yolu içerir, Adım 7’yi bekletir.

T2 analizinde T2-a, planın izin verdiği alternatif cümle diye yazılıdır. Bugünkü fonksiyonla CHF fiyat EUR fiyattan türetilmez. Sağlayıcı ve sabit kur seçilmez.

## Tamamlanma kriterleri

Kriterler yalnız bu belgelerden çıkar.

1. Vitrin ve kasa çağrısı yazılır. Hazırlık incelemesi dört yolun da adını ister.
2. Vitrin vergi kaydı ile `taxProvider` ayrı kalır.
3. Kur kaynağı seçilir veya CHF fiyatın kurdan türetilemeyeceği yazılır.
4. Seçim dosya adı ve çağıran roldür. Yeni tutar, oran ve kur yazılmaz.
5. Adım 1’in kendi bağımlılığı yoktur. T1 ve T2 kullanıcı onayından önce seçim cümlesi yazılmaz.
6. Belge kontrolü dört kargo yolunu ve iki vergi yolunu adıyla arar. `data/standard-vat.json` 27 kod kalır ve `CH` içermez. `render.yaml` satır 118 ve 233 `"0"` kalır. 31 soru değişmez. Faz 2 klasörleri değişmez.
7. Adım, açık hukuk sorusu varken belge olarak kalır. Kod yazmaya dönmez.

## T1

Tamamlanma: Adım 1’in kargo cümlesi için kayıtlıdır.

Kanıt: `PHASE3_OPEN_DECISIONS.md` T1 satırı dört rolü ve dört dosyayı yazar. T1 analizi, T1-b’nin plan cümlesine uyduğunu yazar. Hazırlık incelemesinin istediği dördüncü yol, `server/lib/dbShipping.js` olarak bu satırdadır. Birleştirme ve Adım 7 bağlantısı aynı satırda reddedilir.

Sınır: Bu teknik onaydır. Tutar yasal kargo ücreti değildir. Soru 8 ve 11 açıktır. T1 hukuken `KAPALI` değildir.

## T2

Tamamlanma: Adım 1’in kur cümlesi için kayıtlıdır.

Kanıt: Kullanıcı T2-a’yı onayladı. T2 analizi bu seçeneği “türetilemeyeceğini yazmak” diye tanımlar ve planın alternatif cümlesi der. Karar kaydı `getExchangeRate` ile CHF fiyat üretimini, sabit kuru ve kur sağlayıcısını reddeder.

Sınır: CHF etiketi kur değildir. Kurdan fiyat ilanı yoktur. Soru 8, 9, 10 ve 11 açıktır. T2 hukuken `KAPALI` değildir.

## T3

Bağımlılık: Adım 2’dedir. Plan, bağımlılığını Adım 1 diye yazar. Hazırlık incelemesi Adım 1’in T3’ü kapatmadığını yazar. Birleşik inceleme, T1-b ve T2-a kaydının yazıldığını ve Adım 2’nin yine de ayrı onay olmadan açılmadığını yazar.

Durum: `Açık`. Oran dosyasının yolu seçilmemiştir. `standard-vat.json` içine CH yazılmaz. Bu açıklık Adım 1’in eksik koşulu değildir.

## T4

Bağımlılık: Adım 3’tedir. Plan, bağımlılığını Adım 1 diye yazar. T3 analizinde T1, T2 ve T3 bu seçime bağlı değildir. Birleşik inceleme T4’ü T3’e bağlamaz. Adım 3 bu kayıtla açılmaz.

Durum: `Açık`. `core_approvals` ile ayrı kuyruk arasında seçim yoktur. Bu açıklık Adım 1’in eksik koşulu değildir.

## T5

Tamamlanma: Gösterim kararı olarak kayıtlıdır. Adım 1’in tamamlanma listesinde zorunlu karar değildir.

Kanıt: Hazırlık incelemesi T5’i Adım 1’in kapattığı kararların dışında tutar. Planın Adım 1 cümlesi ise vitrin kaydı ile `taxProvider` ayrımının korunmasını ister. Kullanıcı T5-a ile bu ayrımı onayladı. 0.081 tahsilat oranı yapılmaz. Sunucu `BLOCKED` kalır.

Sınır: Soru 6 ile eşik ve temsilci soruları açıktır. T5 hukuken `KAPALI` değildir. T5 kaydı Adım 2’yi açmaz.

## 31 hukuk sorusu

Durum: 1’den 31’e kadar her satır `PHASE3_OPEN_DECISIONS.md` içinde `Açık`tır.

Hazırlık incelemesi, Adım 1’in bu soruların cevabını gerektirmediğini yazar. Soru 8 ve 11 kargo ve fiyat gösterimine yakındır. Bir dosyayı teknik kaynak seçmek, tutarı PBV’ye uygun yapmaz. Soru 6 ve T3 oran işidir. Adım 1 oran seçmez. Soru 1–5, 7 ve 12–31 Adım 4 ve Adım 6’ya aittir.

Kapanış kuralı durur. Uzman yazısı ve kullanıcının o yazıyı kabul etmesi olmadan hiçbir soru `KAPALI` olmaz. T1, T2 ve T5 onayı bu 31 soruyu kapatmaz.

## T3 ve T4 zorunlu mu

Hayır. Bu sonuç varsayım değildir.

- Plan, T3’ü Adım 2’ye ve T4’ü Adım 3’e koyar. İkisinin bağımlılığı Adım 1’dir. Adım 1’in bağımlılığı yoktur.
- Hazırlık incelemesi açık teknik karar olarak T1 ve T2’yi yazar. T3 ve T4’ü Adım 1’in kapatacağı işler arasından çıkarır.
- T1 analizi, T3 ve T4’ü bu raporun kapatmadığı işler diye ayırır.
- Karar kaydı, T1, T2 ve T5 onayının T3 ve T4’ü kapatmadığını ayrıca yazar.

T3 ve T4 açık kaldığı için Adım 1 eksik sayılmaz. Açık kaldıkları için Adım 2 ve Adım 3 de başlamaz.

## Sonuç

Adım 1, belge olarak tamamlanmıştır. Eksik tamamlanma koşulu yoktur.

Karşılanan koşullar:

- Vitrin, kasa, kural motoru ve veri tabanı siparişi T1-b kaydında adıyla yazılıdır.
- CHF fiyatın `getExchangeRate` ile türetilmeyeceği T2-a kaydında yazılıdır. Sabit kur ve sağlayıcı seçilmemiştir.
- Vitrin 0.081 sonucu ile sunucu `tax_rate_unknown` sonucu T5-a kaydında ayrı tutulmuştur. Bu, planın vergi ayrımı cümlesini korur. T5, Adım 1’in zorunlu kararı değildir ve ayrıca onaylanmıştır.
- Seçim cümlesi dosya ve rol yazar. Yeni kargo tutarı, vergi oranı ve kur yazılmaz.
- T1 ve T2, seçim cümlesinden önce kullanıcı tarafından onaylanmıştır.
- T3 ve T4 açık bırakılmıştır. Belgeler onları Adım 1 koşulu saymaz.
- 31 hukuk sorusu açıktır.

Bu tamamlanma kod adımı değildir. Plan, kapanmayan hukuk sorusu varken adımı belge olarak tutar. Satış kilidi, vergi dosyası ve dört kargo çağrısı yerinde durur.

## Doğrulama

- `PHASE3_OPEN_DECISIONS.md`: T1-b, T2-a ve T5-a yazılıdır. T3 ve T4 `Açık`tır. Soru 1–31 `Açık`tır.
- `data/standard-vat.json`: 27 ülke kodu vardır. `CH` yoktur.
- `render.yaml` satır 118 ve 233: `BUZZARD_SALES_ENABLED` değeri `"0"`dır.
- İzlenen üretim dosyalarında diff yoktur.
- Bu rapor Faz 2 klasörlerine yazmamıştır.

## Durulan yer

Adım 2, Adım 3 ve Adım 7 bu kapı turunda açılmadı. Sonraki kayıt: kullanıcı T3’ü mimari tercih olarak onayladı. Hukuk oranı ve T4 açıktır. Adım 3 bu kayıtla açılmaz.
