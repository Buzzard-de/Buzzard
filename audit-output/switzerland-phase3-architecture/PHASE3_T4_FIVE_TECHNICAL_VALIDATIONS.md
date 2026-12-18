# T4 beş teknik doğrulama

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor `core_approvals` kaynak kodunu okur. Amaç, mevcut mimarinin İsviçre’ye özgü, ürün veya hukuk konusu bazında insan onayı için güvenli kullanıma yetip yetmediğini söylemektir. Test çalıştırılmadı. Veri tabanına yazılmadı. Yeni onay satırı oluşturulmadı. Kod, migration, Faz 1 ve Faz 2 değişmedi. Adım 4 kapanmaz. Adım 5 açılmaz.

T1-b, T2-a, T3 ve T5-a durur. T4 ön yönü durur. Bu rapor T4’ü kesinleştirmez. 31 hukuk sorusu açık kalır.

## Sonuç

| Kontrol | Sonuç |
| --- | --- |
| T4-1 `task_id` olmadan kayıt | PASS |
| T4-2 Otomatik görev devamı | PARTIAL |
| T4-3 `resource_type` / `resource_id` | PARTIAL |
| T4-4 İnsan kimliği ve denetim izi | PARTIAL |
| T4-5 Onayın yayılması | PASS |

Mevcut mimari bu beş kontrolün tamamında güvenli kullanıma yetmez. `task_id` boş bir satır görev başlatmaz. Aynı tabloda tür ayrımı, tek ürün veya tek hukuk konusu zorunluluğu ve karar gerekçesinin güvenlik günlüğüne yazılması yoktur. `task_id` dolu bir satır mevcut yapay görev zincirini yeniden çağırır.

## T4-1. `task_id` olmadan kayıt

Sonuç: PASS.

`server/lib/db.js` `migrate` içindeki `core_approvals` tanımında `task_id TEXT` vardır. Satır 3292. `NOT NULL`, `CHECK` veya başka tabloya bağ yoktur. Sütun boş kalabilir.

`server/lib/controlCenter.js` `createApproval` satır 365–370 eklemeyi yapar. `taskId || null` değeri `task_id` sütununa gider. `taskId` yoksa SQL’e `null` yazılır. Aynı fonksiyonda `task_id` boşluğunu reddeden bir doğrulama yoktur.

Satır 372–374, `taskId` doluysa `updateTaskStatus` ile görevi `WAITING_APPROVAL` yapar. `taskId` boşsa bu çağrı çalışmaz.

HTTP yolu `server/plugins/controlCenterPlugin.js` satır 179–182’dir. `POST /api/admin/approvals` gövdeyi `createApproval`a olduğu gibi verir. Gövde `taskId` taşımazsa kütüphane çağrısı boş kimlikle ilerler. Bu yol için ayrı bir `task_id` zorunluluğu yoktur.

İkinci yazıcı `server/lib/aiOrchestrator.js` `processTask` satır 86–90’dır. Bu çağrı her zaman `taskId` verir. O çağrı, boş `task_id` yolunu kapatmaz.

Bu tur ekleme çalıştırmadı. Davranış, şema ile bu iki fonksiyonun kaynak metninden okunur.

## T4-2. Otomatik görev devamı

Sonuç: PARTIAL.

`server/lib/controlCenter.js` `decideApproval` satır 435–439: onayın `taskId` değeri doluysa ve karar `approve` ise görev `ASSIGNED` olur. Karar ret ise görev `CANCELLED` olur. `taskId` boşsa bu durum değişikliği çalışmaz.

`server/plugins/controlCenterPlugin.js` satır 212–214: karar `approve` ve `approval.taskId` doluysa `resumeAfterApproval(approval.taskId)` çağrılır. Boş `taskId` bu çağrıyı atlar.

