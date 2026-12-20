# Adım 3. T4 onay mimarisi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor İsviçre hukuk ve uzman onaylarının mevcut onay mimarisinde nasıl durabileceğini inceler. Tek öneri sunar. Yeni kuyruk, tablo, göç ve kayıt yazılmaz. Soru 1–31 cevaplanmaz.

Kullanıcı kaydı, 18 Aralık 2026, Europe/Berlin: T4 PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING. Kabul edilen ön yön, ayrı onay türünün mevcut `core_approvals` içinde tasarlanmasıdır. Yeni tablo ve yeni kuyruk yoktur. Mevcut satırlar değişmez. Her onay tek bir ürüne veya belirli bir hukuk konusuna bağlanır. İnsan kimliği zorunludur. Yapay aktör kendini onaylayamaz. Bir ürünün onayı diğer ürünlere kendiliğinden uygulanmaz. Vergi, kargo ve satış bu onayı kendiliğinden kullanmaz. Bu kabul T4’ü kesinleştirmez.

Kaynaklar: `PHASE3_IMPLEMENTATION_PLAN.md` Adım 3, `PHASE3_OPEN_DECISIONS.md`, `PHASE3_T1_T5_CONSOLIDATED_DECISION_REVIEW.md`, `PHASE3_T3_T4_T5_DECISION_ANALYSIS.md`, `PHASE3_STEP2_T3_FINAL_OPTIONS.md`, `server/lib/controlCenter.js`, `server/plugins/controlCenterPlugin.js`, `server/lib/commerce/goLiveApproval.js`, `server/lib/aiOrchestrator.js`, `server/lib/coreAudit.js`, `server/lib/securityLog.js`.

T3 mimari tercihi durur. İsviçre vergi dosyası yoktur ve Tax Provider’a bağlı değildir. Bu rapor o tercihi onay kaydına çevirmez.

## Öneri

Öneri, mevcut sistemin içinde ayrı bir onay türü tasarlamaktır. Tür, yeni tablo değildir. Bu turda bağlanmaz ve satır yazılmaz.

Gerekçe: `core_approvals` insan kimliği ve yapay aktör reddini taşır, fakat bugün yapay görev kuyruğudur. Onay, bağlı görevi yeniden çalıştırır. `commerce_go_live` tek bir canlıya geçiş kararıdır. Son onaylı satır bütün sistem için `adminApproved` olur. Yapay aktörü reddetmez ve boş kimliği kabul eder. İki kaydı olduğu gibi İsviçre sorularına bağlamak, bir hukuk onayını ya yapay görev izni ya da platform canlıya geçişi sanır.

Ayrı tür, ileride aynı `core_approvals` satırında `resource_type` ile ayrılır. `task_id` boş kalır. `resource_id` tek konuyu tutar. Bu tasarım bu turda kod değildir.

## Mevcut mimari

### `core_approvals`

Tablo `server/lib/db.js` içindedir. Satır `task_id`, `resource_type`, `resource_id`, `ai_recommendation`, `reason`, `risk_level`, `status`, `decided_by`, `decided_at` ve `metadata_json` tutar. `server/lib/controlCenter.js` `createApproval` bu satırı `PENDING` yazar. `metadata_json` sütunu vardır. Ekleme cümlesi onu doldurmaz.

`task_id` doluysa görev `WAITING_APPROVAL` olur. `decideApproval` kararı `APPROVED` veya `REJECTED` yazar. Onay, görevi `ASSIGNED` yapar. Ret, görevi `CANCELLED` yapar. HTTP yolu `server/plugins/controlCenterPlugin.js` içindedir. Onaydan sonra `resumeAfterApproval` görevi yeniden kuyruğa alır. `server/lib/aiOrchestrator.js` bu çağrıyı `enqueueTaskProcessing` ile sürdürür.

`decideApproval` aktör tipi `ai`, `ai_` veya `ai-` ile başlıyorsa `AI_SELF_APPROVAL_DENIED` döner. `decidedBy` boşsa `HUMAN_APPROVER_REQUIRED` döner. HTTP, tipi `req.adminUser.role` üzerinden `approvalActorType` ile kurar ve kimliği `req.adminUser.email` yazar. İzinler `ai.read`, `ai.assign` ve `ai.execute` üzerindedir.

