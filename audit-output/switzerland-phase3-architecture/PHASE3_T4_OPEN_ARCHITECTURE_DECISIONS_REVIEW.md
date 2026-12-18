# T4 açık mimari karar incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor iki açık konuyu karşılaştırır. Birinci konu, `switzerland_approvals` ve `switzerland_approval_events` tablolarının kabulüdür. İkinci konu, denetim olaylarının canlı SQLite dosyasının dışında nasıl saklanacağıdır.

Rapor seçenekleri kullanıcının kararı olarak kapatmaz. Ücretli bir hizmet şart değildir. Sunucu, sağlayıcı ve konum seçilmez. Hukuk soruları açık kalır. T1-b, T2-a, T3 ve T5-a durur. Uygulama yoktur.

Dayanak, `PHASE3_T4_FINAL_SECURITY_ARCHITECTURE.md` ve `PHASE3_T4_FIVE_TECHNICAL_VALIDATIONS.md` okumalarıdır. Bugünkü kod `core_approvals` içindedir. `task_id` boş olabilir. Dolu `task_id`, `decideApproval` ile görevi `ASSIGNED` yapar ve `server/plugins/controlCenterPlugin.js` satır 212–214 `resumeAfterApproval` çağırır. `resource_type` serbest metindir ve yapay görev yolu `ai_task` yazar. `core_system_events` yalnız `INSERT` görür. Tetikleyici yoktur. `server/data/audit-log.json` ve `server/data/security-log.json` son kayıtları yeniden yazar.

## 1. Yönetici özeti

İki tablo, İsviçre onayını yapay görev kuyruğundan şema ile ayırır. Aynı veritabanı dosyasında dururlarsa dosyanın tamamının değişmesi her iki tabloyu da değiştirir. Ayrı bir SQLite dosyası bu ayrımı dosya düzeyine taşır. Mevcut `core_approvals` içinde kalmak ön yöndeki “yeni tablo yoktur” cümlesine uyar ve beş güvenlik boşluğunu şemada bırakır.

Harici arşiv, canlı dosya baştan yazılsa bile eski zincirin okunabilmesi içindir. Aynı makinedeki salt okunur kopya işletmesi en küçüktür ve aynı yetkiyle değiştirilebilir. Ayrı sunucu bağımsızlığı artırır ve ikinci bir işletme yükü getirir. İmzalı sürüm dosyaları Buzzard’ın kendi diskinde durabilir. İmza anahtarı uygulama sunucusunun dışındaysa sahte zincir kabul edilmez. Anahtar aynı sunucudaysa imza, dosya değişimini kapatmaz. Hibrit yol, yerel ekleme kaydı ile anahtarı dışarıda tutulan imzalı kopyayı birlikte kullanır.

Ücretli SaaS gerekmez. Açık araçlarla kendi altyapıda durabilecek yollar da tablodadır. Karar kullanıcıdadır.

## 2. İki tablo mimarisi karşılaştırması

### Ayrı olmanın teknik avantajı

`switzerland_approvals` içinde `task_id` sütunu yoktur. İsviçre satırı `resumeAfterApproval` çağrısına kimlik olarak verilemez. `CHECK` yalnız `switzerland_product` ve `switzerland_legal_topic` kabul eder. Bu kural `ai_task` eklemesini reddetmez çünkü o ekleme başka tablodadır. Kısmi tekil indeks yalnız İsviçre bekleyen satırlarını bağlar. Olay tablosunun `UPDATE` ve `DELETE` tetikleyicisi kontrol merkezinin diğer olaylarını durdurmaz. İstek kimliği, karar kimliği ve geri çekme alanları yapay görev satırına boş sütun olarak eklenmez.

### Mevcut akışlarla çakışma

Çakışma, İsviçre fonksiyonu `createApproval`, `decideApproval`, `updateTaskStatus` veya `resumeAfterApproval` çağırırsa doğar. Ayrı tablo bu çağrıyı şemadan engellemez. Kod yolu ayrı durmalıdır. `ai_task` satırları `core_approvals` içinde kalır. Kısmi indeks oraya konmaz. `commerce_go_live` okunmaz. Vergi, kargo, ödeme ve satış yeni tabloları okumaz. Aynı veritabanı dosyasını kullanan yedek, iki tabloyu da taşır. Bu bir kod çakışması değildir. Dosya değişiminde birlikte taşınmadır.

### Güvenlik, bütünlük ve denetim

