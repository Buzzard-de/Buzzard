# T4 teknik çözüm tasarımı

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu belge bir tasarım metnidir. T4 tamamlanmaz. Ön yön durur: ayrı onay türü mevcut `core_approvals` içinde kalır. Yeni tablo ve yeni kuyruk bu tasarımda yoktur. Mevcut satırlar değişmez. Kod, şema, migration ve test bu turda yoktur. Adım 4 açık kalır. Adım 5 açılmaz.

Dayanak, `PHASE3_T4_FIVE_TECHNICAL_VALIDATIONS.md` okumasıdır. O okuma T4-1 ve T4-5 için PASS, T4-2, T4-3 ve T4-4 için PARTIAL demiştir. Bu tasarım o üç kısmi sonucu kapatmaz. Kapatma, ileride ayrı onaylanmış bir uygulama ve yeniden okuma ister.

T1-b, T2-a, T3 ve T5-a durur. 31 hukuk sorusu açık kalır. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## Önerilen mimari

İsviçre ürün onayı ve İsviçre hukuk konusu onayı, aynı `core_approvals` tablosunda iki ayrı `resource_type` değeriyle durur. Tasarım adları şunlardır:

- `switzerland_product`. `resource_id` tek bir SKU kimliğidir.
- `switzerland_legal_topic`. `resource_id` tek bir hukuk konusu kimliğidir. Konu kimliği, açık soru numarasını taşır. Örnek biçim `q3` veya `q4` olabilir. Bu belge o soruları cevaplamaz.

İki tür de `task_id` değerini boş tutar. `status` önce `PENDING` olur. İnsan kararı `APPROVED`, `REJECTED` veya `WITHDRAWN` olur. `WITHDRAWN` bugünkü `decideApproval` içinde yoktur. Bu, ileride eklenecek bir geçiştir.

`reason` onay isteğinin konusu olur. Karar gerekçesi `metadata_json` içinde `decisionReason` olarak durur. Kapsam aynı nesnede `scopeType` ve `scopeId` olarak bir kez yazılır ve karar sırasında değiştirilmez. Onaylayan `decided_by`, karar anı `decided_at` olur.

`commerce_go_live` bu türe bağlanmaz. Vergi, kargo, ödeme ve satış kodu bu satırı okumaz.

Yeni tablo gerekmez. Mevcut sütunlar bu kaydı taşıyabilir. Şema bu kuralları kendisi zorlamaz. Zorlama, ileride onaylanacak uygulama kodunun reddi olur. Bu belge o kodu yazmaz.

## Onay kapsamı

Her satırın tek kapsamı vardır. Kapsam ya bir SKU ya da bir hukuk konusudur. İkisi aynı satırda birleşmez. Kategori, katalog, ülke veya “tüm İsviçre ürünleri” bir `resource_id` olmaz.

`resource_type` yalnız iki tasarım değerinden biridir. Başka bir değer İsviçre onay kapısına girmez. `ai_task` bugünkü yapay görev satırı olarak kalır ve bu kapının dışında durur.

`resource_id` boş olamaz. Virgül, dizi veya birden çok kimlik içeremez. Ürün satırında değer, ürün sahibinin verdiği ve katalog sorumlusunun mevcut kayıtta gördüğü tek SKU olur. Kayıtta SKU yoksa satır açılmaz. Soru 3 ve 4 bu yüzden açık kalır. Bu tasarım eksik SKU’yu tamamlamaz.

Hukuk konusu satırında değer tek soru kimliğidir. Bir satır 31 sorunun tamamını taşıyamaz. Bir sorunun onayı diğer soruyu kapatmaz.

Aynı kapsam için aynı anda tek `PENDING` satır durur. İkinci bekleyen satır reddedilir. `APPROVED` bir satır, başka bir SKU’nun veya başka bir sorunun satırını güncellemez. Yayılma, satır kopyalama fonksiyonunun bulunmaması ve kapsam denetiminin tek kimlik istemesiyle kesilir.

## Onay akışının adım adım işleyişi

