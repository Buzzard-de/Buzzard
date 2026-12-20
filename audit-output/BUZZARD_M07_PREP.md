# M07 hazırlık — denetim olay satırı

13 Aralık 2026, 21:28 Europe/Berlin. Kod yazılmadı. Denetim ve güvenlik günlüklerine yazılmadı. Satış kilidi `render.yaml` satır 118 ve 233’te `"0"`. Yeni denetim motoru yok. M01, M02, A01–A03 ve M03 duruyor. Commit, push, merge ve deploy yok.

## 1. Mevcut durum

İki yazıcı aynı `server/data/audit-log.json` dosyasına ekler. İkisi de son 5.000 satırı tutar.

`server/lib/coreAudit.js` içindeki `logAudit` kaydı şunları taşır: `id`, `userId`, `userEmail`, `action`, `entityType`, `entityId`, `field`, `oldValue`, `newValue`, `result`, `ip`, `userAgent`, `metadata`, `timestamp`. M01, `field` tam `apiKey` veya `password` ise eski ve yeni değeri, metadata’nın üst anahtarlarında da aynı iki adı `[REDACTED]` yapar. İç içe nesne taranmaz.

`server/lib/audit.js` aynı `maskAuditFields` fonksiyonunu kullanır. Kaydında `result`, `ip`, `userAgent` ve `metadata` yoktur. Bunu SEO, katalog, hesap, analitik, lojistik ve sevkiyat çağırır.

`orderService.auditCommerceAction` `coreAudit.logAudit` çağırır. Argüman olarak `actorType`, `actorId`, `resourceType` ve `resourceId` verir. `logAudit` bu dört adı okumaz. Düşerler. `action` değeri `commerce.` önekiyle yazılır. Metadata’ya `secretsRedacted: true` eklenir. Bugün bunu yalnızca `goLiveApproval.approveGoLive` çağırır. Eylem `commerce.go_live_approved` olur.

`transitionOrderStatus` başarılı olunca sipariş durumunu günceller ve `getOrder` döner. Denetim satırı yazmaz. `PAYMENT_NOT_LIVE`, `FULFILLMENT_NOT_LIVE`, `REFUND_NOT_LIVE` ve geçersiz geçiş, güncellemeden önce döner. `cancelOrder` kuru iptalde güvenlik günlüğüne `order_dry_cancel` yazar, sonra `transitionOrderStatus` çağırır. Aynı iptal ikinci kez gelirse `ALREADY_CANCELLED` ile döner ve geçişe girmez.

`getOrder` müşteriye metadata’sız kopya döner. `mapOrder` tam kaydı tutar. Checkout tamamlama `mapOrder` döner ve denetim yazmaz.

Güvenlik olayları `server/lib/securityLog.js` üzerinden `server/data/security-log.json` dosyasına gider. Bu, denetim dosyası değildir.

Kaynak `lib/order-engine/events.ts` bu dalda yoktur. Eski işlev bellek listesidir. En fazla 2.000 kayıt tutar. Maskesi yoktur. O dosya alınmaz.

## 2. M07’nin amacı

Durum değişen sipariş için olay adını mevcut denetime bir kez yazmak. Sipariş satırı bu yazı yüzünden değişmez. Gövde mevcut M01 maskesinden geçer. Bellek listesi kurulmaz. İkinci bir denetim sistemi açılmaz.

## 3. Önerilen en küçük değişiklik

Onaydan sonra tek çağrı `transitionOrderStatus` içine, `UPDATE` başarılı olduktan sonra ve `getOrder` dönmeden önce konur. `coreAudit.logAudit` doğrudan çağrılır. `logAudit` gövdesi değişmez.

Yazılacak alanlar:

- `action`: `commerce.order_status`
- `entityType`: `order`
- `entityId`: sipariş kimliği
- `field`: `status`
- `oldValue`: güncellemeden önceki durum
- `newValue`: yeni durum
- `metadata`: `{ secretsRedacted: true }`

Müşteri e-postası, ödeme referansı, kalemler, tedarikçi kimliği, tedarikçi maliyeti ve sipariş metadata’sı bu çağrıya girmez. `userId` ve `userEmail` boş kalır. Bu fonksiyonda aktör argümanı yoktur.

