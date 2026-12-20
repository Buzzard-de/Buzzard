# T4 nihai güvenlik mimarisi tasarımı

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu belge üç okumayı birleştirir: `PHASE3_T4_TECHNICAL_SOLUTION_DESIGN.md`, `PHASE3_T4_ADDITIONAL_SECURITY_REVIEW.md` ve `PHASE3_T4_FIVE_TECHNICAL_VALIDATIONS.md`. Beş güvenlik konusu için uygulanabilir mimariyi seçer. Seçim, mevcut `core_approvals` tablosunu zorla yeterli saymaz.

Bu belge tasarımdır. Kod, şema, migration ve test yoktur. T4 tamamlanmaz. Adım 4 açık kalır. Adım 5 başlamaz.

T1-b, T2-a, T3 ve T5-a durur. 31 hukuk sorusu açık kalır. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## Kullanıcı kararları

Tarih: 18 Aralık 2026, Europe/Berlin. Kullanıcı iki mimari kararı kabul etti. Kabul uygulama değildir. Tablo, dosya, anahtar ve onay satırı bu kararla oluşmaz.

Onay tabloları: seçenek A kabul edildi. `switzerland_approvals` ve `switzerland_approval_events` mevcut SQLite veritabanı dosyasında durur. `core_approvals` yalnız yapay görev onay kuyruğu olarak kalır. İsviçre onay kaydında `task_id` yoktur. Seçenek B ve seçenek C bu kararın dışında kalır.

Denetim arşivi: hibrit seçenek kabul edildi. Ücretli hizmet yoktur. Canlı veritabanının yanında salt okunur yerel kopya durur. Sürümlü dışa aktarma, imza anahtarı uygulama sunucusunun dışında olacak biçimde korunur. Ayrı sunucu, sağlayıcı ve depolama satıcısı seçilmez.

SKU kanıtı gelmeden ve dört rol oturum düzeyinde ayrılmadan onay satırı açılmaz.

## Nihai önerilen mimari

İsviçre onayları `core_approvals` satırı olarak yazılmaz. İki yeni tablo, mevcut SQLite dosyası için kabul edildi. Birinci tablo onayın güncel halini tutar. İkinci tablo yalnız eklenen olayları tutar. `task_id` sütunu bu tablolarda yoktur. Bu yokluk, `decideApproval` ve `resumeAfterApproval` zincirinin İsviçre satırına bağlanamamasıdır.

Kabul edilen adlar, mevcut SQLite dosyasının içinde:

- `switzerland_approvals`
- `switzerland_approval_events`

`core_approvals` yalnız yapay görev onay kuyruğudur. `core_system_events` ve `commerce_go_live` kendi işlerinde kalır. Yapay görev onayı `ai_task` olarak bugünkü yolda kalır. Vergi, kargo, ödeme ve satış bu iki tabloyu okumaz.

Yeni tablonun gerekçesi şemadadır. `core_approvals.resource_type` bugün `ai_task` değerini de taşır. `server/lib/aiOrchestrator.js` satır 86–90 bu değeri yazar. Aynı sütuna `CHECK (resource_type IN ('switzerland_product', 'switzerland_legal_topic'))` konursa yapay görev eklemesi reddedilir. İzin listesini yalnız uygulama koduna bırakmak, şema zorlamasını düşürür. `core_system_events` bütün kontrol merkezinin olayıdır. O tabloya `UPDATE` ve `DELETE` yasağı koymak her olay yazıcısını bağlar. `core_approvals` içinde `task_id` durduğu sürece dolu bir değer, `server/plugins/controlCenterPlugin.js` satır 212–214 ile `resumeAfterApproval` çağırır. Güvenli sınır, İsviçre kaydını bu sütunun bulunmadığı tabloda tutmaktır.

Kullanıcı, İsviçre kaydının `core_approvals` içinde kalmasını kabul etmedi. O yol, kısmi indeks ve uygulama kuralı ile yarışı ve kapsamı kısmen keser. Karar alanlarının üzerine yazmayı, istek kimliğinin yokluğunu ve ortak olay tablosunun değiştirilebilirliğini şema olarak kapatmaz. Ayrı SQLite dosyası da kabul edilmedi. Kabul edilen yer, mevcut veritabanı dosyasındaki iki tablodur. Tablolar henüz oluşturulmamıştır.

## Beş güvenlik çözümü

### 1. Tek PENDING ve yarış