Denetim iki yerdedir. `recordSystemEvent` `core_system_events` tablosuna `approval.created` ve `approval.approve` veya `approval.reject` yazar. Oluşturma olayında aktör boştur. Karar olayında `actorId` onaylayan kimliktir. HTTP ayrıca `coreAudit.logAuditFromRequest` ile `approval.create` ve `approval.approve` veya `approval.reject` yazar. Bu kayıt e-posta, zaman, eylem ve onay kimliğini tutar.

Geri alma fonksiyonu yoktur. Karar `APPROVED` veya `REJECTED` olarak kalır. Liste son 100 satırı döner.

`salesMode.js` ve `salesSafetyGate.js` bu tabloyu okumaz.

### `commerce_go_live`

`requestGoLive` hazırlık anlık görüntüsünü `PENDING` yazar. `production_lock` 1 olur. `approveGoLive` durumu `APPROVED` ve `admin_approval` değerini 1 yapar. `PRODUCTION_SAFETY_LOCK` sabittir. Dönüş `salesEnabled: false` der. `canActivateSales` kilit açıkken de `allowed: false` döner. Son `APPROVED` satır bütün sistem için `adminApproved` sayılır.

`decidedBy` boş olabilir. Yapay aktör kontrolü yoktur. Ret ayrı fonksiyondadır ve notu `notes` alanına yazar.

Denetim: `logSecurityEvent` `go_live_requested` ve `go_live_approved` yazar. `userId` istenen kimliktir. `orderService.auditCommerceAction` `coreAudit.logAudit` çağırır. O fonksiyon `actorType`, `actorId`, `resourceType` ve `resourceId` alanlarını okumaz. Dosya kaydında eylem `commerce.go_live_approved` kalır. Kimlik bu çağrıdan düşer. Güvenlik günlüğü kimliği tutar.

Satış anahtarı bu onayla değişmez.

### Human Approval Center

Ayrı bir üçüncü depo yoktur. Ad, bu iki kapıyı ve yapay görev sürdürmesini anlatır. İnsan kapısı `decideApproval` içindeki aktör reddi ile `approveGoLive` içindeki kilitli dönüştür. İsviçre soruları ikisine de bağlı değildir.

## Güvenlik kuralları ve bugünkü kod

Yapay aktör hukuk onayı veremez. `decideApproval` verilen aktör tipini reddeder. `approveGoLive` bu reddi taşımaz.

Onaylayan insanın kimliği kayıtlı olmalıdır. `decideApproval` boş kimliği reddeder. `approveGoLive` boş kimliği `null` yazar.

Kapsam, tarih ve dayanak izlenebilir olmalıdır. `core_approvals` tarih ve `reason` tutar. Dayanak için ayrı alan yoktur. `metadata_json` yazılmaz. `commerce_go_live` tarih, not ve hazırlık görüntüsü tutar. Hukuk dayanağı yoktur.

Bir ürün onayı bütün ürünlere uygulanamaz. `core_approvals` tek `resource_id` tutar ve onu diğer satırlara kopyalamaz. Boş kimlik veya katalog geneli bir değer için ret yoktur. `commerce_go_live` ürün kimliği tutmaz. Son onay bütün sistemin `adminApproved` bayrağı olur.

Onaysız hukuk kararı üretime aktarılamaz. İki kuyruk da vergi, kargo ve satış motorlarınca okunmaz. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. `BUZZARD_SALES_ENABLED` `"0"` kalır. Kuyruğa satır yazmak bu kapıları açmaz. Bu rapor satır yazmaz.

## Seçenekler

### Mevcut `core_approvals` altyapısı

Teknik uyum. İnsan kimliği ve yapay aktör reddi hazırdır. Satır, yapay görevle `task_id` üzerinden bağlıdır. İsviçre sorusu bu bağa girerse onay, görevi `ASSIGNED` yapar ve HTTP onu yeniden çalıştırır.

