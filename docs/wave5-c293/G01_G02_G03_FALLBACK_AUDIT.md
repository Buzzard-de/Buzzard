# G01 / G02 / G03 fallback denetimi

Tarih: 21 Aralık 2026, Europe/Berlin  
Sonuç: PASS, yerel dry-run  
Canlı stok: hayır

## G01

G03 kaydı varsa kaynak `g03-persistent-inventory`, `persistent: true`, `fallback: false`, `liveStock: false`.

G03 kaydı yoksa kaynak `isolated-product-store` kalır. Wave 5 bu yanıtı şu alanlarla işaretler:

- `fallback: true`
- `persistent: false`
- `liveStock: false`
- `stockKind: isolated-product-snapshot`
- `live: false`
- `stockBuy: BLOCKED`

Fallback, ürün/teklif anlık görüntüsünden dry-run kullanılabilirlik üretebilir. Bu değer canlı stok değildir.

Ürün ve teklif kimliği: G03 yolunda `productId` / SKU / EAN G03 kaydından okunur. Fallback yolunda kimlik ürün kaydından gelir.

## G02

G03 teklifi varsa rezervasyon `g03-persistent-inventory`, `persistent: true`.

G03 yoksa dry-run bellek rezervasyonu `inventory-engine` kaynağında kalır. Bağlantı artık `persistent: false` ve `fallback: true` döner. Mevcut dry-run testleri bu kaynağı beklemeye devam eder; test zayıflatılmadı.

`BUZZARD_FINAL_WAVE_G03_DB` ayarlıysa ve G03 kaydı yoksa bellek fallback kullanılmaz. Sipariş `RESERVATION_FAILED` / `G03_RECORD_REQUIRED` ile reddedilir.

Ticari oluşturma satış kilidi nedeniyle rezervasyondan önce `SALES_DISABLED` döner. Satış açık olsa bile bellek fallback ticari rezervasyon için `FALLBACK_RESERVATION_NOT_COMMERCIAL` ile reddedilir.

## G03

Yeniden çalıştırılan kontroller:

- Eşzamanlı rezervasyon: 24 işçi, stok 10, 10 başarı
- Negatif senkron: `SYNC_PARTIAL`, satılabilir miktar 4 olarak kaldı, negatif stok yazılmadı
- Çift rezervasyon: ikinci deneme `INSUFFICIENT_SALEABLE_STOCK`
- İptal/iade: `releasePersistentStock` sonrası yeniden rezervasyon başarılı
- Tüketim: `consumePersistentStock` başarılı

## Kalan risk

G03 yapılandırılmamış dry-run siparişleri hâlâ bellek rezervasyonu kullanır. Bu yol kalıcı değildir ve ticari sipariş üretmez. Canlı stok doğrulaması yoktur.