Mevcut durum. `createApproval` satır 365–370 her çağrıda yeni `PENDING` satır ekler. Aynı kapsam aranmaz. İşlem bloğu yoktur. İndeks yalnız `status` üzerindedir. `server/lib/db.js` satır 3382. Şema iki eşzamanlı bekleyen satırı kabul eder.

Önerilen çözüm. `switzerland_approvals` üzerinde kısmi tekil indeks durur. İndeks `(resource_type, resource_id)` çiftidir ve koşulu `status = 'PENDING'` olur. Yazma, `BEGIN IMMEDIATE` işleminin içindedir. İkinci ekleme veritabanı kısıtına çarpar ve reddedilir. Uygulama katmanındaki tek başına `SELECT` yarışı kapatmaz. İndeks bu yüzden zorunludur.

Kod. Ayrı oluşturma fonksiyonu işlemi açar, kısıt hatasını bekleyen kaydın varlığı olarak döner ve `createApproval` çağırmaz.

Şema. Yeni tablo ve kısmi tekil indeks gerekir. `core_approvals` indeksine dokunulmaz. Böylece `ai_task` satırlarının bugünkü çoklu bekleyen davranışı değişmez.

Risk. İndeks boş `resource_id` değerlerini SQLite kuralında birbirinden ayrı sayabilir. Boş kapsam 5. konuda reddedilir. İndeks tek başına boşluğu tekil yapmaz.

Etki. Yapay görev, vergi, kargo, ödeme ve satış kodu bu indeksi görmez.

Doğrulama. Aynı çift için iki eşzamanlı eklemeden biri kalır. Farklı SKU veya farklı soru için iki `PENDING` durabilir. `ai_task` eklemesi bu indeksten hata almaz.

### 2. İsteyen ile karar veren

Mevcut durum. `core_approvals` istek sahibini yazmaz. Oluşturma olayı `actor_id` vermez. `decideApproval` satır 417–428 yapay öneki ve boş olmayan `decidedBy` değerini keser. Karar, isteyen kimlik ile karşılaştırılmaz. `approvalActorType` önek dışındaki her rolü insan sayar. HTTP e-postayı oturumdan alır. Gövdeden gelen onaylayan adı karar fonksiyonuna gitmez. Bu son cümle bugünkü HTTP yolu içindir. Şemada istek sütunu yoktur.

Önerilen çözüm. `requested_by` oluşturma oturumundan yazılır ve gövdeden alınmaz. `decided_by` karar oturumundan yazılır ve gövdeden alınmaz. İkisi aynıysa karar yoktur. Biri boşsa karar yoktur. Rol veya kimlik `ai`, `ai_` veya `ai-` ile başlıyorsa hem istek hem karar reddedilir. `CHECK` kuralı `decided_by` doluysa `requested_by` değerinden farklı olmasını ister. İlk olay her iki kimliği de taşır. `ai_recommendation` kimlik kanıtı sayılmaz.

Kod. Ayrı karar fonksiyonu `decideApproval` çağırmaz. `updateTaskStatus` ve `resumeAfterApproval` çağırmaz. Karar yalnız `PENDING` satırda `APPROVED` veya `REJECTED` yazar.

Şema. `requested_by TEXT NOT NULL` yeni tablodadır. `core_approvals` sütununa ekleme gerekmez. Paylaşılan tabloya eklenecek bir sütun, eski `ai_task` satırlarını boş istek kimliğiyle bırakır ve izin listesiyle çelişen bir `CHECK` ister.

Risk. Oturum e-postası ile kişinin hukuki yetkisi aynı şey değildir. Şema iki kimliği ayırır. Hukukçu veya onay sorumlusu rolünü seçmez. O seçim insan sürecidir.

Etki. Mevcut `HUMAN_APPROVER_REQUIRED` ve `AI_SELF_APPROVAL_DENIED` yapay görev yolunda kalır. İsviçre yolu o fonksiyonun içine girmez.

Doğrulama. Aynı e-posta istek ve karar veremez. Yapay önekli oturum satır açamaz ve karar yazamaz. Gövdeye konan başka bir e-posta `decided_by` olmaz. Karardan sonra yapay görev durumu değişmez.

### 3. Olayların korunması