Bekleyen çiftin tekilliği indeks ile durur. Kapsam `CHECK` ile durur. İlk karar alanları tetikleyici ile durur. `WITHDRAWN` önceki kararı olay satırında bırakır. Zincir genesis `e0cc96d768b432d6a90cb8cc36a10e6e7ce28157dff2ec353fb75e8b2a9d7764` değerinden doğrulanır. Dört rolün kimliği olayda durur. Bu avantajlar tablo yazıldıktan sonra vardır. Bu turda tablo yoktur.

### Bakım ve işletme yükü

Yeni şema nesneleri, ayrı fonksiyonlar ve zincir doğrulaması eklenir. Mevcut yapay görev yolu aynı kalır. İkinci bir veritabanı sunucusu gerekmez. Yedekleme, mevcut SQLite dosyasının kopyasına iki tabloyu da dahil eder. Ücretli hizmet gerekmez. Yük, migration metninin, tetikleyicilerin ve ayrı kod yolunun sonraki değişikliklerde bozulmamasıdır.

### Mevcut sistemde kalmanın riski

`core_approvals` üzerinde `CHECK` ile iki İsviçre türü zorunlu kılınırsa `ai_task` eklemesi reddedilir. Zorunluluk yalnız uygulama kodundaysa başka bir yazıcı boş kapsam veya dolu `task_id` koyabilir. Dolu `task_id` görevi sürdürür. `decideApproval` önceki `decided_by` değerinin üzerine yazar. `WITHDRAWN` yoktur. `core_system_events` silinebilir. Ortak tabloya silme yasağı bütün olay yazıcılarını bağlar. `requested_by` sütunu yoktur.

### Uygulama bağımlılıkları

Kullanıcının tablo kararını kabul etmesi gerekir. Ön yön yeni tablo istemez. İkisi aynı anda yürürlükte değildir. Adım 4 ürün kaydı yokken ürün satırı açılmaz. Dört rolün oturum alanı `requireAuth` içinde yoktur. Harici arşiv, dosyanın baştan yazılmasını görmek için ayrı karardır. Satış kilidi bu tabloların konusu değildir.

### Alternatifler

| Seçenek | Artı | Eksi |
| --- | --- | --- |
| A. İki tablo, mevcut SQLite dosyasında | Yapay görev yolu değişmez. Şema kapsamı, tek bekleyen satırı ve olay silmeyi İsviçre kaydında tutar. Ek sunucu yok | Canlı dosya değişince iki tablo da değişir. Ön yön ile çelişir. Migration ve ayrı kod yolu gerekir |
| B. `core_approvals` üzerinde kalmak | Yeni tablo yok. Ön yön ile aynı cümlededir. Mevcut onay ekranı durur | `task_id`, serbest `resource_type`, üzerine yazılan karar ve ortak olay tablosu beş güvenlik boşluğunu bırakır. Şema `CHECK` değeri `ai_task` ile çatışır |
| C. Aynı iki tablonun ayrı bir SQLite dosyasında durması | Ana `buzzard.db` değişince onay defteri aynı dosyada değildir. Yapay görev migration’ı bu dosyaya yazmaz | İki dosya, iki yedek ve iki bağlantı vardır. İşlem iki dosyayı tek atomik yazmada birleştirmez. Ayrı dosya da baştan yazılabilir. Harici arşiv yine gerekir |

C, A’nın tablolarını ikinci bir dosyaya koyar. Ücretli hizmet gerekmez. Dosya yolu ve konum bu raporda seçilmez.

## 3. Harici audit arşivi seçenekleri

Dört seçenek de açık araçlarla ve Buzzard’ın kendi diski veya kullanıcının kendi makinesi ile kurulabilir. Sağlayıcı adı ve makine yeri seçilmez.