1. Ürün sahibi tek SKU’yu veya insan kayıt sorumlusu tek hukuk konusunu adlandırır. Yapay aktör bu adı üretmez.
2. Katalog ve veri sorumlusu, ürün satırında SKU’nun mevcut kayıtlarda durduğunu kontrol eder. Hukuk konusu satırında konu kimliğinin açık sorulardan biri olduğunu kontrol eder.
3. Oluşturma çağrısı `task_id` boş, `resource_type` iki değerden biri, `resource_id` tek kimlik, `reason` dolu ve `status` `PENDING` olacak biçimde kurulur. `task_id` doluysa çağrı reddedilir. Bu ret bugünkü `createApproval` içinde yoktur.
4. Oluşturma, `core_system_events` içine `approval.created` yazar. Olay kapsamı, gerekçeyi ve boş `task_id` durumunu taşır.
5. İnsan onay sorumlusu oturum açar. Karar çağrısı e-postayı oturumdan alır. Gövdeden gelen onaylayan adı kullanılmaz.
6. Karar `approve`, `reject` veya `withdraw` olur. Üçünde de `task_id` boşluğu yeniden okunur. `resource_type` iki İsviçre değerinden biridir. Bu koşullarda görev durumu değişmez. `resumeAfterApproval` çağrılmaz.
7. `APPROVED` veya `REJECTED` ilk kararda `decided_by`, `decided_at` ve `decisionReason` yazılır. `resource_type` ve `resource_id` aynı kalır.
8. `WITHDRAWN` yalnız daha önce karar verilmiş bir satırda, yeni bir insan işlemi olarak durur. Eski olay satırı yerinde kalır. Yeni olay `approval.withdrawn` olur.
9. Vergi, kargo, ödeme ve satış bu adımdan sonra çağrılmaz. `BUZZARD_SALES_ENABLED` bu akışta okunup değiştirilmez.

## AI görev akışından izolasyon

Bugünkü kod boş `task_id` için `ASSIGNED` yazmaz ve `resumeAfterApproval` çağırmaz. `server/lib/controlCenter.js` `decideApproval` satır 435–439 ve `server/plugins/controlCenterPlugin.js` satır 212–214 bu koşulu `taskId` varlığına bağlar. `resource_type` o koşulda okunmaz. Dolu `task_id` yapay görevi `ASSIGNED` yapar ve `server/lib/aiOrchestrator.js` `resumeAfterApproval` satır 162–164 üzerinden `processTask` çağırır.

Tasarım iki kilidi birlikte ister. Birinci kilit, İsviçre türünde oluşturmanın `task_id` dolu isteği reddetmesidir. İkinci kilit, karar yolunun İsviçre türünde `updateTaskStatus` ve `resumeAfterApproval` çağrısını hiç kurmamasıdır. İkinci kilit, birinci kilidi aşan bir yazıcı kalırsa da görevi başlatmaz.

`taskRequiresApproval` ve `executeWithProvider` bu türün kararında çalışmaz. Yapay görev satırları `resource_type` `ai_task` ve dolu `task_id` ile kendi yolunda kalır. İki yol aynı fonksiyonda tür ile ayrılır. Ayrım bu belgede tasarımdır. Kodda henüz yoktur.

## İnsan onayı

Karar veren kişi oturumdaki insan e-postasıdır. E-posta boşsa karar yazılmaz. Bugünkü kod bu boşluğu `HUMAN_APPROVER_REQUIRED` ile keser.

Aktör tipi `ai`, `ai_` ile başlayan veya `ai-` ile başlayan bir değerse karar yazılmaz. Bugünkü kod bu tipi `AI_SELF_APPROVAL_DENIED` ile keser. Tasarım buna bir kimlik kontrolü ekler. `decided_by`, satırı isteyen yapay çalışan kimliği, `ai_recommendation` içindeki aktör veya oturum rolünün yapay aktör karşılığı ile aynıysa karar reddedilir. Rolü insan görünen bir oturum, isteği açan yapay kimliği taşıyorsa da reddedilir.

Onaylayan kimliği `decided_by` olur. Karar tarihi `decided_at` olur. Kapsam `resource_type` ve `resource_id` olur. İstek gerekçesi `reason` olur. Karar gerekçesi `metadata_json.decisionReason` olur. Dördü de karar olayına kopyalanır. Karar gerekçesi boşsa `APPROVED` yazılmaz.

Yapay aktör kendi kararını onaylayamaz. Aynı aktör ret veya geri çekme de yazamaz.

## Denetim kaydı

Her oluşturma, onay, ret ve geri çekme ayrı bir `core_system_events` satırı olur. Olay alanları şunlardır: olay tipi, aktör tipi `human`, aktör kimliği, `resource_type` `approval`, `resource_id` onay satırının kimliği, özet, metadata. Metadata içinde kapsam türü, kapsam kimliği, karar, gerekçe ve `task_id` boşluğu durur.