Mevcut durum. `recordSystemEvent` satır 34–40 yalnız `INSERT` yapar. `core_system_events` için `UPDATE`, `DELETE` ve tetikleyici bulunmadı. Oluşturma metadata’sı `riskLevel` taşır. Karar metadata’sı boştur. Özet zinciri yoktur. Şema satırı değiştirmeyi yasaklamaz.

Önerilen çözüm. Yetkili iz `switzerland_approval_events` tablosudur. Her oluşturma, onay, ret ve geri çekme yeni satırdır. Satır, onay kimliğini, olay tipini, aktörü, önceki durumu, yeni durumu, kapsamı, gerekçeyi, önceki olay kimliğini ve içerik özetini taşır. Özet, önceki olayın özeti ile bu satırın sabit alanlarından hesaplanır. İlk olayın önceki özeti, aşağıdaki yedekleme bölümünde yazılı genesis sabitidir. `BEFORE UPDATE` ve `BEFORE DELETE` tetikleyicisi işlemi durdurur. Düzeltme yeni satırdır.

`core_system_events` bu iz için yetkili kayıt değildir. İstenirse görünürlük için kopya yazılabilir. Kopya, tetikleyicisi olmayan ortak tabloda durur ve kanıt sayılmaz. Ortak tabloya genel bir yasak koymak her kontrol merkezi olayını bağlar. Bu mimari o genel yasağı İsviçre kanıtının şartı yapmaz.

Kod. Olay eklemesi onay değişikliği ile aynı işlemdedir. Olay yazılmadan durum değişmez. Uygulama, olay tablosuna `UPDATE` veya `DELETE` cümlesi kurmaz.

Şema. Yeni olay tablosu, özet sütunu ve iki tetikleyici gerekir. `core_system_events` şeması değişmez.

Risk. Veritabanı dosyasını tabloyla birlikte değiştiren bir yol, tetikleyiciyi de değiştirebilir. Özet zinciri bu değişikliği sonraki okumada gösterir. Tetikleyici olmadan zincir yalnız tespittir. Zincir olmadan tetikleyici, dosya değişimini göstermez. İkisi birlikte gerekir.

Etki. Mevcut olay okuyucuları `core_system_events` kullanmaya devam eder. Yeni tabloyu okuyan vergi, kargo, ödeme veya satış kodu yazılmaz.

Doğrulama. Olay satırına `UPDATE` ve `DELETE` veritabanı tarafından durdurulur. İkinci olayın özeti, birinci olayın özetine bağlıdır. Aradan bir satır değişirse zincir kopar. `core_system_events` satırının silinmesi İsviçre olayını silmez.

### 4. WITHDRAWN ve önceki karar

Mevcut durum. `decideApproval` satır 429–432 yalnız `APPROVED` ve `REJECTED` yazar. `WITHDRAWN` yoktur. `UPDATE` `status`, `decided_by` ve `decided_at` değerlerinin üzerine yazar. Önceki karar kopyalanmaz. HTTP satır 194 üçüncü kararı ret sayar.

Önerilen çözüm. `APPROVED` ve `REJECTED` ilk kararda `decided_by`, `decided_at` ve `decision_reason` yazılır. Bu üç alan bir daha değişmez. Bunu tetikleyici durdurur. `WITHDRAWN` yalnız bu iki durumdan birinden gelir. Geçişten önce `approval.withdrawn` olayı yazılır. Olay, önceki durumu, ilk karar veren kişiyi, ilk karar zamanını, ilk gerekçeyi ve kapsamı taşır. Bundan sonra satırda `status` `WITHDRAWN` olur. Geri çeken kişi ve zaman `withdrawn_by` ve `withdrawn_at` sütunlarındadır. `PENDING` satır geri çekilmez. Geri çekme için ayrı bir iptal yolu gerekirse o da olaydır ve `CANCELLED` adı bu tasarımda yoktur. Bekleyen satır karar bekler.

Kod. Geri çekme fonksiyonu `decideApproval` çağırmaz. Görev durumu ve `resumeAfterApproval` çağrılmaz. Satış kilidi okunmaz.

Şema. Yeni tabloda karar alanları, geri çekme alanları ve durum geçişini sınırlayan tetikleyici gerekir. `core_approvals` üzerine `WITHDRAWN` eklemek, bugünkü `UPDATE` cümlesinin ilk kararı silmesi sonucunu değiştirmez.

Risk. Olay tablosu 3. konudaki korumadan ayrı tutulursa geri çekme, ilk kararı satırda saklasa bile olay kopyasını kaybedebilir. İki konu birlikte uygulanır.