| Ölçüt | 1. Yerel salt okunur arşiv | 2. Ayrı sunucuda arşiv | 3. İmzalı sürümlü dışa aktarma | 4. Hibrit |
| --- | --- | --- | --- | --- |
| Güvenlik | Aynı makinede ek dosya. Uygulama yazdıktan sonra dosya salt okunur yapılır | Canlı dosyadan ayrı bir işletim sınırında kopya | Her sürüm, genesis ve son özeti taşır. İmza anahtarı kopyanın dışındaysa sahte zincir imzasız kalır | Yerel ek dosya ile anahtarı dışarıda duran imzalı sürümü birlikte tutar |
| Veri kaybı | Son yazılan olay, kopya alınmadan önce kaybolabilir | Ağ veya ikinci makine durursa son olay gecikir | İki dışa aktarma arasındaki olaylar, sonraki dosyaya girene kadar yalnız canlı dosyadadır | İki kopyadan biri gecikirse diğeri son olayı tutabilir |
| Değiştirilme | Aynı yetki her iki dosyayı da yazar | İkinci makinenin yetkisi ayrıdır. O yetki de değiştirebilir | Anahtar uygulama sunucusundaysa yeni imzalı tarih yazılabilir. Anahtar dışarıdaysa bu yazım imzasız kalır | Tek kopyanın değişmesi diğer kopyanın özeti ile görünür |
| İşletme yükü | En küçük. Ek süreç ve ağ yok | İkinci makine, erişim ve izleme | Dışa aktarma ve imza adımı. Sürekli servis gerekmez | İki adım. Yine ücretli hizmet gerekmez |
| Bağımsız doğrulama | Genesis ve zincir ikinci dosyadan okunur. Okuyan, canlı süreç olmadan doğrular. Aynı kişi her iki dosyayı da üretmiş olabilir | Doğrulayan, canlı sunucuya girmeden ikinci kopyayı okur | Doğrulayan, dosyayı ve imzayı canlı veritabanı olmadan okur | İki kaynaktan biri canlı dosyaya bağlı kalmadan okunur |
| Mevcut yapıya uygunluk | Tek SQLite uygulamasının yanına bir dosya eklenir. `audit-log.json` bu arşiv değildir. O dosya yeniden yazılır | İkinci süreç bugünkü tek dosya düzeninde yoktur | Rapor dosyaları bugün de diskte durur. İmza adımı yenidir | Yerel dosya ve imzalı kopya, mevcut tek uygulama sürecine ikinci bir zorunlu servis eklemeden durabilir |

Yerel arşiv, uygulama kullanıcısının yazamadığı bir dizin ve ekleme sonrası kapanan bir dosya olarak tasarlanır. Doğrulama genesis sabitinden yürür.

Ayrı sunucu, kullanıcının seçeceği bir makinedir. Bu rapor makineyi adlandırmaz. Kopya, olay satırını ve genesis bağını taşır. Canlı dosya değişince ikinci kopyanın son özeti eski kalır ve fark okunur.

İmzalı dışa aktarma, her sürümde olay listesini, olay sayısını, genesis sabitini ve son özeti tek dosyada toplar. İmza açık araçlarla yapılabilir. Araç adı bu raporda zorunlu kılınmaz. Anahtarın yeri ayrı karardır. Anahtar canlı sunucuda durursa seçenek 3, dosya değişimini kapatmaz.

Hibrit, seçenek 1 ile seçenek 3’ü birlikte kullanır. İstenirse seçenek 2 de eklenir. Eklenen her kopya aynı genesis ve aynı son özeti taşır. Biri farklıysa doğrulama başarısızdır.

Geri yüklemeden sonra kontrol şöyledir. Geri yüklenen zincir genesis sabitinden yeniden hesaplanır. Olay sayısı ve son özet, arşivdeki son kayıtla karşılaştırılır. Onay satırının durumu son olayın yeni durumu ile karşılaştırılır. Üçü birleşirse yüklenen zincir doğrulanmış olur. Arşiv yokken yalnız canlı dosyanın iç tutarlılığı kalır.

## 4. Güvenlik riskleri

A ve C, `resumeAfterApproval` bağını sütun yokluğu ile keser. B, dolu `task_id` riskini bırakır.

A, canlı SQLite dosyası değişince onayları da değiştirir. C, ana dosyanın değişmesinden ayrı durur ve kendi dosyasının değişmesini ayrıca taşır. İkisi de harici arşiv olmadan “eski tarih duruyor” demez.

Arşiv 1, aynı makine yetkisinde zayıftır. Arşiv 2, ikinci yetki ve gecikme taşır. Arşiv 3, anahtar canlı sunucudaysa zayıftır. Arşiv 4, kopyalardan birinin yalnız kalması halinde diğerine bakar. Hiçbiri, bütün kopyalar ve imza anahtarı aynı elde değişirse sahte tutarlı bir tarih bırakılmasını şema ile yok etmez. Bu sınır raporda açık kalır.

Dört rolün oturum alanı yokken tablo veya arşiv, kimlik ayrımını kendiliğinden uygulamaz. Soru 3 ve 4 açıkken ürün satırı açılmaz. Arşiv bu veri boşluğunu doldurmaz.

## 5. Maliyet ve işletme karşılaştırması

Ücret satırı yoktur. Karşılaştırma işletme yüküdür.