Olay satırı güncellenmez ve silinmez. Düzeltme yeni bir olaydır. `core_approvals` satırında `resource_type`, `resource_id`, `reason`, `decided_by` ve ilk `decided_at` karar verildikten sonra değiştirilmez. Geri çekme yalnız `status` değerini `WITHDRAWN` yapar ve yeni olay yazar. Eski `APPROVED` veya `REJECTED` olayı dosyada ve olay tablosunda durur.

`server/data/audit-log.json` ve `server/data/security-log.json` dosyaları son kayıtları yeniden yazar. Bu iki dosya sessiz değişmezlik kaydı değildir. Tasarımın değişmez kaydı `core_system_events` eklemesidir. Şemada bu tabloyu güncellemeyi yasaklayan bir tetikleyici yoktur. Bu boşluk açık risk olarak durur.

HTTP denetim çağrısı, bugün kapsam ve gerekçeyi taşımaz. Tasarım, ilerideki çağrının eylemi, onay kimliğini, kapsamı ve karar gerekçesini aynı olayla birlikte yazmasını ister. Güvenlik günlüğü de `approval_decided` tipi bir olay alır. Bu olay satış veya canlıya geçiş olayı değildir.

## Sistemler arası izolasyon

İsviçre onay satırının okuyucusu vergi, kargo, ödeme ve satış modülü olmaz. `server/lib/commerce/goLiveApproval.js` kendi tablosunu kullanır ve bu satırı okumaz. Tasarım bu ayrımı korur.

Bir SKU’nun `APPROVED` olması başka SKU’nun onaylandığı anlamına gelmez. Bir hukuk sorusunun `APPROVED` olması ürün satırını, vergi oranını, kargo yolunu, ödeme kabulünü veya satış kilidini değiştirmez. Satış kilidi bu akışın dışında, `BUZZARD_SALES_ENABLED` `"0"` olarak kalır.

Onay satırı fiyat, vergi oranı, kargo ücreti veya sipariş durumu üretmez. T1-b, T2-a, T3 ve T5-a bu satırdan yeniden karar almaz.

## Mevcut mimariyle uyumluluk

Yeni tablo gerekmez. `core_approvals` sütunları `task_id`, `resource_type`, `resource_id`, `reason`, `status`, `decided_by`, `decided_at` ve `metadata_json` bu tasarımı taşır. `server/lib/db.js` satır 3290–3303. Yeni kuyruk gerekmez. Mevcut yapay görev satırları yerinde kalır.

Sınırlar şunlardır:

- `task_id` boş olabilir. Kod, İsviçre türünde dolu `task_id` değerini henüz reddetmez.
- `resource_type` ve `resource_id` serbest metindir. Tek SKU veya tek konu zorunluluğu şemada yoktur.
- `decideApproval` yalnız `APPROVED` ve `REJECTED` yazar. `WITHDRAWN` yoktur.
- Karar yolu dolu `task_id` için görevi `ASSIGNED` yapar ve HTTP katmanı `resumeAfterApproval` çağırır.
- `metadata_json` bugünkü oluşturma ve kararda doldurulmaz.
- Karar satırı `UPDATE` ile değişir. Olay tablosunda değiştirilemezlik tetikleyicisi yoktur.
- Dosya denetim günlükleri yeniden yazılır.
- Vergi, kargo, ödeme ve satış kodunda bu tabloyu okuyan bir bağ bulunmamıştır. Bu yokluk, ileride bir bağ yazılamayacağı anlamına gelmez. Tasarım o bağın yazılmamasını ister.

Gerekli teknik değişiklikler, onay verilmeden uygulanmaz. Değişiklikler şunlardır: İsviçre türü için boş `task_id` reddi, tek kapsam reddi, karar yolunda görev ve `resumeAfterApproval` yasağı, insan kimliği ile yapay istek kimliğinin ayrılması, karar gerekçesinin metadata ve olay satırına yazılması, geri çekmenin yeni olay olarak eklenmesi, onay satırının kapsam alanlarının karar sonrası kilitlenmesi. Bunların hiçbiri bu turda yazılmaz. Migration yazılmaz.

## Güvenlik ve izolasyon kontrolleri

