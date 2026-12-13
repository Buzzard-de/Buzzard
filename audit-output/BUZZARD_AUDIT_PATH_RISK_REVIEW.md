# Denetim yolu risk incelemesi

13 Aralık 2026, 21:00 Europe/Berlin. Kod yazılmadı. M01 ve M02 duruyor. M03–M13 açılmadı. Satış kilidi `"0"`. Commit, push, merge ve deploy yok.

Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`.

İki yazıcı aynı dosyaya gider: `server/data/audit-log.json`.

- `server/lib/coreAudit.js` fonksiyon `logAudit`. M01 maskesi burada. Tam anahtar `apiKey` ve `password`.
- `server/lib/audit.js` fonksiyon `logAudit`. Maske yok.

## 1. `server/lib/audit.js` hassas yazı

Dosya `server/lib/audit.js`, fonksiyon `logAudit`, satır 26–40. `field`, `oldValue` ve `newValue` olduğu gibi yazılır.

Çağıranlar:

- `customerAccountPlugin.js`: kayıt, dışa aktarma, parola sıfırlama isteği. Sıfırlama kaydının `newValue` değeri `"requested"`. Token bu satıra yazılmaz.
- `seoMarketingPlugin.js`: aşağıdaki madde.
- `adminCatalogPlugin.js` fonksiyon `audit`, satır 126–134. Ürün güncellemesinde gövdedeki her alan `field`, `oldValue` ve `newValue` olur.
- `analyticsPlugin.js`: dışa aktarma biçimi.
- `logisticsPlugin.js` ve `fulfillmentPipeline.js`: durum ve takip alanları.

Risk: Katalog güncellemesi gövdede `apiKey` veya `password` taşırsa M01 bunu görmez. Değer `audit.js` üzerinden dosyaya girer. Aynı dosyayı okuyan `listAudit` her iki yazıcıyı da döner.

Çözüm: `audit.js` yazmadan önce mevcut `maskAuditFields` çağrılır. M01’in anahtar kümesi ve iç içe tarama yasağı değişmez. Yeni maske kuralı bu maddede yazılmaz.

Etkilenen dosya: yalnızca `server/lib/audit.js`. Çağıran eklentiler aynı kalır.

Test: `audit.js` için salt fonksiyon veya geçici dosya. Gerçek `audit-log.json` yazılmaz. `apiKey` ve `password` `[REDACTED]`. `note` ve `secretsRedacted` durur. SEO maddesi ayrı test edilir.

Geri alma: `audit.js` içindeki maske çağrısı silinir. Eski kayıtlar açılmaz.

## 2. SEO gövdesi

Dosya `server/plugins/seoMarketingPlugin.js`, fonksiyon `register`, satır 51–59. `PUT /api/admin/seo/overrides/:entityType/:entityId`. `newValue` değeri `JSON.stringify(req.body || {})`. Yazıcı `server/lib/audit.js`.

Aynı dosyada satır 78–86 yönlendirme oluşturur. `newValue` yalnızca `to` alanıdır. Gövdenin tamamı değildir.

Risk: SEO gövdesine konan `apiKey`, `password` veya başka gizli alan denetim dosyasında düz metin kalır. Yetkisi `seo.write` olan oturum bunu yazar. `listAudit` bunu okur.

Çözüm: Satır 59 bütün gövdeyi yazmaz. Yazılan değer varlık türü ve kimlik ile sınırlanır. Gövde `seoStore.upsertOverride` içinde kalır. Bu, madde 1’deki maskeden bağımsızdır. Maske kaçan anahtarı gizler. Bu satır gövdeyi hiç koymaz.

Etkilenen dosya: `seoMarketingPlugin.js` satır 51–59. Yönlendirme kaydı satır 78 değişmez.

Test: Gövde `{ title: "A", apiKey: "gizli" }` iken denetim `newValue` içinde `gizli` ve `title` yoktur. Override kaydı kendisinde durur. Gerçek denetim dosyasına yazılmaz.

Geri alma: `JSON.stringify(req.body || {})` geri konur.

## 3. Go-live testi gerçek dosyaya yazar

Dosya `server/lib/commerce/goLiveApproval.js`, fonksiyon `approveGoLive`, satır 51. `orderService.auditCommerceAction` çağrılır. O da `coreAudit.logAudit` ile `server/data/audit-log.json` dosyasına `commerce.go_live_approved` yazar.

Test `server/__tests__/part8Foundation.test.mjs`, satır 155–163. `approveGoLive` gerçek yazıcıyla çağrılır. Satış `false` ve kilit `true` bekler. Bu doğrulama yazıya bağlı değildir.

Risk: Regresyon her çalıştığında gerçek denetim dosyasına kayıt ekler. Üretim kararı değildir. Satış kilidini açmaz. Dosyayı kirletir ve sonraki hash kontrolünü bozar.

Çözüm: Test, `auditCommerceAction` yazısını geçici dosyaya alır veya bu çağrıyı test çiftinde keser. `approveGoLive` üretimde yazmaya devam eder. `coreAudit.js` ve maske kümesi değişmez.

Etkilenen dosya: `part8Foundation.test.mjs`. Üretim `goLiveApproval.js` ancak test yolu ayrılacaksa değişir. Satış kararı değişmez.

Test: Onay `salesEnabled === false`. `productionSafetyLock === true`. `canActivateSales().allowed === false`. Testten önce ve sonra gerçek `audit-log.json` SHA-256 aynı.

Geri alma: Test yine doğrudan `approveGoLive` çağırır.

## 4. İç içe `apiKey` ve `password`

Dosya `server/lib/coreAudit.js`, fonksiyon `maskExactSecretKeys`. Üst anahtar tam addır. Değer nesne ise olduğu gibi kopyalanır. `m01m02Approval.test.mjs` iç içe anahtarın görünür kalmasını bekler.

Risk: `{ note: { apiKey: "gizli" } }` üstte `note` olduğu için maskelenmez. Değer dosyaya girer.

Çözüm: Bu, M01 sözleşmesini değiştirir. Ayrı onay olmadan yazılmaz. Onaylanırsa tarama yalnızca düz nesnede, dizi ve metin dışında, aynı iki tam adla yapılır. `note` metni yine taranmaz. Mevcut iç içe test beklentisi bu onaya göre değişir.

Etkilenen dosya: onay çıkarsa `coreAudit.js` ve `m01m02Approval.test.mjs`. `audit.js` madde 1 ile aynı fonksiyonu kullanırsa onu da kapsar.

Test: `{ nested: { apiKey: "gizli", password: "gizli" } }` iki değer de `[REDACTED]`. `note` metni `apiKey stays` olarak durur. `secretsRedacted` `true` kalır. Gerçek dosya yazılmaz.

Geri alma: Tarama yine tek seviyedir. Eski test beklentisi geri gelir.

## 5. `Password` ve `api_key` varyasyonları

Aynı fonksiyon. Küme `apiKey` ve `password`. `Password`, `api_key` ve `APIKEY` kümede yoktur. Test bunu açıkça kabul eder.

Risk: Farklı yazım aynı gizli değeri maskesiz bırakır. Katalog gövdesi `audit.js` üzerinden gelirse madde 1 de bunu kaçırır.

Çözüm: M01 kümesi bu turda büyümez. Ayrı onayda tam ad listesine yalnızca `api_key`, `APIKEY` ve `Password` eklenir. Alt dizgi kullanılmaz. `secretsRedacted` ve `note` yine durur.

Etkilenen dosya: onay çıkarsa `coreAudit.js` ve M01 testi. `audit.js` aynı fonksiyonu kullanıyorsa ek dosya gerekmez.

Test: `Password`, `api_key` ve `APIKEY` `[REDACTED]`. `secretsRedacted` ve `note` durur. `shippingMethod` durur. Gerçek dosya yazılmaz.

Geri alma: Küme yine `apiKey` ve `password` olur.

## Sonuç

Beş konu incelendi. Kod yazılmadı. M01 ve M02 aynı kaldı.

Madde 1 ve 2, M01 dosyasına dokunmadan kapatılabilir. Madde 3 test yazısını keser. Üretim go-live yazısı durur. Madde 4 ve 5 M01 sözleşmesini değiştirir. Ayrı evet olmadan açılmaz.

İnsan onayı beklenir.
