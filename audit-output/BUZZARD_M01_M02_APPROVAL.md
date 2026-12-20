# M01 ve M02 onay paketi

13 Aralık 2026, 20:52 Europe/Berlin. Kod yazılmadı. Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`. PR #529 açık. Satış kilidi `"0"`.

Yerel değişiklikli dosyalara dokunulmayacak. `server/lib/coreAudit.js` ve `server/lib/commerce/commerceValidation.js` izlenen değişiklik listesinde değil.

## M01 — `coreAudit.logAudit`

Mevcut fonksiyon `server/lib/coreAudit.js` satır 26–58. `metadata`, `oldValue` ve `newValue` olduğu gibi `server/data/audit-log.json` dosyasına gider. `auditCommerceAction` metadata içine `secretsRedacted: true` koyar. Bu bir etikettir. Değer silinmez.

Aynı dosyaya yazan ikinci fonksiyon `server/lib/audit.js` satır 26. Müşteri kaydı, SEO, katalog, analitik, lojistik ve `fulfillmentPipeline` onu kullanır. Bu turda o dosya değişmez. SEO çağrısı `newValue` içine istek gövdesini yazar. Bu açık kalır.

Değişecek yer:

- `server/lib/coreAudit.js`: `writeLog` sonrasına salt fonksiyon. `logAudit` içinde, satır 41’deki kayıttan önce metadata ve `field` / `oldValue` / `newValue`.
- Test: `server/__tests__/part8Foundation.test.mjs` veya yeni bir test. `logAudit` çağrılmaz. Gerçek denetim dosyasına yazılmaz.

Anahtar eşlemesi tam addır. Alt dizgi değildir. `secretsRedacted` durur. `secret` ve `apiKey` silinir. `shippingMethod` etkilenmez. İç içe nesne taranmaz. `note` içindeki anahtar metni durur.

`logAudit` imzası aynı kalır. `actorType` ve `resourceType` bugün de imzada yoktur ve yazılmaz. Bu turda o alanlar eklenmez.

## M02 — `rejectClientTotals`

Mevcut fonksiyon `server/lib/commerce/commerceValidation.js` satır 40–55. Reddedilen anahtarlar: `subtotal`, `total`, `tax`, `shipping`, `discount`.

Tek çağrı `checkoutService.js` satır 116: `rejectClientTotals(body.totals || body)`. Gövde `totals` taşımıyorsa tüm istek bakar. Resmi istemci `lib/commerce/client.ts` satır 251–256 şunları gönderir: `billingAddress`, `shippingAddress`, `shippingMethod`, `customerId`. `items` ve `shipping` göndermez.

`cartService.js` bu fonksiyonu çağırmaz. Bu turda yeni çağrı eklenmez. `completeCheckout` satır 229 `sanitizePaymentPayload` kullanır. O yol değişmez.

Eklenecek tam anahtarlar: `paymentStatus`, `supplierCost`, `supplierId`, `margin`, `items`. `total`, `shipping`, `tax` ve `discount` zaten reddedilir. `shippingAddress` ve `shippingMethod` kabul kalır.

Değişecek yer:

- `commerceValidation.js` satır 41–47 arası koşul.
- `part8Foundation.test.mjs` satır 44 civarı mevcut `total` beklentisinin yanına yeni beklentiler.

`checkoutService.js` satır 116 değişmez.

## Uyum

İki değişiklik de mevcut fonksiyonun içindedir. Yeni motor, yeni servis ve satış bayrağı yok. Sipariş durumu, fiyat, vergi ve `roundMoney` değişmez.

## Test

M01, dosyaya yazmadan:

- `apiKey` ve `password` değeri `[REDACTED]`.
- `secretsRedacted` ve `note` durur.
- `field` adı `token` ise `oldValue` ve `newValue` silinir.
- `field` adı `status` ise değer durur.

M02:

- `paymentStatus`, `supplierCost`, `supplierId`, `margin`, `items`, `total` için `ok: false` ve kod `client_totals_rejected`.
- `shippingAddress`, `shippingMethod`, `billingAddress`, `customerId` ve boş nesne için `ok: true`.
- Mevcut `part8Foundation` toplam ve kuruş testleri aynı sonucu verir.
- Satış bayrağı testi `salesEnabled === false` kalır.

## Risk

| Risk | Karar |
|---|---|
| `secret` alt dizgisi `secretsRedacted` etiketini siler | Tam ad eşlemesi. Alt dizgi yok |
| `shipping` reddi adresi keser | `shipping` zaten reddediliyor. Yeni anahtar `shipping` değil. `shippingAddress` durur |
| `items` resmi checkout gövdesinde yok | Tam ad `items`. Başka alan kesilmez |
| İkinci denetim dosyası maskesiz | `server/lib/audit.js` bu turda değişmez |
| İç içe gizli değer | Bu turda taranmaz |
| Gerçek denetim dosyasına test yazısı | Test `logAudit` çağırmaz |

## Geri alma

M01: `coreAudit.js` içindeki maske fonksiyonu ve `logAudit` içindeki çağrı silinir. Eski denetim satırları durur. Yeni satırlar maskeli yazılmışsa dosyada kalır. Geri alma onları açmaz.

M02: Eklenen beş anahtar koşuldan çıkar. `part8Foundation` içindeki yeni beklentiler silinir. `rejectClientTotals({ total: 1 })` durur.

Satış kilidi, PR #529, dal ve HEAD bu işte değişmez.
