# 62 MERGE_REVIEW dosyasının ayrıntılı denetimi

13 Aralık 2026, 20:26 Europe/Berlin. Yalnızca okuma. Dosya silinmedi, taşınmadı, yeniden adlandırılmadı. Kod birleştirilmedi. Commit, push, PR, merge, deploy ve canlı veritabanı yok.

Önceki 1.922 karar duruyor. Bu rapor o kararların yerine geçmez. 62 dosya `BİRLEŞTİR` olarak kalır. Buradaki A–F sınıfı ek incelemedir. `INTEGRATION_CANDIDATE` onay değildir. `REDDET` edilmiş 10 dosyanın kararı değişmedi.

## 1. Güvenlik kontrolü

| Alan | Bu tur | Önceki denetim |
|---|---|---|
| Dal | `cursor/internal-software-completion-c293` | Aynı |
| HEAD | `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194` | Aynı. 13 Aralık 2026, 02:31 Europe/Berlin |
| İzlenen yerel dosya | 12 | Aynı 12 dosya |
| İzlenmeyen kaynak | 3 | Aynı 3 dosya |
| PR | [#529](https://github.com/Buzzard-de/Buzzard/pull/529) açık. Taban `cursor/b2b-supplier-discovery-c293` | Aynı |
| Satış kilidi | `render.yaml` satır 118 ve 233, `BUZZARD_SALES_ENABLED` = `"0"` | Aynı |

Fark yok. İzlenen 12 dosya: `app/layout.tsx`, `components/ai/AiChatWidget.tsx`, `e2e/gap-closure.spec.ts`, `playwright.config.ts`, `server/__tests__/csrf.test.mjs`, `server/lib/controlCenter.js`, `server/lib/csrf.js`, `server/lib/globalAuthMiddleware.js`, `server/lib/security/securityAudit.js`, `server/lib/security/securityReadiness.js`, `server/server.js`, `styles/storefront-responsive.css`.

Korunan 3 kaynak: `docs/software-completion/BUZZARD_MASTER_FINAL_CHECKLIST.md`, `e2e/account-shell.spec.ts`, `server/__tests__/humanApproval.test.mjs`.

## 2. Kapsam

62 dosyanın 62'si okundu. Kaynak blob'lar `HUMAN_APPROVAL_1922_COMPLETE_LIST.csv` içindeki hash'lerdir. Toplam 6.657 satır.

| Kaynak dal | Dosya |
|---|---:|
| `origin/cursor/buzzard-master-final-c293` | 30 |
| `origin/cursor/ai-orchestrator-foundation-c293` | 19 |
| `origin/main` | 13 |

Aktif karşılık bu daldadır:

- Ticaret: `server/lib/commerce/` (21 dosya). Sipariş `orderService.js`, vergi `taxProvider.js`, para yuvarlama `commerceValidation.js`, ödeme kapısı `paymentService.js` ve `commerceGuards.js`, tedarikçi gönderimi `orderService.submitSupplierOrder` (kilitli).
- Lojistik: `server/lib/logistics/shippingConnectorRegistry.js` (teklif, etiket, takip). Ayrıca `server/lib/logisticsFulfillment.js`, `server/lib/fulfillmentPipeline.js`, `server/lib/returnsRma.js`, `server/lib/customsAi.js`.

`server/lib/fulfillment/persistentStore.js` bu dalda yok. Kontrol kulesinin kalıcı yazması bu dosyayı arar ve bulamazsa bellekte kalır.

İkinci mimari kurulmadı. `lib/order-engine`, `lib/market-engine`, `lib/fulfillment-control-tower` ve `lib/trade-route-fulfillment` aktif ağaca alınmadı.

## 3. Sınıf özeti

| Sınıf | Anlam | Dosya |
|---|---|---:|
| A | Aktif sistemle aynı iş | 4 |
| B | Aktif sistemi iyileştirebilecek parça | 6 |
| C | Eksik işi tamamlayabilecek parça | 11 |
| D | Güvenlik veya mimari risk | 24 |
| E | Kullanılmaması gereken | 3 |
| F | Karar için ek inceleme | 14 |
| Toplam | | 62 |

## 4. Aktif sistemle fark

Aktif `orderService.transitionOrderStatus` ödenmiş, sevk ve iade durumlarına ancak `BUZZARD_PAYMENT_LIVE`, `BUZZARD_FULFILLMENT_LIVE` veya `BUZZARD_REFUND_LIVE` açıksa geçer. Satış kapalıyken bu geçişler `PAYMENT_NOT_LIVE`, `FULFILLMENT_NOT_LIVE` veya `REFUND_NOT_LIVE` döner. `cancelOrder` para görmüş siparişte iade yazmaz.

İkinci yığındaki `createOrder` bunu yapmaz. Aynı fonksiyon içinde `authorizePayment` ve `capturePayment` çağırır, durumu `PAID` ve `CONFIRMED` yapar, sonra `prepareSupplierOrders` ile tedarikçi siparişi hazırlar. Bu iki ödeme fonksiyonu `lib/order-engine/payment.ts` içindedir. O dosya 62'nin içinde değildir. Kararı `REDDET` olarak durur. `lib/order-engine/index.ts` onu yeniden dışa aktarır.

Aktif `taxProvider` bilinmeyen ülke oranını keser ve `chargeable: false` taşır. `lib/market-engine/vat.ts` kendi reverse-charge kurallarını uygular ve dosya bunun hukuki veri olmadığını yazar. `lib/customs-fulfillment-gate/precheck.ts` gümrük vergisini yüzde 5, vergiyi yüzde 19 olarak sabitler. `productCustoms.ts` gümrük kıymetine satır brütünü yazar. `carrierSelection.ts` 5,49 ile 19,99 arasında sabit taşıyıcı fiyatı tutar ve etiket basmaz. `shippingQuote.ts` ağırlık ve posta kodunu fiyat hesabına sokmaz ve sonucu her zaman `ok: true` döndürür. `trackingAttach.ts` numara varsa gerçek etiket olmadan `LABEL_CREATED` olayı yazar.

Aktif para yuvarlama `Math.round(n * 100) / 100` şeklindedir. `lib/market-engine/money.ts` kuruş tamsayısı kullanır. Bu, B sınıfındaki tek net para iyileştirmesidir. Vergi hesabının yerine geçmez.

## 5. Dosya dosya

Commit değerleri kayıtlı 12 karakterlik ön eklerdir. Sınıf, birleştirme emri değildir.

### Gümrük kapısı — 5 dosya

Kaynak dal: `origin/cursor/buzzard-master-final-c293`. Commit ön eki: `b059cee30142`.

| Dosya | Satır | İş | Karşılık | Sınıf | Gerekçe |
|---|---:|---|---|---|---|
| `lib/customs-fulfillment-gate/precheck.ts` | 138 | `runCustomsPrecheck`, `assessLine`, `decideFromLines` | `customsAi.assessCustoms` ipucu verir. Bu dosya tutma kararı ve sabit oran üretir | D | AB içi rotada gümrük yok der. Diğer rotada yüzde 5 vergi ve yüzde 19 vergi uydurur |
| `lib/customs-fulfillment-gate/productCustoms.ts` | 35 | `loadProductCustomsSnapshot` | Ürün gümrük alanı | D | HS kodunu uydurmaz. Gümrük kıymetine `lineGross` yazar |
| `lib/customs-fulfillment-gate/types.ts` | 29 | `CustomsDecision` ve satır tipleri | Yok | F | Tip. Davranış taşımaz |
| `lib/customs-fulfillment-gate/index.ts` | 8 | Dışa aktarma | Yok | F | Fıçı dosya |
| `lib/customs-fulfillment-gate/customsFulfillmentGate.test.ts` | 110 | Vitest | Yok | F | İkinci yığının testi. Aktif sistemin kanıtı değil |

### Kontrol kulesi — 13 dosya

Kaynak dal: `origin/cursor/buzzard-master-final-c293`.

| Dosya | Commit | Satır | İş | Sınıf | Gerekçe |
|---|---|---:|---|---|---|
| `admin.ts` | `13bc61a83a7a` | 103 | Pano, satır, operasyon durumu yazma | D | `supplier-engine` ağına bağlı. İkinci operasyon panosu |
| `aggregator.ts` | `7a8ef60cf1d0` | 222 | Sipariş, stok, sevkiyat ve takip görünümü | D | `order-engine`, `inventory-engine`, `supplier-engine`, `returns-engine` import eder |
| `checks.ts` | `13bc61a83a7a` | 172 | `runFulfillmentChecks`, takip indeksi | D | Aynı ikinci motorlara bağlı. Yinelenen takip fikri ayrıca durur |
| `reconcile.ts` | `13bc61a83a7a` | 163 | `runFulfillmentReconciliation` | D | İkinci yığını tarar ve olay yazar |
| `persistence.ts` | `13bc61a83a7a` | 208 | Anlık görüntü, olay, koşu kaydı | D | `persistentStore.js` bu dalda yok. Yazma yolu duruyor |
| `serverEntry.ts` | `13bc61a83a7a` | 16 | Sunucu girişi | D | Tedarikçi ağıyla kuleyi açar |
| `index.ts` | `13bc61a83a7a` | 36 | Dışa aktarma | D | Kulenin tamamını dışarı verir |
| `matrix.ts` | `13bc61a83a7a` | 82 | `evaluateStateCompatibilityMatrix` | C | Yalnızca kendi tiplerini kullanır. Durum çelişkisi kontrolü aktif lojistikte yok |
| `incidents.ts` | `13bc61a83a7a` | 136 | Parmak izi, onay, çözüm | C | Aktif sevkiyat kaydında olay yaşam döngüsü yok. Kalıcı depoya bağlanırsa D olur |
| `analytics.ts` | `13bc61a83a7a` | 31 | Bellek sayaçları | C | Sipariş yazmaz. Tek başına ölçü tamponu |
| `audit.ts` | `13bc61a83a7a` | 25 | Bellek denetim listesi | C | Aktif ticarette `auditCommerceAction` var. Bu liste kuleye özel ve bellekte |
| `types.ts` | `13bc61a83a7a` | 160 | Seviye, olay, iade ve tedarikçi tipleri | F | İkinci şema. Davranış yok |
| `fulfillmentControlTower.test.ts` | `7a8ef60cf1d0` | 319 | Vitest | F | İkinci yığının testi |

Aktif karşılık: `shippingConnectorRegistry` teklif, etiket ve takip verir. `fulfillmentPipeline` satırları tedarikçiye böler ve `submitSupplierOrder` satış kilidine bağlıdır. Kule bu fonksiyonların yerine geçmez.

### Pazar motoru — 14 dosya

`countryCode.ts` dalı `origin/cursor/buzzard-master-final-c293`, commit `4fac6aad1fdf`. Diğer 13 dosya `origin/main`.

| Dosya | Commit | Satır | İş | Sınıf | Gerekçe |
|---|---|---:|---|---|---|
| `index.ts` | `1631e638df05` | 75 | Fıçı | E | `REDDET` olan `./payment` modülünü dışa aktarır |
| `admin.ts` | `1063c54feb28` | 31 | Ülke panosu | D | `getMarketPaymentCapabilities` için `REDDET` dosyasını import eder |
| `registry.ts` | `1063c54feb28` | 185 | 35 pazar, AB kümesi, ödeme bölgesi | D | İkinci pazar kaydı. Ödeme bölgesi taşır |
| `vat.ts` | `1063c54feb28` | 109 | `getVatContext` | D | Placeholder vergi kuralı. Aktif `taxProvider` bilinmeyen oranı keser |
| `price.ts` | `1631e638df05` | 87 | `calculateDisplayPrice` | D | Bu placeholder KDV ile ikinci fiyat hesabı |
| `money.ts` | `1631e638df05` | 78 | Kuruş tamsayısı, `roundMoney`, biçim | B | Aktif yuvarlama kayan nokta. Bu dosya tahsilat yapmaz |
| `countryCode.ts` | `4fac6aad1fdf` | 15 | `normalizeCountryCode` | A | İki harf ülke kodu. `targetCountry.ts` aynı işi tekrarlar |
| `marketplace.ts` | `1631e638df05` | 25 | Pazar yeri listesi | A | Canlı bağ değil. Yetenek listesi |
| `shipping.ts` | `1631e638df05` | 29 | Bölge etiketi | C | Dosya bunun fiyat olmadığını yazar. Aktif `shippingProvider` fiyatlar |
| `supplier.ts` | `1631e638df05` | 26 | Bölge tercihi | C | Tedarikçi seçmez ve sipariş göndermez |
| `availability.ts` | `1631e638df05` | 49 | `isProductAvailableInMarket` | C | Pazar uygunluğu. Aktif stok kapısından ayrı ve henüz kural değil |
| `context.tsx` | `1631e638df05` | 49 | `BuzzardMarketProvider` | F | İstemciye `paymentRegion` verir. Tahsilat yok. Mevcut `useMarket` yanında ikinci bağlam |
| `types.ts` | `1631e638df05` | 147 | Pazar ve `paymentEnabled` tipleri | F | Tip. Ödeme bayrağı taşır |
| `marketEngine.test.ts` | `1063c54feb28` | 261 | Vitest | F | Ödeme kelimesi geçen ikinci yığın testi |

### Sipariş motoru — 19 dosya

Kaynak dal: `origin/cursor/ai-orchestrator-foundation-c293`.

| Dosya | Commit | Satır | İş | Sınıf | Gerekçe |
|---|---|---:|---|---|---|
| `createOrder.ts` | `4fac6aad1fdf` | 355 | Sipariş, rezervasyon, ödeme, rota, tedarikçi | E | `authorizePayment` ve `capturePayment` çağırır. Satış kilidini sormaz. Sonra tedarikçi siparişi hazırlar |
| `index.ts` | `fb38d057e62a` | 77 | Fıçı | E | `REDDET` `payment.ts` içinden authorize ve capture dışa aktarır |
| `cancelOrder.ts` | `fb38d057e62a` | 58 | İptal ve rezervasyon bırakma | D | `PAID` dahil iptal eder. Aktif kod para görmüş siparişte `REFUND_NOT_LIVE` der ve iade yazmaz |
| `status.ts` | `fb38d057e62a` | 51 | Geçiş tablosu, `mapPaymentToOrderStatus` | D | `AUTHORIZED` ve `CAPTURED` durumunu canlı ödeme kapısı olmadan `PAID` yapar |
| `fulfillment.ts` | `b833965d5ada` | 116 | `prepareSupplierOrders` | D | `createSupplierOrder` çağırır. `dryRun: true` yazar. Yine de ikinci tedarikçi yolu |
| `pricing.ts` | `fb38d057e62a` | 125 | Fiyat anlık görüntüsü, sipariş toplamı | D | `paymentFee` ve `refundCostReserve` taşır. `pricing-engine` bu dalda bağlı değil |
| `registry.ts` | `fb38d057e62a` | 89 | Bellek sipariş deposu, varsayılan ödeme sağlayıcısı | D | `commerce_orders` yanında ikinci sipariş kaydı |
| `types.ts` | `b059cee30142` | 388 | Sipariş, ödeme, iade tipleri | D | İkinci sipariş şeması. `PaymentRecord` içerir |
| `security.ts` | `fb38d057e62a` | 64 | İstemci alan reddi, müşteri erişimi | B | Maliyet, marj, ödeme durumu ve tedarikçi alanını istemciye yazdırmaz |
| `audit.ts` | `fb38d057e62a` | 57 | Denetim ve gizli alan maskesi | B | Aktif denetim var. Bu dosya anahtar ve kart alanını `[REDACTED]` yapar. Bellekte kalır |
| `customerView.ts` | `b059cee30142` | 37 | Müşteri görünümü | B | Tedarikçi maliyeti ve iç durumu dışarı vermez |
| `validation.ts` | `fb38d057e62a` | 53 | `validateCreateOrderInput` | B | Aktif doğrulama miktar, fiyat ve adresi tutar. Bu dosya pazar kimliği ekler |
| `events.ts` | `fb38d057e62a` | 27 | `emitOrderEvent`, `getOrderEvents`, `hasOrderEvent` | C | Aktif sipariş servisinde bu olay akışı yok. Bellek listesi, en fazla 2.000 kayıt |
| `returns.ts` | `fb38d057e62a` | 36 | İade durumu iskeleti | C | Tutarlar 0 kalır. `REDDET` müşteri iade hesabı değildir. `returnsRma.processRefund` ile birleşmez |
| `admin.ts` | `b059cee30142` | 36 | Yönetici satırı | A | Ödeme durumunu gösterir, tahsilat yapmaz. Aktif sipariş okumasıyla aynı iş |
| `reservation.ts` | `fb38d057e62a` | 64 | Rezervasyon ve geri alma | F | `@/lib/inventory-engine` bu dalda yok. Fikir durur, bağ kanıtı yok |
| `supplier.ts` | `8dc9058803df` | 86 | `selectSupplierForOrderItem` | F | `@/lib/product-engine` bu dalda yok. Gönderim değil, seçim |
| `test-fixtures.ts` | `fb38d057e62a` | 84 | Test verisi | F | Üretim kodu değil |
| `orderEngine.test.ts` | `b059cee30142` | 304 | Vitest | F | Ödeme ve tedarikçi kelimesi geçen ikinci yığın testi |

### Ticaret rotası — 11 dosya

Kaynak dal: `origin/cursor/buzzard-master-final-c293`.

| Dosya | Commit | Satır | İş | Sınıf | Gerekçe |
|---|---|---:|---|---|---|
| `orchestrator.ts` | `4fac6aad1fdf` | 293 | Ülke, menşe, gümrük, fiyat, taşıyıcı | D | İkinci sevkiyat orkestratörü. Satış kilidi yok. `createOrder` bunu çağırır |
| `index.ts` | `b059cee30142` | 32 | Fıçı | D | Bu boru hattının tamamını dışarı verir |
| `carrierSelection.ts` | `4fac6aad1fdf` | 194 | `selectCarrier` | D | Etiket basmaz. DHL, DPD, GLS ve UPS için sabit taban fiyat tutar |
| `shippingQuote.ts` | `b059cee30142` | 45 | `quoteShipping` | D | Aktif `shippingProvider` değil. Ağırlığı yok sayar. Her zaman `ok: true` |
| `trackingAttach.ts` | `b059cee30142` | 57 | `attachTrackingToOrder` | D | Numarasız takibi reddeder. Numara varsa etiket olmadan `LABEL_CREATED` yazar |
| `targetCountry.ts` | `4fac6aad1fdf` | 90 | `resolveTargetCountry` | B | Pazar ülkesi ile teslimat ülkesi sessizce uyuşmazsa kabul etmez |
| `fulfillmentOrigin.ts` | `4fac6aad1fdf` | 93 | `resolveFulfillmentOrigin` | C | Menşe bilinmiyorsa DE yazmaz |
| `tradeRoute.ts` | `b059cee30142` | 69 | `classifyTradeRoute` | C | Aynı ülke, AB içi ve ihracat ayrımı. Sevkiyat oluşturmaz |
| `idempotency.ts` | `b059cee30142` | 26 | Bellek önbelleği | A | Aktif `commerce/idempotency.js` asıl anahtarı tutar. Bu dosya ikinci bellek haritası |
| `types.ts` | `4fac6aad1fdf` | 165 | Rota tipleri | F | Tip |
| `tradeRouteFulfillment.test.ts` | `b059cee30142` | 327 | Vitest | F | İkinci yığının testi |

## 6. Yinelenen fonksiyonlar

Bunlar aktif kodda karşılığı olan işlerdir. Yan yana ikinci kopya açılmaz.

| İkinci dosya | Aktif karşılık |
|---|---|
| `createOrder` | `orderService.createOrderFromCheckout` |
| `cancelOrder` | `orderService.cancelOrder` |
| `status` geçişleri | `orderService.transitionOrderStatus` |
| `registry` sipariş kaydı | `commerce_orders` |
| `pricing.calculateOrderTotals` | `commerceValidation.computeOrderTotals` |
| `money.roundMoney` | `commerceValidation.roundMoney` |
| `vat.getVatContext` | `taxProvider.calculateTax` |
| `price.calculateDisplayPrice` | `pricingIntegration.quotePrice` |
| `shippingQuote` | `shippingProvider.calculateShipping` ve `shippingConnectorRegistry.quote` |
| `prepareSupplierOrders` | `orderService.submitSupplierOrder` ve `fulfillmentPipeline.submitSupplierOrder` |
| `returns` iskeleti | `returnsRma` ve `logisticsFulfillment.createReturn` |
| `idempotency` bellek haritası | `commerce/idempotency.js` |
| `countryCode` | `targetCountry` içinde tekrar |
| Kontrol kulesi panosu | `logisticsFulfillment` ve `fulfillmentPipeline` |

## 7. Gerçekten yeni olan parçalar

Aktif dosyalarda aynı fonksiyon yok. Bunlar da otomatik alınmaz.

- Kuruş tamsayısıyla toplama ve çarpma (`money.ts`).
- İstemcinin maliyet, marj ve ödeme durumu yazmasını reddetmek (`security.ts`).
- Denetim metninde anahtar ve kart alanını maskelemek (`audit.ts`).
- Müşteri görünümünden tedarikçi maliyetini çıkarmak (`customerView.ts`).
- Teslimat ülkesi ile pazar ülkesinin sessiz uyuşmazlığını reddetmek (`targetCountry.ts`).
- Bilinmeyen menşeyi DE yapmak yerine durdurmak (`fulfillmentOrigin.ts`).
- Rota sınıfı: aynı ülke, AB içi, AB dışı (`tradeRoute.ts`).
- Durum çelişki matrisi (`matrix.ts`).
- Olay parmak izi (`incidents.ts`).
- İade durumunda tutar üretmeyen iskelet (`returns.ts`).
- Sipariş olay listesi (`events.ts`).

`createOrder`, ödeme dışa aktarımı, sabit gümrük oranı, sabit taşıyıcı fiyatı ve uydurma `LABEL_CREATED` bu listeye girmez.

## 8. Güvenlik riskleri

1. `createOrder.ts` ve `lib/order-engine/index.ts` reddedilmiş ödeme dosyasını çalıştırır veya dışarı verir. Satış kilidini sormazlar.
2. `lib/market-engine/index.ts` ve `admin.ts` reddedilmiş `lib/market-engine/payment.ts` dosyasına bağlıdır.
3. `cancelOrder.ts` para görmüş siparişi, aktif `REFUND_NOT_LIVE` kapısı olmadan iptal eder.
4. `status.ts` tahsilatı siparişin `PAID` durumuna bağlar.
5. `fulfillment.ts` tedarikçi sipariş fonksiyonunu çağırır.
6. `vat.ts`, `price.ts` ve `precheck.ts` canlı vergi ve gümrük oranı üretir. Aktif vergi sağlayıcısı bunu chargeable saymaz.
7. `productCustoms.ts` gümrük kıymetini satır brütüne eşitler.
8. `carrierSelection.ts` ikinci fiyat listesidir.
9. `trackingAttach.ts` etiket oluşmuş gibi olay yazar.
10. `registry.ts` ve `persistence.ts` aktif sipariş ve sevkiyat deposunun yanında ikinci kayıt tutar.
11. On `REDDET` dosyası durur: `gizli/` beş dosya, iki `payment.ts`, `customerRefundEngine.js`, `paymentSandbox.js`, `officialPaymentIngress.js`.

## 9. Önerilen entegrasyon adayları

İnsan kararı olmadan kopyalanmaz. Aday, onay değildir.

| Aday | Koşul |
|---|---|
| `money.ts` kuruş hesabı | `commerceValidation.roundMoney` ile tek yerde karşılaştırılır. Vergi dosyasına bağlanmaz |
| `security.ts` alan listesi | Mevcut `rejectClientTotals` yanına ek kural olarak bakılır. Sipariş motoru açılmaz |
| `customerView.ts` alan ayıklama | Mevcut sipariş okumasında hangi alanın müşteriye gittiği kontrol edilir |
| `order-engine/audit.ts` maskeleme | Mevcut ticaret denetimine anahtar maskesi olarak bakılır. Bellek listesi taşınmaz |
| `targetCountry.ts` uyuşmazlık reddi | Mevcut checkout ülke alanına kural olarak bakılır |
| `matrix.ts` | Ticaret durum adlarıyla yeniden yazılırsa bakılır. Dosya olduğu gibi import edilmez |

`returns.ts` ancak tutarlar 0 kalırsa ve `processRefund` çağrılmazsa iskelet olarak okunur. Entegrasyon adayı değildir.

## 10. İnsan kararı

Aşağıdakiler bu turda kararlaştırılmadı.

- Kuruş hesabı aktif yuvarlamanın yerine geçecek mi.
- Placeholder KDV hiç gösterilecek mi.
- Gümrük kıymeti satır brütü olabilir mi.
- Kontrol kulesindeki takip çakışması, `fulfillmentPipeline` üzerine yeniden mi yazılacak.
- `BİRLEŞTİR` kararı duruyor. A–F sınıfı onu değiştirmez.
- 17 `INTEGRATION_CANDIDATE` dosyası bu 62'nin dışında ve onaylı değil.
- 10 `REDDET` dosyası reddedilmiş kalır.

## 11. Sonra test edilmesi gerekenler

Bu turda test çalıştırılmadı. İkinci yığının vitest dosyaları aktif sistemin geçtiği anlamına gelmez.

- Satış `0` iken ödenmiş siparişin `PAYMENT_NOT_LIVE` ve ücretli iptalin `REFUND_NOT_LIVE` dönmesi.
- Bilinmeyen ülke vergisinin `taxProvider` içinde kesilmesi.
- Tedarikçi siparişinin `supplier_order_blocked` kalması.
- Müşteri sipariş yanıtında tedarikçi maliyeti olup olmadığı.
- Takip numarasız kaydın etiket oluşmuş görünmemesi.

## 12. Sonuç

62 dosyanın 62'si incelendi. Önceki `BİRLEŞTİR` kararı duruyor. Bu turda değişen insan kararı: 0.

| Sonuç | Sayı |
|---|---:|
| Aynı iş | 4 |
| İyileştirme parçası | 6 |
| Eksik iş parçası | 11 |
| Risk | 24 |
| Kullanılmamalı | 3 |
| Ek inceleme | 14 |

Kullanılmaması gereken üç dosya `lib/order-engine/createOrder.ts`, `lib/order-engine/index.ts` ve `lib/market-engine/index.ts` dosyalarıdır. Üçü de reddedilmiş ödeme koduna bağlıdır.

İkinci ticaret veya lojistik sistemi açılmadı. Aktif yol `server/lib/commerce` ve `server/lib/logistics` olarak kalır. Satış kilidi `0`.