`server/lib/aiOrchestrator.js` satır 162–164 `resumeAfterApproval` tek satırda `enqueueTaskProcessing(taskId)` çağırır. Satır 147–159 bu işi `setImmediate` ile `processTask`a verir. `processTask` satır 85–95, `taskRequiresApproval` doğruysa yeni bir `core_approvals` satırı açar ve görevi yeniden `WAITING_APPROVAL` yapar. Satır 39–42 bu koşulu `payload.requiresApproval` veya `CRITICAL` öncelik olarak okur. Koşul yanlışsa satır 97 görevi `RUNNING` yapar ve satır 99 `executeWithProvider` çağırır.

`server/lib/aiProviders.js` satır 26–44 `executeWithProvider` ya stub çıktı döner ya da sağlayıcının bağlı olmadığını yazar. Bu fonksiyonda vergi, kargo, ödeme veya satış çağrısı yoktur.

İzolasyon kanıtı yalnız `taskId` kontrolüdür. `resource_type` veya `resource_id` bu kontrolde okunmaz. İsviçre hukuk satırı ile yapay görev satırını ayıran bir dal yoktur. Satır hem hukuk konusu hem dolu `task_id` taşırsa mevcut kod `ASSIGNED` yazar ve `resumeAfterApproval` çağırır.

## T4-3. `resource_type` / `resource_id`

Sonuç: PARTIAL.

İki sütun `server/lib/db.js` satır 3293–3294’te vardır. İkisi de `TEXT`tir. `NOT NULL`, `UNIQUE` veya izinli değer listesi yoktur. İndeks satır 3382’de yalnız `status` üzerindedir.

`createApproval` satır 370 bu sütunlara `resourceType || null` ve `resourceId || null` yazar. Boş değer kabul edilir. Değerin SKU, hukuk sorusu veya katalog geneli olduğu denetlenmez. Aynı `resource_id` için ikinci satırı engelleyen kod yoktur.

Okunan tek dolu kullanım `server/lib/aiOrchestrator.js` satır 88–89’dur. Orada `resourceType` `ai_task`, `resourceId` görev kimliğidir. `server/lib` ve `server/plugins` içinde `listApprovals` ve `decideApproval` yalnız kontrol merkezi dosyalarındadır. Bu alanları ürün veya hukuk konusu kapsamı diye okuyan bir fonksiyon bulunmadı.

Sütunlar bir metin tutabilir. Mevcut kod, bir satırı tek ürüne veya tek hukuk konusuna zorlamaz.

## T4-4. İnsan kimliği ve denetim izi

Sonuç: PARTIAL.

Karar yolu `server/lib/controlCenter.js` `decideApproval` satır 417–428’dir. `isAiActor` satır 315–317 `ai`, `ai_` ile başlayan ve `ai-` ile başlayan aktör tipini yapay sayar. Bu tipte fonksiyon `AI_SELF_APPROVAL_DENIED` fırlatır. `decidedBy` boşsa `HUMAN_APPROVER_REQUIRED` fırlatır. HTTP katmanı `server/plugins/controlCenterPlugin.js` satır 201–203 bu iki kodu 403 döner.

HTTP karar çağrısı satır 197–199’dadır. Onaylayan değer `req.adminUser.email` olur. Aktör tipi `approvalActorType(req.adminUser.role)` olur. `attachAdmin` satır 10–19 bu kullanıcıyı `requireAuth` oturumundan alır. `server/lib/auth.js` `requireAuth` satır 288–310 oturumu çerez veya token ile bulur. Jeton yolunda rol `admin` veya `administrator` değilse bu fonksiyon yönetici oturumu döndürmez.

`decideApproval`, onaylayan e-postayı onay isteğini açan yapay çalışan kimliğiyle karşılaştırmaz. Engel, aktör tipindedir. Rol bu tipe girmezse çağrı insan yolu sayılır.

Karar satırı 430–432 `status`, `decided_by` ve `decided_at` yazar. `decided_at` `CURRENT_TIMESTAMP` olur. `reason`, `resource_type` ve `resource_id` eklemede yazılır. Karar anında güncellenmez. `metadata_json` ne eklemede ne kararda bu fonksiyonlarca doldurulur. Sütun tanımı satır 3301’de varsayılan `'{}'` bırakır.