Avantaj. Yeni tablo gerekmez. `decided_by` ve `decided_at` vardır. HTTP denetim kaydı e-postayı tutar.

Dezavantaj. Kuyruk yapay görevler içindir. `reason` serbest metindir. Hukuk dayanağı ve uzman yazısı ayrılmaz. `metadata_json` bugünkü eklemede boş kalır. `APPROVED` bir soruyu cevaplamış sayılabilir. Kod bunu engellemez.

Yetki. HTTP `ai.execute` ister. Karar, yönetici rolünden aktör tipi üretir. Doğrudan fonksiyon çağrısı kendisine verilen `actorType` değerine güvenir.

Denetim. Sistem olayı ve HTTP audit kaydı vardır. Oluşturma olayında aktör yoktur.

Geri alma. Ayrı geri alma yoktur. Ret yeni bir durumdur. Onaylanmış satırı çözen fonksiyon yoktur.

Diğer motorlar. Satış, vergi ve kargo okumaz. Bağlı görev yeniden kuyruğa girer. T3 dosyası etkilenmez.

Hukuk ve insan. Uzman yazısı ve kullanıcının kabulü olmadan soru kapanmaz. Adlandırılmış insan, tahsil edilebilir vergi, fiyat ilanı, ithalatçı, ürün kapıları, gümrük kodu, satış anahtarı ve canlı tedarikçi için ayrıca gerekir. Bu seçenek o yazının yerine geçmez.

### Mevcut `commerce_go_live` ilişkisi

Teknik uyum. Kayıt canlıya geçiş hazırlığıdır. Ürün, soru veya ülke kapsamı yoktur. Son onaylı satır platform bayrağıdır.

Avantaj. Satış anahtarını değiştirmez. `PRODUCTION_SAFETY_LOCK` otomatik satışı durur. Güvenlik günlüğü kimliği tutabilir.

Dezavantaj. Bir hukuk satırı bütün sistemin canlıya geçiş onayı gibi okunur. Bu, tek ürün onayının herkese uygulanmaması kuralıyla çelişir. Boş kimlik kabul edilir. Yapay aktör reddi yoktur. Ticaret audit çağrısı kimliği dosyaya yazmaz.

Yetki. İsteyen ve onaylayan alanları serbest metindir. Rol kontrolü bu fonksiyonda yoktur.

Denetim. Güvenlik günlüğü `userId` tutar. `audit-log` eylemi tutar, bu çağrıdaki aktör alanlarını düşürür. Hukuk dayanağı için alan yoktur.

Geri alma. Ret ayrı fonksiyondur. Onaylanmış satırın hukuk kapsamını geri alan bir alan yoktur. Yeni bir `APPROVED` satır son bayrağı değiştirir.

Diğer motorlar. `canActivateSales` son onayı bütün sistem için okur. Kilit `allowed` değerini yanlış tutar. Vergi ve kargo okumaz.

Hukuk ve insan. Platform onayı, soru 1–31 için uzman yazısı değildir. Bu seçenek o yazıyı üretmez.

### Mevcut sistem içinde ayrı onay türü

Teknik uyum. Yeni tablo açılmaz. Ayrım, ileride `core_approvals.resource_type` değeriyle yapılır. `task_id` boş kalır. Böylece `resumeAfterApproval` çalışmaz. `resource_id` tek konu olur: bir soru veya bir SKU. Katalog geneli kimlik kabul edilmez. `commerce_go_live` bu türe bağlanmaz.

Avantaj. Yapay aktör reddi ve zorunlu insan kimliği `decideApproval` üzerinde kalabilir. Satış bayrağı ve platform `adminApproved` değeri bu satırdan okunmaz. T3 dosyası, vergi blokesi ve dört kargo yolu ayrı durur.

Dezavantaj. Bugünkü `createApproval` `metadata_json` yazmaz. Kapsam ve dayanak, kod değişmeden saklanamaz. Bu yüzden tür bu turda bağlanmaz. Liste sınırı 100 satırdır. Geri alma fonksiyonu ayrıca tasarlanır. Tasarım, satır yazılmadan durur.