Etki. Yapay görev ret ve onayı bugünkü iki değerle kalır. `commerce_go_live` ayrı tabloda kalır ve satış açmaz.

Doğrulama. Geri çekmeden sonra `decided_by`, `decided_at` ve `decision_reason` ilk karardaki gibidir. `status` `WITHDRAWN` olur. Olay satırı önceki `APPROVED` veya `REJECTED` değerini taşır. İkinci bir geri çekme reddedilir. Yapay görev satırı `ASSIGNED` olmaz.

### 5. Kapsam doğrulaması

Mevcut durum. `createApproval` satır 370 boş değeri `null` yapar ve kabul eder. İzin listesi, tek belirteç kuralı ve karar anında yeniden okuma yoktur. Şema iki `TEXT` sütundur. `NOT NULL` ve `CHECK` yoktur.

Önerilen çözüm. `resource_type` yalnız `switzerland_product` veya `switzerland_legal_topic` olur. Bunu sütun `CHECK` kuralı tutar. `resource_id` boş olamaz, başında ve sonunda boşluk olamaz, virgül, boşluk ve dizi taşıyamaz. Bunu da `CHECK` tutar. Ürün türünde uygulama, belirtecin katalog sorumlusunun gördüğü tek SKU olduğunu ayrıca doğrular. Kayıtta SKU yoksa satır açılmaz. Hukuk türünde uygulama, belirtecin açık sorulardan tek biri olduğunu doğrular. Bir satır 31 soruyu, bir kategoriyi, bir ülkeyi veya bütün ürünleri taşıyamaz. Karar ve geri çekme aynı kuralı yeniden okur. `ai_task` bu tabloya yazılamaz.

Kod. Doğrulama paylaşılan `createApproval` içine eklenmez. Ayrı fonksiyondadır. Soru 3 ve 4 açıkken eksik SKU bu fonksiyonla doldurulmaz.

Şema. Yeni tablodaki `CHECK` kuralları gerekir. SKU’nun dosyada var olması veritabanı yabancı anahtarı olamaz. Ürün kimliği JSON dosyasında, sayısal `products` tablosunda ve `pim_core_products` içinde ayrı biçimlerde durur. Tek ürün anahtarı yoktur. Varlık kontrolü uygulama kodundadır. Bu, şema kuralının zayıf bırakıldığı anlamına gelmez. Şema biçimi keser. Uygulama, biçimi geçen değeri mevcut kayda bağlar.

Risk. Biçimi doğru olan uydurma bir SKU, kayıt kontrolü yazılmazsa satır açabilir. Kontrol, Adım 4 veri planındaki insan kaydına bağlıdır. Hukuk konusu kimliğinin yazımı, `q3` gibi tek belirteç olarak ayrıca seçilmelidir. Bu seçim henüz karar değildir.

Etki. Kategori ağacı, `cat-41` ve `commerce_go_live` bu doğrulamayla değişmez. Bir ürün onayı başka ürünün satırını güncellemez.

Doğrulama. İki tür dışında değer eklenemez. `cat-41`, boş metin, `q3,q4` ve iki SKU reddedilir. Kayıtta olmayan SKU reddedilir. Bir SKU’nun `APPROVED` olması ikinci SKU’yu `APPROVED` yapmaz.

## Şema değişikliği gereksinimleri

Aşağıdaki nesneler bu mimarinin şartıdır. Bu turda oluşturulmaz. Ayrı kullanıcı onayı olmadan migration yazılmaz.

| Nesne | Gereksinim |
| --- | --- |
| `switzerland_approvals` | Yeni tablo. `task_id` yok |
| Kapsam `CHECK` | İki tür. Tek belirteç. Boş değer yok |
| Karar `CHECK` | `decided_by` doluysa `requested_by` değerinden farklı |
| Kısmi tekil indeks | `(resource_type, resource_id)` ve `status = 'PENDING'` |
| Karar alanı tetikleyicisi | `requested_by`, kapsam, ilk karar alanları değişemez |
| Durum tetikleyicisi | `PENDING` yalnız `APPROVED` veya `REJECTED` olur. Bu ikisi yalnız `WITHDRAWN` olur |
| `switzerland_approval_events` | Yeni tablo. Özet zinciri |
| Olay tetikleyicisi | `UPDATE` ve `DELETE` durur |
| `core_approvals` | Değişmez |
| `core_system_events` | Değişmez |
| `commerce_go_live` | Değişmez |