Sistem olayı `recordSystemEvent` satır 34–39 ile yazılır. Oluşturma satır 376–382 `approval.created` yazar. Karar satır 442–449 `approval.approve` veya `approval.reject` yazar. Karar olayının kaynağı `approval` kimliğidir. Olay metadata’sı verilmediği için boş nesne yazılır. Ürün veya hukuk konusu bu olayın metadata’sında yoktur.

HTTP denetim izi `logAuditFromRequest` ile `server/data/audit-log.json` dosyasına gider. `server/lib/coreAudit.js` satır 159–169 kullanıcı, eylem, varlık tipi ve varlık kimliğini yazar. Eklenti satır 183–187 ve 207–211 kapsam, gerekçe veya karar metnini bu çağrıya koymaz.

`server/lib/securityLog.js` `logSecurityEvent` onay kararı yolunda çağrılmaz. `controlCenter.js` içindeki güvenlik olayı satır 233–238’dedir ve `assertAiPermissionsAllowed` içindedir. Bu, onay kararı değildir. `identity_security_audit` eklemesi `server/lib/identitySecurity.js` satır 52’dedir. Onay fonksiyonları bu tabloya yazmaz.

Kimlik zorunluluğu ve yapay aktör reddi kaynakta vardır. Karar tarihi ve onaylayan e-posta onay satırına yazılır. Kapsam ve gerekçe, ekleme sırasında verilmişse onay satırındadır. Güvenlik günlüğü ve HTTP denetim dosyası bu kapsamı ve gerekçeyi onay kararının kendi kaydı olarak tutmaz.

## T4-5. Onayın yayılması

Sonuç: PASS.

`core_approvals` okuyan ve yazan üretim kodu `server/lib/controlCenter.js`, şema için `server/lib/db.js` ve görev oluşturma için `server/lib/aiOrchestrator.js` içindedir. `server/plugins` altında karar yolu yalnız `controlCenterPlugin.js` içindedir. Bu turda vergi, kargo, ödeme kasası veya satış dosyalarında `core_approvals`, `listApprovals`, `getApproval` veya `decideApproval` çağrısı bulunmadı.

Bir onay satırı başka bir onay satırının `resource_id` değerini güncellemez. Başka ürünlere kopyalayan bir döngü bulunmadı. Aynı metnin birden çok satırda kullanılması, çağıranın aynı değeri birden çok kez göndermesine bağlıdır. Kod bunu tek ürün diye denetlemez. Bu denetim T4-3’tedir. Yayılma fonksiyonu ayrıca yoktur.

`server/lib/commerce/goLiveApproval.js` `commerce_go_live` tablosunu kullanır. `core_approvals` okumaz. `approveGoLive` satır 53–59 dönüşünde `salesEnabled: false` yazar. Bu fonksiyon İsviçre onay satırından çağrılmaz.

Onay satırının bulduğu tek otomatik yan etki T4-2’deki görev devamıdır. O zincir `executeWithProvider` ile biter. Sağlayıcı fonksiyonu vergi, kargo, ödeme veya satış yazmaz.

## Yeterlilik

Beş kontrol birlikte güvenli kullanıma yetmez. Boş `task_id` ile satır oluşturulabilir ve bu satır yapay görevi devam ettirmez. Dolu `task_id` mevcut görev zincirini çağırır. `resource_type` ve `resource_id` serbest metindir. İnsan e-postası ve yapay aktör tipi kontrol edilir. Karar kapsamı ve gerekçesi güvenlik günlüğüne ayrı bir onay olayı olarak yazılmaz. Onay satırı vergi, kargo, ödeme ve satış koduna bağlı değildir.

T4 ön yönü değişmez. Beş doğrulama bu raporla kapanmaz.

## Doğrulama

- Test çalıştırılmadı. Ekleme ve karar fonksiyonları işletilmedi.
- Soru 1–31 `Açık`tır. Karar dosyası değiştirilmedi.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına, test dosyalarına, Faz 1’e ve Faz 2’ye yazılmadı.
- Adım 4 kapanmadı. Adım 5 açılmadı.
