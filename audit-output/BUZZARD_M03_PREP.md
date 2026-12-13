# M03 hazırlık — müşteri sipariş projeksiyonu

13 Aralık 2026, 21:14 Europe/Berlin. Kod yazılmadı. M01, M02 ve A01–A03 duruyor. M07 kapalı. Satış kilidi `"0"`. Yeni sipariş motoru yok. `orderService` kalır. Commit, push, merge ve deploy yok.

## Mevcut dönüş

`mapOrder`, satır 32–52, sipariş satırının tamamını döner:

`id`, `checkoutId`, `customerId`, `orderType`, `status`, `paymentStatus`, `fulfillmentStatus`, `currency`, `subtotal`, `shipping`, `tax`, `discount`, `total`, `items`, `metadata`, `createdAt`, `isCommercial`.

Yazılan kalemler, satır 74–82: `productId`, `variantId`, `sku`, `title`, `quantity`, `priceSnapshot`, `lineTotal`. Bu yazımda `supplierCost`, `supplierId` ve `margin` yoktur.

Yazılan `metadata`, satır 107–112: `dryRun`, `paymentReference`, `realMoneyMovement`, `supplierOrderSubmitted`.

`getOrder`, satır 118–134, yetki kontrolünden sonra aynı `mapOrder` sonucunu döner.

## Sızıntı

Müşteri okuması `GET /api/commerce/orders/:id` (`commerceCorePlugin.js` satır 268–271) `metadata` nesnesini olduğu gibi verir. İçinde ödeme referansı ve `supplierOrderSubmitted` vardır. Tedarikçi maliyeti bu satırda ayrı kolon değildir. Kalemde de yoktur. Alan yoksa uydurulmaz.

Hesap köprüsü `customerOrderBridge.mapCommerceOrder` metadata nesnesini dışarı vermez. `dryRun` ve `realMoneyMovement` değerlerini ayrı alan yapar. Kalemleri geçirir. Bu köprü M03’te değişmez.

Checkout tamamlama `createOrderFromCheckout` sonucunu, yani tam `mapOrder` gövdesini döner. Bildirim `order.metadata.dryRun` okur. Bu yanıt M03’te daraltılmaz. Bildirim metadata’sız kalırsa kuru çalışma bayrağı yanlış olur.

## Yetki

`getOrder`, `assertCustomerResourceAccess` kullanır. Siparişte `customer_id` varsa ve istekteki kimlik uyuşmazsa 403 döner. Bu kontrol durur. Sorgu parametresi kimlik kanıtı sayılmaz ve bu maddede oturum sistemine çevrilmez.

`customer_id` boşsa mevcut kontrol siparişi geri verir. M03 bu kuralı değiştirmez. Yine de başarı dönüşünden `metadata` çıkar.

Yönetici özeti sipariş gövdesi döndürmez. `mapOrder` tam kalır. Yönetici okuması metadata’yı tutar.

## Sözleşme ve arayüz

Başarı sayfası `CheckoutSuccess` yalnızca `id`, `total`, `orderType` ve `status` okur. `CommerceOrder.metadata` isteğe bağlıdır. Metadata’nın `getOrder` yanıtından çıkması bu sayfayı bozmaz.

Hesap ekranı `/api/account/orders` kullanır. Alanları `orderNumber`, `status`, `lines`, `subtotal`, `shipping`, `vatAmount`, `total` ve takip bilgisidir. Bu uç köprüden gelir. M03 onu değiştirmez.

`paymentStatus`, tutarlar ve kalemler müşteri sözleşmesinde kalır. Bunlar iç maliyet değildir.

## Uygulama, onaydan sonra

Dosya: `server/lib/commerce/orderService.js`.

`mapOrder` aynı kalır. Yanına müşteri projeksiyonu yazılır. O, `mapOrder` sonucunu kopyalar ve `metadata` anahtarını koymaz. Başka alan silinmez. Kaleme tedarikçi maliyeti eklenmez.

`getOrder` başarıda bu projeksiyonu döner. 404 ve 403 kolları aynı kalır.

Dokunulmaz: `coreAudit.js`, `commerceValidation.js`, `audit.js`, `seoMarketingPlugin.js`, `goLiveApproval.js`, `checkoutService.js`, `customerOrderBridge.js`, `render.yaml`, M01/M02 testleri, A01–A03 testleri.

## Test

Yeni dosya: `server/__tests__/m03CustomerProjection.test.mjs`. Gerçek `audit-log.json` yazılmaz.

- `getOrder` yanıtında `metadata` yoktur.
- `mapOrder` aynı satırda `metadata` tutar.
- `total` kayıtlı sunucu toplamıdır.
- Kalemde `supplierCost`, `supplierId` ve `margin` yoktur.
- Başka müşteri 403 alır.
- Satış kilidi `"0"` kalır.

## Geri alma

`getOrder` yine `mapOrder(row)` döner. Projeksiyon fonksiyonu ve yeni test silinir. `mapOrder` gövdesi bu maddede değişmediği için ayrıca geri alınmaz.

## Kapalı

M07 açılmaz. Yeni sipariş motoru yazılmaz. Checkout tamamlama gövdesi ve hesap köprüsü bu maddenin dışında kalır.