Yetki. Karar yolu bugünkü insan kapısını kullanır. Yapay rol `AI_SELF_APPROVAL_DENIED` alır. Kimlik boş kalamaz. İzin, hukuk türü için `ai.execute` ile aynı sanılmamalıdır. Ayrı izin bu turda yazılmaz. Tasarım notu olarak durur.

Denetim. Tarih `decided_at` olur. Kapsam `resource_type` ve `resource_id` olur. Dayanak, ileride metadata içinde uzman yazısının kimliği ve kabul eden insan olur. Bu alanlar bugün yazılmadığı için iz, tasarım tamamlanınca aranır. HTTP audit ve sistem olayı örnek olarak durur. Bu rapor olay yazmaz.

Geri alma. Onay satışı veya vergiyi açmadığı için geri dönüş, satırın etkisini silmek değil, satırı hukuk kararı sanmamaktır. İleride ret veya geri çekme yeni bir karar satırı olmalıdır. Eski satır silinmez.

Diğer motorlar. `salesMode`, `taxProvider`, checkout ve kargo bu türü okumaz. Okumaları ayrı bir onay ister. T1-b, T2-a, T3 ve T5-a değişmez.

Hukuk ve insan. Tür, uzman yazısının zarfıdır. Yazının kendisi değildir. Soru 1–31 açık kalır. Onaysız metin üretime aktarılmaz. Üretime aktarma bu turda yoktur.

## Karşılaştırma

| | `core_approvals` olduğu gibi | `commerce_go_live` | Ayrı tür, bağlanmadan |
| --- | --- | --- | --- |
| Yapay aktör | HTTP kararı reddeder | Reddetmez | Mevcut ret kapısı kullanılacak şekilde tasarlanır |
| İnsan kimliği | Boş kimlik reddedilir | Boş kimlik yazılır | Boş kimlik reddi korunur |
| Kapsam | Tek `resource_id`, görevle karışır | Platform geneli | Tek konu, `task_id` boş |
| Dayanak | Serbest `reason` | Not ve hazırlık görüntüsü | İleride metadata, bu turda yazılmaz |
| Üretime etki | Bağlı görevi yeniden çalıştırır | Son onay sistem bayrağı olur, satış açılmaz | Satış, vergi ve kargo okumaz |
| Geri alma | Ayrı fonksiyon yok | Ret var, platform bayrağı kayar | Eski satır silinmez, bağ yoktur |
| Yeni tablo | Gerekmez | Gerekmez | Gerekmez |

## Açık teknik doğrulamalar

T4 kesinleşmemiştir. Aşağıdaki sorular cevapsızdır. Bu kayıt onlar için varsayım yazmaz.

1. `task_id` olmadan `core_approvals` kaydı güvenli biçimde işleyebilir mi?
2. Onay sonrası mevcut `ASSIGNED` ve `resumeAfterApproval` davranışları nasıl engellenecek veya ayrıştırılacak?
3. `resource_type` ve `resource_id` mevcut şemayla uyumlu mu?
4. İnsan kimliği, onay kapsamı, tarih ve dayanak eksiksiz denetlenebilir mi?
5. Tek konuya verilen onayın başka ürünlere veya sistemlere yayılması teknik olarak engellenebilir mi?

Soru 1–31 açıktır. T3 hukuk oranı değildir. Adım 4 açılmaz.

## Doğrulama

- `PHASE3_OPEN_DECISIONS.md` içinde T4, ön mimari yön olarak kayıtlıdır. Son teknik doğrulama açıktır.
- Yeni tablo ve göç yazılmadı. Onay satırı eklenmedi.
- `data/standard-vat.json` 27 koddur ve `CH` içermez.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına ve Faz 2 klasörlerine yazılmamıştır.

## Durulan yer

Ön yön kabul edildi: ayrı onay türü mevcut `core_approvals` içinde tasarlanır ve bu turda bağlanmaz. T4 kesinleşmedi. Son teknik doğrulama açıktır. Adım 4 kullanıcı onayı olmadan açılmaz.