| Konu | Düşük yük | Yüksek yük |
| --- | --- | --- |
| Tablo yeri | A. Mevcut dosyada iki tablo. Tek yedek | C. İkinci SQLite dosyası. İki bağlantı ve iki yedek |
| Mevcut tablo | B. Yeni nesne yok. Güvenlik boşluğu sürer | B içinde şema `CHECK` denemesi `ai_task` yolunu bozar |
| Arşiv | 1. Yerel dosya | 2. Ayrı makine |
| İmza | 3. Dışa aktarma adımı, sürekli servis yok | 3, anahtar canlı sunucuda tutulursa güvenlik yükü düşer ve risk artar |
| Hibrit | 4. Yerel dosya artı imzalı kopya | 4 içine seçenek 2 eklenirse ikinci makine de işletilir |

Açık kaynak ve kendi disk, 1, 3 ve 4 için yeterlidir. Seçenek 2 de kullanıcının kendi makinesi olabilir. Ücretli barındırma şart değildir.

## 6. Önerilen seçenekler ve gerekçeleri

Bu bölüm kararı kapatmaz. Teknik gerekçe şöyledir.

Tablo konusunda A, beş güvenlik kuralını yapay görev yoluna dokunmadan taşır. B, ön yöne uyar ve o kuralları şemada taşımaz. C, A ile aynı kuralları taşır ve ana dosyadan dosya ayrımı ekler. İkinci dosyanın yedeği ve atomik yazma sınırı C’nin ek yüküdür. Güvenlik gerekçesi A ile C arasındadır. Ön yön gerekçesi B’dedir. Kullanıcı bu üçünden birini seçer.

Arşiv konusunda 4, canlı dosya değişince okunacak ikinci bir kayıt ile anahtarı sunucunun dışında tutulan imzayı birlikte ister. 1 yalnız başına aynı makine riskini bırakır. 2 güçlüdür ve ikinci işletme ister. 3, anahtar dışarıda tutulursa güçlüdür. Anahtarın yeri seçilmeden 3 tek başına kapanmaz. Hibrit, ücretli hizmet istemez. Kullanıcı 1, 2, 3 veya 4’ü seçer. Seçenek 2’nin makinesi bu raporda yoktur.

## 7. Kullanıcının vermesi gereken kararlar

1. Tablo mimarisi: A, B veya C.
2. Arşiv mimarisi: 1, 2, 3 veya 4.
3. İmza anahtarı kullanılacaksa anahtarın canlı uygulama sunucusunun dışında durup durmayacağı. Yer ve araç seçilmeden önce bu ilke seçilir.
4. Seçenek 2 seçilirse makinenin kullanıcıya ait bir makine mi olacağı. Sağlayıcı ve konum bu dosyada yazılmaz.
5. Dört rolün oturum bağının, tablo kararından sonra ayrı bir uygulama konusu olarak açılıp açılmayacağı.

Bu beş madde cevaplanmadan migration, tablo, tetikleyici, indeks ve arşiv yazılmaz.

## 8. Uygulama öncesi bağımlılıklar

- Tablo kararı A veya C ise ön yön ile fark kullanıcı tarafından kabul edilir. B ise beş güvenlik boşluğu açık kabul edilir.
- Arşiv kararı, dosya değişimini görecek kopyanın biçimini belirler.
- Adım 4 SKU ve nitelik kayıtları ürün satırı için durur. 31 soru açık kalır.
- `requireAuth` dört rolü bugün taşımaz.
- `BUZZARD_SALES_ENABLED` `"0"` kalır. `render.yaml` satır 118 ve 233.
- T1-b, T2-a, T3 ve T5-a yeniden karar konusu değildir.
- Kod, veri tabanı ve test bu bağımlılıklar tamamlanmadan yazılmaz.

## 9. Değiştirilmeyen dosyalar ve sistemler

Bu turda yazılan dosya yalnız şudur:

- `audit-output/switzerland-phase3-architecture/PHASE3_T4_OPEN_ARCHITECTURE_DECISIONS_REVIEW.md`

Üretim kodu, veri tabanı, migration, test, Faz 1, Faz 2 ve mevcut karar dosyaları değişmedi. `core_approvals`, `core_system_events`, `commerce_go_live` ve `PHASE3_T4_FINAL_SECURITY_ARCHITECTURE.md` değişmedi. Commit, push, merge ve deploy yapılmadı.

## 10. T4 ve Adım 4 güncel durumu

T4 tamamlanmamıştır. Ön yön durur. Beş teknik doğrulama açıktır. İki tablo ve harici arşiv kullanıcı kararı bekler. Adım 4 açıktır. Soru 3 ve 4 açıktır. Adım 5 başlamamıştır.