`auditCommerceAction` kullanılmaz. O fonksiyon `entityType`, `field`, `oldValue` ve `newValue` alanlarını `logAudit` imzasına koymaz. Go-live çağrısı da değişmez.

Başarısız geçişte çağrı yoktur. Güncelleme olmazsa satır da olmaz. İkinci aynı geçiş 409 alır ve ikinci denetim satırı açmaz. Kuru iptal güvenlik olayını tutar. Denetim satırı yalnızca geçişteki tek çağrıdan gelir. `cancelOrder` ayrıca `logAudit` çağırmaz.

`getOrder`, `mapOrder` ve checkout tamamlama değişmez.

## 4. Etkilenecek dosyalar

Onaylanırsa:

- `server/lib/commerce/orderService.js`: yalnızca `transitionOrderStatus` içine tek çağrı. `getOrder` ve `mapOrder` aynı kalır.
- Yeni test: `server/__tests__/m07OrderAuditEvent.test.mjs`

Dokunulmaz: `coreAudit.js`, `audit.js`, `commerceValidation.js`, `seoMarketingPlugin.js`, `part8Foundation.test.mjs`, `m01m02Approval.test.mjs`, `a01a02AuditPath.test.mjs`, `m03CustomerProjection.test.mjs`, `goLiveApproval.js`, `securityLog.js`, `render.yaml`.

## 5. Test planı

Vitest kalıbı `server/__tests__/**/*.test.mjs`. Test, `audit-log.json` ve `security-log.json` yazımını keser. İki dosyanın SHA-256 değeri koşudan önce ve sonra aynı kalır.

- Başarılı kuru geçişte yakalanan tek satırın eylemi `commerce.order_status`, alanı `status`, kimliği sipariş kimliğidir. Eski ve yeni durum metindir.
- Yakalanan metinde ödeme referansı, müşteri e-postası, `supplierId`, `supplierCost` ve kalem gövdesi yoktur.
- Aynı geçişin ikinci çağrısı yeni satır açmaz.
- `PAYMENT_NOT_LIVE` satır açmaz ve durumu değiştirmez.
- `getOrder` yanıtında `metadata` yoktur. `mapOrder` metadata tutar.
- Satış kilidi `"0"` kalır.

Kalıcılık, mevcut `writeLog` davranışıdır. Test gerçek dosyaya eklemez. Yeniden başlatınca durma iddiası bu dosyanın bugünkü yazımındadır. M07 onu değiştirmez.

## 6. Güvenlik riskleri

Metadata’ya sipariş nesnesi yayılırsa ödeme referansı ve tedarikçi bayrağı denetime girer. M01 yalnızca üst `apiKey` ve `password` anahtarını maskeler. Bu yüzden çağrı allowlist ile sınırlıdır.

`field` değeri `status` olduğu için eski ve yeni durum maskelenmez. Durum adı gizli bilgi değildir.

`audit.js` de çağrılırsa aynı olay aynı dosyaya iki biçimde yazılır. Çağrı tek yazıcıdadır.

Güvenlik günlüğü bu olay için kullanılmaz. Kuru iptalin mevcut `order_dry_cancel` satırı güvenlik günlüğünde kalır. Bu, ikinci bir denetim kopyası değildir.

Go-live satırı `commerce.go_live_approved` olarak durur. Yeni eylem adı ondan ayrıdır.

## 7. Geri alma

`transitionOrderStatus` içindeki `logAudit` çağrısı silinir. M01 maskesi, M03 projeksiyonu ve go-live çağrısı durur. Eski denetim satırları açılmaz.

## 8. Açık sorular

`orderService.js` M03 dosyasıdır. Öneri, o dosyada `getOrder` ve `mapOrder` dururken tek çağrı ekler. Bu, insan onayı olmadan yapılmaz.

Olay adı `commerce.order_status` olarak önerilir. Başka ad istenirse çağrıdan önce söylenmelidir.

Sipariş oluşturma bu maddede yazılmaz. Yalnızca başarılı durum geçişi yazılır.

Aktör kimliği bu fonksiyonda yoktur. Müşteri e-postası aktör yapılmaz.

İnsan onayı bekleniyor.