Silme yasağı onay tablosu için de gerekir. Onay satırı silinmez. Geri çekme durum değiştirir.

## Kod değişikliği gereksinimleri

Aşağıdaki kod bu mimarinin şartıdır. Bu turda yazılmaz.

- İsviçre oluşturma, karar ve geri çekme fonksiyonları `controlCenter.createApproval` ve `decideApproval` dışında durur.
- Bu fonksiyonlar `updateTaskStatus`, `enqueueTaskProcessing` ve `resumeAfterApproval` çağırmaz.
- Kimlikler oturumdan gelir.
- Kapsam, eklemede ve her geçişte yeniden doğrulanır.
- Olay ile durum aynı veritabanı işleminde yazılır.
- Vergi, kargo, ödeme, satış ve `goLiveApproval` bu tabloları okumaz.
- `render.yaml` içindeki satış kilidi bu kodun konusu değildir.
- Mevcut yapay görev testi ve onay testi bu yola bağlanmadan aynı sonucu vermeye devam etmelidir. Bu cümle ilerideki doğrulama içindir. Bu turda test çalıştırılmadı.

## Riskler ve bağımlılıklar

Kullanıcı iki tabloyu mevcut SQLite dosyası için kabul etti. Kabul, tabloyu oluşturmaz ve T4’ü tamamlamaz. Tamamlama, uygulama ve beş kontrolün yeniden okunmasıyla ayrıca istenir. Diğer karar dosyalarındaki ön yön metni bu dosyada değiştirilmez.

Kısmi indeks ve tetikleyici olmadan uygulama kuralı yarışı, üzerine yazmayı ve olay silmeyi kapatmaz. Bu mimari o eksik kurulumu kabul etmez.

SKU varlığı Adım 4 veri toplama planına bağlıdır. Soru 3 ve 4 açıktır. Ürün onay satırı, insan kaydı ve katalog kontrolü durmadan açılmaz. Hukuk konusu satırı, hukukçunun değerlendirmesinin yerine geçmez.

T1-b dört kargo yolunu, T2-a kur fonksiyonunu, T3 ayrı vergi kaynağını ve T5-a sunucu `tax_rate_unknown` ile vitrin tahmininin ayrılığını tutar. Onay satırı bu dört kararı üretmez.

Satış kilidi `render.yaml` satır 118 ve 233’te `"0"`dır. Onay durumu bu değeri değiştirmez.

Veritabanı dosyasının tamamının değiştirilmesi, tetikleyici dahil her şemayı değiştirebilir. Dosyanın içindeki tutarlı bir zincir, dosyanın baştan yazıldığını göstermez. Bunu ancak canlı dosyanın dışında duran bir kayıt gösterebilir. O kayıt aşağıdaki bölümde tanımlanır ve ayrı karara bağlıdır.

## Yedekleme ve denetim bütünlüğü

`switzerland_approval_events` bütünlüğü üç okumayla doğrulanır. Birincisi, her satırın kayıtlı özeti, aynı sabit alanlardan yeniden hesaplanan özete eşittir. İkincisi, her satırın önceki olay kimliği ve önceki özeti bir önceki satırla birleşir. Üçüncüsü, `switzerland_approvals` satırının güncel durumu, o onayın son olayının yeni durumu ile aynıdır. Üçünden biri koparsa doğrulama başarısızdır. Doğrulama veritabanını değiştirmez.

Zincirin başlangıcı genesis sabitidir. Genesis, UTF-8 metin `buzzard-switzerland-approval-genesis-v1` değerinin SHA-256 özetidir:

`e0cc96d768b432d6a90cb8cc36a10e6e7ce28157dff2ec353fb75e8b2a9d7764`

Her onayın ilk olayı bu özete bağlanır. İkinci olay birincinin özetine bağlanır. Doğrulama her onay için bu sabitten başlar. Satırın kendi içine yazılmış bir başlangıç, genesis yerine geçmez.

Güvenilir yedek, olay satırlarının sıra, kimlik, önceki özet ve içerik özeti ile birlikte canlı SQLite dosyasının dışında bir kopyasıdır. Kopya, onay satırının güncel durumunu da taşır. Bağımsız doğrulama, bu kopyayı ve yukarıdaki genesis sabitini kullanır. Doğrulamayı çalıştıran taraf, canlı veritabanı sürecine güvenmek zorunda kalmaz. Yedek alma ve doğrulama bu belgede tanımlıdır. Bu turda yedek alınmaz ve araç yazılmaz.

