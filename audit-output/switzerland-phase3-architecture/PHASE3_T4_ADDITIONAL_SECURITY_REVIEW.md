# T4 ek teknik güvenlik incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu inceleme `PHASE3_T4_TECHNICAL_SOLUTION_DESIGN.md` içindeki beş açık güvenlik konusunu kaynak kod ve şema ile okur. Tasarım uygulanmaz. T4 tamamlanmaz. Ön yön ve beş teknik doğrulama durur. Adım 4 açık kalır. Adım 5 başlamaz.

Okunan yerler: `server/lib/db.js` satır 3290–3303 ve 3342–3382, `server/lib/controlCenter.js` `recordSystemEvent`, `createApproval` ve `decideApproval`, `server/plugins/controlCenterPlugin.js` satır 179–215. `server` altında `CREATE TRIGGER` bulunmadı. Test çalıştırılmadı. Veri tabanına yazılmadı.

T1-b, T2-a, T3 ve T5-a durur. 31 hukuk sorusu açık kalır. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## 1. Eşzamanlı PENDING kayıtları

Mevcut kod. `createApproval` satır 365–370 her çağrıda yeni bir `id` ile `PENDING` satır ekler. Aynı `resource_type` ve `resource_id` için bekleyen satır aramaz. Ekleme bir işlem bloğunun içinde değildir. `server/lib/db.js` satır 3382 indeksi yalnız `status` sütunundadır.

Şema. `core_approvals` tanımında `(resource_type, resource_id)` için `UNIQUE` veya kısmi tekil indeks yoktur. `resource_type` ve `resource_id` boş kalabilir. Şema eşzamanlı iki `PENDING` satırı engellemez.

Teknik risk. İki istek aynı kapsam için aynı anda gelirse ikisi de `PENDING` olur. Karar yolu satır kimliği ile çalışır. Bir satırın `APPROVED` olması kardeş satırı durdurmaz. Tasarımın “aynı kapsam için tek bekleyen satır” kuralı kodda yoktur.

En güvenli çözüm. Yazıcılar tek bir veritabanı işleminde çalışır. İşlem, aynı `resource_type` ve `resource_id` için `PENDING` satırını kilit altında okur. Satır varsa ekleme reddedilir. Kalıcı kilit, `status = 'PENDING'` koşuluna bağlı kısmi tekil indekstir. İndeks boş kapsamı tekil saymaz. Boş kapsam 5. konuda ayrıca reddedilir. Uygulama katmanındaki tek başına `SELECT` yarışı kapatmaz.

Uygulama. Güvenli kullanım için gerekir. Bu inceleme indeksi ve işlem bloğunu yazmaz. İndeks bir şema değişikliğidir ve ayrı onay ister.

## 2. İsteyen aktör ile karar veren insan

Mevcut kod. `createApproval` istek sahibini sütuna yazmaz. Satır 376–382 olayı `approval.created` olarak ekler. Bu çağrı `actorType` ve `actorId` vermez. İkisi `null` kalır. `ai_recommendation` serbest metindir.

`decideApproval` satır 417–428 aktör tipine ve boş olmayan `decidedBy` değerine bakar. `isAiActor` satır 315–317 yalnız `ai`, `ai_` ve `ai-` önekini reddeder. `approvalActorType` satır 319–320 bu öneklere girmeyen her rolü `human` sayar. HTTP yolu satır 197–199 e-postayı `req.adminUser.email` ve rolü oturumdan alır. Karar, isteği açan kimlik ile karşılaştırılmaz. `decideApproval` satırın mevcut durumunu okumadan `UPDATE` yapar.

Şema. `core_approvals` içinde `decided_by` vardır. İsteyen için ayrı sütun yoktur. `requested_by`, `commerce_go_live` tablosundadır. Satır 3739. `core_approvals` bu sütunu taşımaz. `metadata_json` isteyen kimliği tutabilir. Karar yolu bu nesneyi yazmaz ve mevcut `UPDATE` onu koruma altına almaz.

Teknik risk. İsteği açan kişi ile kararı veren kişi kayıttan ayırt edilemez. Rolü `ai` önekine girmeyen bir oturum, kendi açtığı satırı onaylayabilir. Oluşturma olayı aktörsüzdür. İkinci bir karar, `decided_by` ve `decided_at` değerlerinin üzerine yazar.

