# T4 güvenlik tamamlama incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu inceleme `PHASE3_T4_FINAL_SECURITY_ARCHITECTURE.md` belgesine eklenen iki güvenlik gereksinimini kaydeder. Belge artık yedekleme bütünlüğünü ve dört rolün yetki ayrımını da taşır. Bu inceleme mimari belgenin kaydıdır. Uygulama yoktur. T4 tamamlanmaz. Adım 4 açık kalır. Adım 5 başlamaz.

T1-b, T2-a, T3 ve T5-a durur. 31 hukuk sorusu açık kalır. `switzerland_approvals` ve `switzerland_approval_events` mimari öneri olarak durur. `core_approvals`, `core_system_events` ve `commerce_go_live` değişmez. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## Eklenen güvenlik gereksinimleri

Birinci gereksinim, `switzerland_approval_events` zincirinin nasıl doğrulanacağı, zincirin hangi sabitten başlayacağı, yedeğin canlı dosyanın dışında nasıl duracağı ve dosyanın tamamının değiştirilmesinde hangi riskin kalacağıdır. Harici arşiv bu risk için gereklidir. Kurulumu ayrı karardır.

İkinci gereksinim, Product Owner, Catalogue/Data Owner, Legal Expert ve Final Human Approver rollerinin aynı kayıtta ayrılmasıdır. Yapay aktör hukuki onay veremez. Talep sahibi ile nihai onay veren aynı kişi olamaz. Rol kontrolü sunucu oturumundadır. Kimlik ve rol olay satırında durur.

## Rol ve yetki matrisi

Aynı kayıttaki dört kimlik dört farklı kişidir. Biri eksikse kayıt `BEKLEMEDE` kalır. Dört rolün her biri, kendi hazırladığı veya değerlendirdiği kaydı tek başına nihai onaylayamaz.

| Rol | Girebilir | İnceleyebilir | Verebilir | Kesinlikle yapamaz | Tek başına nihai onay |
| --- | --- | --- | --- | --- | --- |
| Product Owner | SKU, ürün olgusu, belge, istek gerekçesi | Kendi ürün kaydı ve onay durumu | İstek | Nihai onay, ret, geri çekme, hukuk görüşü, katalog kaydını yoktan yazma, vergi, kargo, ödeme, satış | Hayır |
| Catalogue/Data Owner | Mevcut kayıt kontrolünün sonucu | Katalog kimliği, SKU bağlantısı, kapsam biçimi | Kaydın mevcut olup olmadığı | Eksik SKU doldurma, yeni eşleme, hukuk görüşü, nihai onay, ret, geri çekme, satış kilidi | Hayır |
| Legal Expert | Değerlendirme metni ve dayanak | Ürün olgusu, katalog kontrolü, açık soru | Değerlendirme görüşü | Soruyu kapatma, nihai onay, ret, geri çekme, eşlemeyi hüküm sayma, satış kilidi | Hayır |
| Final Human Approver | Karar gerekçesi | Dört rolün kaydı ve denetim zinciri | `APPROVED`, `REJECTED`, `WITHDRAWN` | Aynı kayıtta istek veya değerlendirme yazıp karar vermek, yapay aktör adına karar, vergi, kargo, ödeme, satış | Hayır |

Yapay aktör bu tabloda yoktur. `ai`, `ai_` ve `ai-` önekleri istek, kontrol, değerlendirme, onay, ret ve geri çekmede reddedilir. Sunucu rolü istem gövdesinden almaz. Olay satırı aktör kimliğini, rolü, işlemi, kapsamı ve gerekçeyi taşır.

## Yedekleme ve denetim bütünlüğü tasarımı

Doğrulama üç okumadır. Kayıtlı özet, sabit alanlardan yeniden hesaplanan özete eşittir. Önceki olay kimliği ve önceki özet bir önceki satırla birleşir. Onay satırının güncel durumu, son olayın yeni durumu ile aynıdır. Doğrulama veritabanını değiştirmez.

Başlangıç genesis sabitidir. UTF-8 metin `buzzard-switzerland-approval-genesis-v1` değerinin SHA-256 özeti:

`e0cc96d768b432d6a90cb8cc36a10e6e7ce28157dff2ec353fb75e8b2a9d7764`

Her onayın ilk olayı bu özete bağlanır. Doğrulama bu sabitten başlar.

Yedek, olay sırası, kimlik, önceki özet, içerik özeti ve onayın güncel durumu ile canlı SQLite dosyasının dışında durur. Bağımsız doğrulama bu kopyayı ve genesis sabitini kullanır.

