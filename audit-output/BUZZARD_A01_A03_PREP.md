# A01, A02 ve A03 hazırlık

13 Aralık 2026, 21:02 Europe/Berlin. Kod yazılmadı. M01 ve M02 duruyor. Satış kilidi `"0"`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`.

Dokunulmayacak dosyalar: `server/lib/coreAudit.js`, `server/lib/commerce/commerceValidation.js`, `server/__tests__/m01m02Approval.test.mjs`, `server/lib/commerce/goLiveApproval.js`, `render.yaml`.

İç içe tarama ve `api_key`, `Password`, `APIKEY` kümesi değişmez.

## A01 — `server/lib/audit.js`

Fonksiyon `logAudit`, satır 26–40. `field`, `oldValue` ve `newValue` maskesiz yazılır.

`coreAudit.js` bu dosyayı yüklemez. `audit.js` mevcut `maskAuditFields` fonksiyonunu yükleyebilir. Yeni denetim sistemi yoktur.

Yazılacak kayıt bugünkü alanları korur: `id`, `userId`, `userEmail`, `action`, `entityType`, `entityId`, `field`, `oldValue`, `newValue`, `timestamp`. `metadata` bu kayda eklenmez. Maske yalnızca `field`, `oldValue` ve `newValue` için kullanılır.

Tam ad `apiKey` veya `password` ise değer `[REDACTED]` olur. `note` durur. Gövde metninin içi taranmaz. Bu, SEO maddesinin ayrı olmasının nedenidir.

## A02 — `server/plugins/seoMarketingPlugin.js`

Satır 50 override’ı yazmaya devam eder: `seoStore.upsertOverride(...)`.

Satır 59 değişir. `newValue: JSON.stringify(req.body || {})` kalkar. Yerine `newValue: null` gelir. Eylem, varlık türü, kimlik ve `field: "seo"` durur. Gövde denetim satırına girmez.

Satır 78–86 yönlendirme kaydı değişmez. `newValue` orada yalnızca `to` alanıdır.

## A03 — `server/__tests__/part8Foundation.test.mjs`

Satır 155–163. `approveGoLive` satır 51 `orderService.auditCommerceAction` çağırır. Çağrı özellik okumasıdır. Test, bu fonksiyonu çağrı sırasında boş bir fonksiyonla değiştirir ve `finally` içinde geri koyar.

`goLiveApproval.js` değişmez. Onay yine `salesEnabled: false` ve `productionSafetyLock: true` döner. `requestGoLive` güvenlik günlüğüne yazabilir. Bu, `audit-log.json` değildir. Satış kilidi değişmez.

## Testler

Yeni dosya: `server/__tests__/a01a02AuditPath.test.mjs`. Gerçek `audit-log.json` için yazma `fs.writeFileSync` üzerinden kesilir. Dosyanın SHA-256 değeri testten önce ve sonra aynı kalır.

- A01: `field` `password` iken `oldValue` ve `newValue` `[REDACTED]`. `field` `note` iken değer durur. `Password` ve `api_key` bu testte maskelenmez.
- A02: gövde `{ title: "A", apiKey: "gizli" }` iken `upsertOverride` gövdeyi alır. Denetim `newValue` `null` olur. Metinde `gizli` ve `title` yoktur.

A03 mevcut go-live testinin içine hash kontrolü eklenir. Gerçek `audit-log.json` SHA-256 çağrıdan önce ve sonra aynıdır. Satış beklentileri durur.

M01 testi ayrıca çalışır. İç içe anahtarın görünür kaldığı beklenti değişmez.

## Geri alma

- A01: `audit.js` içindeki `maskAuditFields` çağrısı silinir.
- A02: satır 59 yine `JSON.stringify(req.body || {})` olur.
- A03: testteki geçici fonksiyon ve hash kontrolü silinir.

Eski denetim satırları açılmaz.
