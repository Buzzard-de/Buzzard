# M01 ve M02 nihai denetim

13 Aralık 2026, 20:58 Europe/Berlin. Kod değiştirilmedi. Commit, push, merge ve deploy yok.

Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`. PR #529 bu denetimde değiştirilmedi. `render.yaml` farkı 0 satır. `BUZZARD_SALES_ENABLED` satır 118 ve 233 üzerinde `"0"`.

## Diff

`server/lib/audit.js` farkı 0. `checkoutService.js` farkı 0. Çağrı satır 116: `rejectClientTotals(body.totals || body)`.

`commerceValidation.js`: 7 satır ek, 1 satır değişti. `rejectClientTotals` içindeki koşula beş anahtar eklendi: `paymentStatus`, `supplierCost`, `supplierId`, `margin`, `items`. `subtotal`, `total`, `tax`, `shipping`, `discount` duruyor. Dönüş kodu `client_totals_rejected`.

`coreAudit.js`: 36 satırlık fark. `maskExactSecretKeys` ve `maskAuditFields` eklendi. Küme tam olarak `apiKey` ve `password`. `logAudit` yazmadan önce maskeler. Dışa aktarma `maskAuditFields` içerir. `listAudit` ve `writeLog` yolu aynı dosyadır.

## Kapsam

Onaylanan üretim dosyaları bunlardır. Fiyat, vergi, sipariş, stok ve ödeme kaynak dosyalarında fark yoktur. M03–M13 yok. Yeni motor yok.

Yeni test dosyası `server/__tests__/m01m02Approval.test.mjs`. Başka üretim dosyası bu iki maddeden değişmemiştir.

Çalışma ağacındaki diğer izlenen farklar bu iki maddeden önce de vardı: `app/layout.tsx`, `components/ai/AiChatWidget.tsx`, `e2e/gap-closure.spec.ts`, `playwright.config.ts`, `server/__tests__/csrf.test.mjs`, `server/lib/controlCenter.js`, `server/lib/csrf.js`, `server/lib/globalAuthMiddleware.js`, `server/lib/security/securityAudit.js`, `server/lib/security/securityReadiness.js`, `server/server.js`, `styles/storefront-responsive.css`.

## Test

27 test yeniden çalıştı. 3 dosya, 27 geçti. 0 kaldı.

| Dosya | Sonuç |
|---|---|
| `m01m02Approval.test.mjs` | 4 geçti |
| `part8Foundation.test.mjs` | checkout durum makinesi dahil geçti |
| `commerceCoupon.test.mjs` | geçti |

Checkout kaynağı değişmedi. Satış kapalıyken ticari sipariş testi `sales_disabled` verdi. Onay testi `salesActivated: false` ve `productionSafetyLock: true` yazdı.

## Denetim dosyası

`server/data/audit-log.json`.

Yalnızca M01/M02 testi: önceki ve sonraki SHA-256 `cde3042e7173d08f7bfdb97b9ede5bae55e07667e4b0bed1e192ca0a61ae234c`. Boyut 7227. Değişmedi. Test `logAudit` çağırmaz.

27 testin tamamı dosyayı değiştirdi. Önce boyut 6802, SHA `ff59afa6…`. Sonra boyut 7227, SHA `cde3042e…`. Eklenen kayıtlar `commerce.go_live_approved`. Bunu `part8Foundation` içindeki go-live testi yazar. `auditCommerceAction` mevcut `logAudit` yolunu kullanır. M01 testi yazmaz. Kayıtta `secretsRedacted: true` durur. `apiKey` yoktur.

Bu denetim koşusu da aynı go-live testiyle bir kayıt daha ekledi. Zaman `2026-12-13T19:58:16.081Z`.

## Yan etki

`logAudit` ve `logAuditFromRequest` artık tam `apiKey` ve `password` anahtarını maskeler. Çağıranlar: `orderService.auditCommerceAction`, `pimCorePlugin`, `automationPlugin`, `commerceCorePlugin`, `controlCenterPlugin`, `priceSync`. Bu dosyaların kaynağı değişmedi. `listAudit` okuması aynı.

`rejectClientTotals` yalnızca mevcut checkout doğrulamasından çağrılır. `items` taşıyan gövde artık 400 olur. Resmi istemci `shippingAddress` ve `shippingMethod` gönderir. Onlar kabul testinden geçti. `cartService` bu fonksiyonu çağırmaz.

`body.shipping` reddi bu değişiklikten önce de vardı.

## Açık riskler

1. `server/lib/audit.js` aynı `audit-log.json` dosyasına maskesiz yazar. SEO çağrısı istek gövdesini `newValue` yapar.
2. İç içe `apiKey` ve `password` maskelenmez. Test bunu bilinçli olarak açık bırakır.
3. `Password`, `api_key` ve `APIKEY` tam ad değildir. Maskelenmez.
4. `note` metninin içindeki anahtar dizesi durur.
5. Metadata dizi ise taranmaz.
6. `part8Foundation` go-live testi gerçek denetim dosyasına kayıt ekler. M01 testi eklemez.

## Sonuç

M01 ve M02 onaylanan kapsamdadır. 27 test geçti. M01 testi denetim dosyasını değiştirmedi. Satış kilidi `0`. Checkout çağrısı aynı.

İnsan onayı beklenir. Bu turda commit yok.