Canlı dosyanın değiştirilmesi veya dosyanın tamamının başka bir dosyayla değiştirilmesi şu riskleri bırakır. İçeride tutarlı görünen yeni bir zincir kurulabilir. Tetikleyici de yeni dosyanın içindedir. İç doğrulama bu yeni dosyayı kendi genesisine bağlı olduğu sürece kabul eder. Yedek de aynı anda değiştirilirse dış kopya da aynı sahte zinciri taşır. Saat, satır sayısı ve son özet, değiştirilmeden önceki kopyayla karşılaştırılmazsa kayıp görünmez. `core_system_events` ve dosya günlükleri bu riski kapatmaz.

Kullanıcı hibrit arşivi kabul etti. Ücretli hizmet yoktur. Canlı dosyanın yanında salt okunur yerel kopya durur. Sürümlü dışa aktarma, imza anahtarı uygulama sunucusunun dışında tutulacak biçimde korunur. Ayrı sunucu, sağlayıcı ve depolama satıcısı seçilmez. Arşiv bu kararla kurulmaz. Anahtarın somut yeri ve aracı ayrıca seçilmeden dışa aktarma yazılmaz. Kurulu bir arşiv yoktur. Dosyanın yedekten önce değiştirilmediğini gösterecek kopya da henüz yoktur.

Yedekten geri yüklemeden sonra doğrulama yeniden genesis sabitinden başlar. Geri yüklenen her onay zinciri, yedeğin son olay özeti ve olay sayısı ile karşılaştırılır. Güncel onay durumu, son olayın yeni durumu ile karşılaştırılır. Harici arşiv kararı alındıktan sonra aynı son özet arşivdeki son kayıtla da karşılaştırılır. Üçü birleşirse geri yüklenen zincir doğrulanmış olur. Arşiv yokken yalnız yedeğin iç tutarlılığı doğrulanır.

## Görev ve yetki ayrımı

Dört insan rolü bir onay kaydında birbirinden ayrıdır. Aynı kayıttaki dört kimlik dört farklı oturum kişisidir. Biri eksikse kayıt `BEKLEMEDE` kalır. Yapay aktör bu dört rolden biri olamaz. `ai`, `ai_` veya `ai-` ile başlayan kimlik veya rol istek açamaz, değerlendirme yazamaz, veri kontrolü yazamaz, onaylayamaz, reddedemez ve geri çekemez.

Rol, istem gövdesinden alınmaz. Sunucu, oturumdaki kimliği ve sunucunun bildiği rol bağını okur. Arayüzde düğmenin gizlenmesi yetki sayılmaz. Her yazma, sunucuda rol ve kimlik kontrolünden geçer. Olay satırı aktör kimliğini, rolü, işlemi, kapsamı ve gerekçeyi taşır.

| Rol | Girebilir | İnceleyebilir | Verebilir | Kesinlikle yapamaz | Kendi kaydını tek başına nihai onaylar mı |
| --- | --- | --- | --- | --- | --- |
| Product Owner | Kendi ürünü için SKU, ürün olgusu, belge ve istek gerekçesi | Kendi ürün kaydını ve o kaydın onay durumunu | İstek açma | Nihai onay, ret, geri çekme, hukuk değerlendirmesi, katalog kaydını yoktan yazma, vergi, kargo, ödeme ve satış | Hayır |
| Catalogue/Data Owner | Mevcut kaydın varlığı ve mevcut kategori bağının kontrol sonucu | Katalog kimliği, SKU bağlantısı ve kapsam biçimi | Verinin mevcut kayıtta durup durmadığı | Eksik SKU’yu doldurma, yeni eşleme yazma, hukuk değerlendirmesi, nihai onay, ret, geri çekme, satış kilidi | Hayır |
| Legal Expert | Hukuk değerlendirme metni ve dayanak | Ürün olgusu, katalog kontrolü ve açık soru | Değerlendirme görüşü | Soruyu kapatma, nihai onay, ret, geri çekme, SKU eşlemesini hüküm sayma, satış kilidi | Hayır |
| Final Human Approver | Karar gerekçesi | Dört rolün kaydı ve denetim zinciri | `APPROVED`, `REJECTED`, `WITHDRAWN` | İstek olgusunu kendisi yazıp aynı kayıtta karar vermek, kendi değerlendirdiği kaydı onaylamak, yapay aktör adına karar yazmak, vergi, kargo, ödeme ve satış | Hayır |