En güvenli çözüm. İsteyen kimlik, oluşturma anında sunucu oturumundan ayrı bir alan olarak yazılır ve ilk olayın `actor_id` değerine kopyalanır. Karar e-postası yalnız karar oturumundan gelir. İki kimlik aynıysa, biri boşsa veya karar aktörü yapay öneke giriyorsa çağrı reddedilir. Karar, satır `PENDING` değilse reddedilir. İsteyen alanının yeri, karar sonrası değişmeyen olay satırı ve kilitli bir onay alanıdır. Serbest `ai_recommendation` metni kimlik kanıtı sayılmaz.

Uygulama. Güvenli kullanım için gerekir. Bu inceleme kimlik ayrımını yazmaz.

## 3. `core_system_events` koruması

Mevcut kod. `recordSystemEvent` satır 34–40 yalnız `INSERT` yapar. `server/lib` ve `server/plugins` içinde `core_system_events` için `UPDATE` veya `DELETE` bulunmadı. `server` altında bu tabloyu koruyan bir tetikleyici bulunmadı. Oluşturma olayının metadata’sı yalnız `riskLevel` taşır. Karar olayının metadata’sı boş nesnedir. Olaylar birbirine bağlı bir özet taşımaz.

Şema. Satır 3342–3352 tabloyu normal bir tablo olarak açar. `UPDATE` ve `DELETE` için yasak yoktur. İndeks satır 3381 yalnız `created_at` üzerindedir. Şema tahrifatı engellemez ve tespit etmez.

Teknik risk. Uygulama fonksiyonları olayı değiştirmez. Veritabanı dosyasına yazabilen bir yol satırı değiştirebilir veya silebilir. Dosya günlükleri de son kayıtları yeniden yazar. Değişiklik, sonraki okumada eski içerikle karşılaştırılamaz. Onay izi bu haliyle sessiz değişikliğe kapalı değildir.

En güvenli çözüm. İki parça birlikte durur. Birinci parça, `UPDATE` ve `DELETE` işlemlerini durduran bir veritabanı tetikleyicisidir. İkinci parça, her yeni olayın metadata’sında bir önceki olayın kimliğini ve içeriğinin özetini taşımasıdır. Özet zinciri koparsa tahrifat okunur. Tetikleyici olmadan özet zinciri yalnız tespittir. Özet zinciri olmadan tetikleyici, dosyanın dışarıdan değiştirilmesini göstermez. Yeni tablo bu çözüm için gerekmez. Tetikleyici bir şema değişikliğidir ve ayrı onay ister.

Uygulama. Koruma ve tespit için gerekir. Bu inceleme tetikleyiciyi ve özet zincirini yazmaz.

## 4. `WITHDRAWN` ve önceki karar

Mevcut kod. `decideApproval` satır 429 kararı iki değere indirir. `approve` ise `APPROVED`, değilse `REJECTED`. `WITHDRAWN` yoktur. HTTP satır 194 gövdeyi aynı iki değere indirir. `UPDATE` satır 430–432 `status`, `decided_by` ve `decided_at` yazar. Önceki durumu, önceki onaylayanı ve önceki kararı bir yere kopyalamaz. `reason`, `resource_type` ve `resource_id` bu `UPDATE` listesinde değildir. Aynı satıra ikinci karar, ilk kararın durumunu ve karar kimliğini değiştirir.

Şema. Ayrı karar geçmişi tablosu yoktur. Önceki karar, ancak daha önce yazılmış bir `core_system_events` satırında kalabilir. Bugünkü karar olayı önceki durumu ve kapsamı metadata’ya koymaz. Şema, geri çekmeyi önceki kararı koruyarak taşıyamaz.

Teknik risk. İleride aynı `UPDATE` ile `WITHDRAWN` yazılırsa satırdaki `APPROVED` veya `REJECTED` kaybolur. `decided_by` ve `decided_at` geri çeken kişiyle değişir. Olay satırı da 3. konudaki boşluk nedeniyle tek başına kalıcı kanıt değildir. Geri çekme, ilk kararı hiç verilmemiş gibi gösterebilir.