| Kontrol | Tasarım kuralı | Bugünkü kod |
| --- | --- | --- |
| Tek kapsam | Bir satır, bir SKU veya bir hukuk konusu | Serbest metin |
| Yayılma | Başka satırın kapsamı güncellenmez | Kopyalayan fonksiyon yok |
| `task_id` | İsviçre türünde boş ve dolu istek reddedilir | Boş değer görevi başlatmaz. Dolu değer başlatır |
| Görev devamı | İsviçre kararında `ASSIGNED` ve `resumeAfterApproval` yoktur | Dolu `task_id` ikisini de çağırır |
| İnsan | Oturum e-postası zorunlu | `HUMAN_APPROVER_REQUIRED` |
| Yapay aktör | Tip ve istek kimliği reddedilir | Tip reddi var. Kimlik karşılaştırması yok |
| İz | Olay satırı eklenir, eski olay durur | Olay eklenir. Kapsam metadata’sı karar olayında yoktur |
| Satış | Satış, vergi, kargo ve ödeme çağrılmaz | Bu modüllerde okuma bulunmadı |

## Açık teknik riskler

Şema kuralları uygulama koduna bağlıdır. Başka bir yazıcı `core_approvals` içine dolu `task_id` veya geniş bir `resource_id` koyarsa bugünkü karar yolu görevi sürdürebilir. İkinci kilit kodda yoktur.

Onay satırı `UPDATE` kabul eder. Olay tablosunda silme veya değiştirme yasağı veritabanı nesnesi olarak yoktur. Dosya günlükleri son 5000 kayıtta yeniden yazılır.

İnsan rolü, bugünkü `requireAuth` yolunda `admin` veya `administrator` oturumundan gelir. Bu oturum, isteği hazırlayan kişi ile karar veren kişiyi kendiliğinden ayırmaz. Ayrım tasarımda durur ve kodda yoktur.

SKU kapsamı, soru 3 ve 4 için bekleyen ürün verisine bağlıdır. Veri yokken ürün onay satırı açılmaz. Bu risk Adım 4 toplama planında durur.

Hukuk konusu onayı, hukukçunun değerlendirmesinin ve insan onay sorumlusunun kararının yerine geçmez. Satır, değerlendirmenin kaydıdır.

## Henüz uygulanmamış kararlar

T4 kesinleşmemiştir. Ön yön durur. Beş teknik doğrulama açıktır. Bu tasarım o doğrulamaların yerine geçmez.

Yeni tablo açmama kararı ön yöndedir ve bu belge onu değiştirmez. Şema kısıtı veya tetikleyici açma kararı verilmemiştir. Bu tasarım migration istemez.

`switzerland_product` ve `switzerland_legal_topic` değerleri kodda yoktur. `WITHDRAWN` durumu kodda yoktur. Karar gerekçesinin metadata alanı kodda yazılmaz.

Soru 1–31 açıktır. Soru 3 ve 4 için SKU eşlemesi ve ürün niteliği bu tasarımla kapanmaz. Adım 4 açık kalır. Adım 5 için onay yoktur.

Satış kilidini açma, vergi oranı yazma, kargo yolu seçme ve ödeme kabulü bu belgenin kararı değildir.

## Uygulama öncesi gerekli doğrulamalar

Uygulama ayrı bir kullanıcı onayı ister. Onaydan önce şunlar yeniden okunur:

- `createApproval` İsviçre türünde dolu `task_id`, boş kapsam ve çoklu kimliği reddeder mi?
- `decideApproval` ve HTTP karar yolu İsviçre türünde `ASSIGNED` ve `resumeAfterApproval` kullanır mı?
- Onaylayan e-posta oturumdan mı gelir ve yapay istek kimliği ile çakışınca durur mu?
- Onay, ret ve geri çekme ayrı olay satırı bırakır mı? Eski olay aynı kapsam ve gerekçe ile durur mu?
- Bir SKU kararı başka SKU satırını değiştirir mi?
- Vergi, kargo, ödeme ve satış dosyaları `core_approvals` okur mu?
- `render.yaml` içinde `BUZZARD_SALES_ENABLED` `"0"` kalır mı?
- Mevcut `ai_task` satırlarının yolu aynı mı kalır?

Bu doğrulamalar bu turda çalıştırılmadı. Test dosyası değiştirilmedi.

## Doğrulama

- Yalnızca bu tasarım dosyası yazıldı.
- Üretim kodu, veri tabanı, migration, test, Faz 1 ve Faz 2 değişmedi.
- Phase 3 karar dosyası değişmedi.
- Commit, push, merge ve deploy yapılmadı.
- Adım 4 açık. Adım 5 kapalı.