Dosyanın tamamının değiştirilmesi, içeride tutarlı yeni bir zincir ve yeni bir tetikleyici bırakabilir. İç doğrulama o dosyayı kabul eder. Yedek de birlikte değişirse dış kopya da aynı zinciri taşır. `core_system_events` ve dosya günlükleri bu riski kapatmaz.

Harici arşiv bu risk için gereklidir. Sistemi, yeri ve işletmecisi gelecekteki ayrı karardır. Karar yokken arşiv kurulmaz. O zamana kadar doğrulama yedeğin iç tutarlılığını gösterir.

Geri yüklemeden sonra doğrulama yeniden genesis sabitinden başlar. Olay sayısı ve son özet yedekle karşılaştırılır. Onay durumu son olayla karşılaştırılır. Arşiv kararı alındıktan sonra son özet arşivdeki son kayıtla da karşılaştırılır.

## Kalan teknik riskler

İç zincir, dosyanın baştan yazıldığını göstermez. Harici arşiv kararı alınmadan bu risk açıktır.

Dört rolün oturum alanı bugünkü `requireAuth` yolunda yoktur. Bu yol `admin` ve `administrator` bilir. Matris yazılmadan sunucu rolü doğrulayamaz. Bu bağ henüz kurulmamıştır.

Kısmi tekil indeks, tetikleyiciler ve `CHECK` kuralları yazılmamıştır. Uygulama kuralı tek başına yarışı, üzerine yazmayı ve olay silmeyi kapatmaz.

SKU varlığı Adım 4 veri planına bağlıdır. Soru 3 ve 4 açıktır. Biçimi doğru uydurma bir SKU, kayıt kontrolü olmadan satır açabilir. Mimari, kayıt yokken satır açmaz. Kontrol kodu bu turda yoktur.

Yeni tablolar ön yöndeki “yeni tablo yoktur” cümlesiyle aynı kararda değildir. Kullanıcı kabul etmeden tablo açılmaz. Kabul de T4’ü tamamlamaz.

## Açık kararlar

- İki yeni tablonun kabulü.
- Harici arşivin sistemi, yeri ve işletmecisi.
- Dört rolün mevcut yönetici oturumuna bağlanması.
- Hukuk konusu belirtecinin yazımı.
- Ortak `core_system_events` tablosuna genel silme yasağı. İsviçre kanıtı için şart değildir.
- T4’ün beş teknik doğrulamasının kapanması.
- Uygulama onayı.

T1-b, T2-a, T3 ve T5-a açıktan çıkarılmaz. 31 hukuk sorusu açık kalır. Adım 4 açık kalır. Adım 5 için onay yoktur.

## Uygulama öncesi zorunlu koşullar

- İki tablo, `CHECK`, kısmi tekil indeks ve tetikleyiciler onaylı migration metninde durur. Metin bu turda yazılmaz ve çalıştırılmaz.
- İsviçre fonksiyonları `createApproval`, `decideApproval` ve `resumeAfterApproval` çağırmaz.
- Dört rol sunucuda doğrulanır. Final Human Approver, aynı kaydın diğer üç kimliği olamaz. Yapay önek reddedilir.
- Zincir genesis sabitinden doğrulanır. Geri yükleme aynı doğrulamayı yeniden çalıştırır.
- `WITHDRAWN` ilk karar alanlarını bırakır.
- Kayıtta olmayan SKU yazılmaz. Bir SKU kararı başka SKU’yu onaylamaz.
- Vergi, kargo, ödeme, satış ve `commerce_go_live` yeni tabloları okumaz.
- `BUZZARD_SALES_ENABLED` `"0"` kalır.
- Soru 1–31 açık kalır.

Bu koşulların denemesi bu turda yapılmadı.

## Değiştirilmeyen dosyalar ve sistemler

Bu turda değişen dosyalar yalnız şunlardır:

- `audit-output/switzerland-phase3-architecture/PHASE3_T4_FINAL_SECURITY_ARCHITECTURE.md`
- `audit-output/switzerland-phase3-architecture/PHASE3_T4_SECURITY_COMPLETION_REVIEW.md`

Üretim kodu, `server/`, `data/`, `docs/`, veri tabanı, migration, test, Faz 1 ve Faz 2 değişmedi. `core_approvals`, `core_system_events` ve `commerce_go_live` değişmedi. Phase 3 karar dosyası değişmedi. Commit, push, merge ve deploy yapılmadı.

## T4 durum değerlendirmesi

T4 tamamlanmış değildir. Ön yön durur. Beş teknik doğrulama açıktır. Bu tamamlama, mimari belgeye iki gereksinim ekler. Tablo, tetikleyici, indeks, rol oturumu, yedek aracı ve harici arşiv kurulmamıştır. Adım 4 açık kalır. Adım 5 başlamaz.