En güvenli çözüm. Geri çekme ayrı bir geçiştir ve yalnız `APPROVED` veya `REJECTED` satırda çalışır. Geçişten önce yeni bir `approval.withdrawn` olayı yazılır. Olay, önceki durumu, önceki `decided_by`, önceki `decided_at`, `reason`, `resource_type` ve `resource_id` değerlerini taşır. Satırda `status` bundan sonra `WITHDRAWN` olur. İlk `decided_by`, ilk `decided_at` ve `reason` aynı kalır. Geri çeken kimlik ve geri çekme zamanı olayda ve metadata’nın ayrı bir alanında durur. `PENDING` satır bu geçişe girmez. Bu geçiş `resumeAfterApproval` çağırmaz.

Uygulama. Güvenli kullanım için gerekir. Bu inceleme geçişi yazmaz. Geçiş, 3. konudaki olay koruması olmadan tek başına yeterli değildir.

## 5. `resource_type` ve `resource_id` kapsamı

Mevcut kod. `createApproval` satır 370 `resourceType || null` ve `resourceId || null` yazar. İzinli değer listesi yoktur. Boş değer, virgül, birden çok kimlik ve katalog geneli bir değer reddedilmez. HTTP satır 182 gövdeyi olduğu gibi verir. Karar yolu kapsamı yeniden okuyup doğrulamaz. Tek dolu üretim kullanımı `server/lib/aiOrchestrator.js` içindeki `ai_task` ve görev kimliğidir. Bu kullanım İsviçre kapsam denetimi değildir.

Şema. İki sütun `TEXT`tir. `NOT NULL`, `CHECK` ve yabancı anahtar yoktur. Şema değeri tek SKU veya tek hukuk konusu ile sınırlamaz.

Teknik risk. Bir satır boş kapsam, birden çok SKU, bir kategori veya 31 sorunun tamamı ile açılabilir. Aynı metin başka satırlara da yazılabilir. 1. konudaki tekil bekleyen kilit, geçersiz kapsamı doğru kapsam yapmaz. Tasarım adları `switzerland_product` ve `switzerland_legal_topic` kodda yoktur.

En güvenli çözüm. Sunucu, `resource_type` için yalnız bu iki değeri kabul eder. `resource_id` tek bir belirteçtir. Boş değer, boşluk, virgül ve dizi reddedilir. Ürün türünde belirteç, katalog sorumlusunun mevcut kayıtlarda gördüğü tek SKU olur. Kayıtta yoksa satır açılmaz. Hukuk türünde belirteç, açık sorulardan tek bir konu kimliği olur. Kategori, ülke ve katalog geneli kimlikler reddedilir. Karar yolu aynı kuralı yeniden uygular. `ai_task` bu kapının dışında kalır. Şema `CHECK` kuralı aynı listeyi veritabanında da tutabilir. Bu kural ayrı onay ister. Soru 3 ve 4 açıkken ürün satırı için gerekli SKU kaydı yoktur. Kural, eksik kaydı doldurmaz.

Uygulama. Güvenli kullanım için gerekir. Bu inceleme izin listesini yazmaz.

## Sonuç

Beş konunun beşi de bugünkü kod ve şemada güvende değildir.

| Konu | Şema yeterli mi | Uygulama gerekir mi |
| --- | --- | --- |
| 1. Tek bekleyen kapsam | Hayır | Evet. Ayrı şema onayı da ister |
| 2. Aktör ayrımı | Hayır | Evet |
| 3. Olay koruması ve tahrifat tespiti | Hayır | Evet. Tetikleyici ayrı şema onayı ister |
| 4. Geri çekmede önceki karar | Hayır | Evet. 3. konu ile birlikte |
| 5. Tekil geçerli kapsam | Hayır | Evet |

En güvenli kullanım, beş çözümün birlikte uygulanmasıdır. Biri eksikken İsviçre onay satırı açılmaz. Bu dosya uygulamayı başlatmaz. Yeni tablo ön yöne aykırı olduğu için önerilmez. Kısmi tekil indeks ve olay tetikleyicisi yeni tablo değildir. İkisi de şema değişikliğidir ve bu turda yazılmaz.

## Doğrulama

- Test çalıştırılmadı. Veri tabanına yazılmadı. Migration yazılmadı.
- Üretim kodu, Faz 1, Faz 2 ve Phase 3 karar dosyası değişmedi.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Commit, push, merge ve deploy yapılmadı.
- T4 tamamlanmadı. Adım 4 açık. Adım 5 başlamadı.