Talep sahibi ile nihai onay veren aynı kişi olamaz. Product Owner istek sahibidir. Final Human Approver, aynı kayıttaki Product Owner, Catalogue/Data Owner ve Legal Expert kimliklerinden biri olamaz. Karar fonksiyonu bu kimlikleri olaylardan okur ve çakışmada kararı yazmaz.

Hukuk konusu kaydında da aynı dört ayrım durur. Legal Expert değerlendirmeyi yazar ve o kaydın nihai onayını vermez. 31 soru bu kararla kapanmaz.

## Uygulama öncesi kontrol listesi

Uygulama ayrı onay ister. Onaydan önce şunlar tanımlı olmalıdır:

- İki tablo, `CHECK` kuralları, kısmi tekil indeks ve tetikleyiciler migration metninde durur. Metin, onaydan önce çalıştırılmaz.
- İsviçre fonksiyonları `createApproval`, `decideApproval` ve `resumeAfterApproval` çağırmaz.
- Eşzamanlı iki `PENDING` eklemeden biri kısıt hatası alır.
- İsteyen ile karar veren aynı kimlik olamaz. Aynı kayıttaki Product Owner, Catalogue/Data Owner ve Legal Expert, Final Human Approver olamaz. Yapay önek dört rolde de reddedilir. Rol sunucuda, oturumdan doğrulanır.
- Olay `UPDATE` ve `DELETE` durur. Özet zinciri genesis `e0cc96d768b432d6a90cb8cc36a10e6e7ce28157dff2ec353fb75e8b2a9d7764` değerinden başlar. Kopuk satır görünür. Geri yüklemeden sonra aynı doğrulama yeniden çalışır.
- `WITHDRAWN` ilk `decided_by`, `decided_at` ve `decision_reason` değerlerini bırakır ve önceki durumu olayda taşır.
- `switzerland_product` ve `switzerland_legal_topic` dışında değer yazılmaz. Çoklu kimlik yazılmaz.
- Kayıtta olmayan SKU yazılmaz.
- Bir SKU kararı başka SKU satırını değiştirmez.
- Vergi, kargo, ödeme, satış ve `commerce_go_live` yeni tabloları okumaz.
- `ai_task` yolu ve `core_approvals` şeması aynı kalır.
- `BUZZARD_SALES_ENABLED` `"0"` kalır.
- Soru 1–31 açık kalır.

Bu listedeki denemeler bu turda yapılmadı.

## Henüz karara bağlanmamış konular

- Ortak `core_system_events` tablosuna genel `UPDATE` ve `DELETE` yasağı. İsviçre kanıtı için şart değildir. Konulursa bütün olay yazıcılarını bağlar.
- Hukuk konusu belirtecinin yazımı. `q3` biçimi örnektir. Seçim yapılmadı.
- Dört rolün mevcut yönetici oturumuna nasıl bağlanacağı. Bu belgedeki yetki matrisi mimaridir. `requireAuth` bugün `admin` ve `administrator` bilir. Dört rolün oturum alanı henüz yoktur. Bu ayrım kurulmadan onay satırı açılmaz.
- İmza anahtarının somut yeri ve aracı. İlke, anahtarın uygulama sunucusunun dışında durmasıdır. Sunucu, sağlayıcı ve depolama satıcısı seçilmez.
- Adım 4 ürün verisi. SKU kanıtı gelmeden ürün onay satırı açılmaz.
- T4’ün beş teknik doğrulamasının kapanması. Bu belge onları kapatmaz.
- Uygulama onayı. Yoktur.

## Doğrulama

- 18 Aralık 2026, Europe/Berlin: kullanıcı seçenek A’yı ve hibrit arşivi kabul etti. Kabul bu dosyaya yazıldı. Uygulama yoktur.
- Üretim kodu, veri tabanı, migration, test, Faz 1 ve Faz 2 değişmedi.
- `core_approvals`, `core_system_events` ve `commerce_go_live` değişmedi.
- T1-b, T2-a, T3 ve T5-a karar dosyalarında değiştirilmedi.
- Commit, push, merge ve deploy yapılmadı.
- T4 tamamlanmadı. Adım 4 açık. Adım 5 başlamadı.
