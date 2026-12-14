# Buzzard ana görev defteri

Digital Human bu defterde yok. 11 Aralık 2026, 09:10 Europe/Berlin.

## BİTTİ

- Ürün doğrulama, kategori filtresi, EAN/GTIN/MPN tekilliği, Almanca arama, admin araması ve telefon CSS seçici sözleşmesi. Donduruldu.
- Dört sayfanın 480 piksel yapı sözleşmesi. Sahte `layout-phone-safe` eklenmedi.
  - Ana sayfa: `.home-page` genişliği ve `.home-category-grid` iki esnek sütun. Arama `min-width: 0`.
  - `ProductList.tsx`: ızgara `minmax(0, 1fr)`, kart `min-width: 0`.
  - `app/products/page.tsx`: yerleşim tek sütun `minmax(0, 1fr)`.
  - Kategori: alt ızgara 200 piksel alt sınırdan çıktı, tek esnek sütun.
- `visualComplete` kodda false. Bu alan tarayıcıyı ölçmez; görsel sonuç aşağıdaki tarayıcı kaydıdır. `phonePageContract.test.mjs`: 5 geçti, 0 kaldı. `phoneLayoutContract.test.mjs`: 1 geçti, 0 kaldı. Sahte `layout-phone-safe` eklenmedi.

- Dört sayfanın tarayıcı görsel kontrolü. Chrome headless, 320, 375, 390, 430 ve 480 piksel. Fiziksel telefon yok. Ekran görüntüleri `/tmp/phone-visual/after/`. Belge yatay taşması dört sayfada da 0.
  - Ana sayfa: BİTTİ. Menü linkleri satır kırar, yükseklik en az 44 piksel. `HELP & CONTACT` 320–430 pikselde ikinci satırda tam görünür; 480 pikselde tek satırda sığar. Kategori ızgarası iki sütun, kartlar üst üste binmez. Arama açılınca alan ekranın içinde (320 pikselde sağ kenar 253). Hamburger menü kategori listesini açar.
  - `ProductList.tsx`: BİTTİ. İki sütun, kartlar ayrık. 320 pikselde ürün adı ve SKU artık kesilmiyor (`Engine Oil 5W-30 Full Synthetic 5L`, `SKU: BUZ-AUTO-000003`). `ADD TO CART` 320 pikselde 65×63, 375 ve 390 pikselde 48 piksel yükseklik, 430 ve 480 pikselde 33 piksel yükseklik; yazı tam.
  - `app/products/page.tsx`: BİTTİ. Başlık, sonuç sayısı ve sıralama 320 pikselde taşmadan duruyor. Arama alanı açılınca sığıyor.
  - Kategori `/kategorie/automotive/`: BİTTİ. Alt kategori kartları tek sütun. `Scheibenwischer & Glasprodukte` ve `Garagen- & Serviceausrüstung` kesilmeden yazılı. Sayfa yüksekliği 6301 piksel; dikey kaydırma var.
- Düzeltme: `styles/storefront-responsive.css` içindeki 480 piksel kuralı. Menü satırı sarılır ve dokunma yüksekliği 44 piksel olur. Ürün adı üç satıra, SKU normal satır kaydırmaya alınır. Eski kurallar silinmedi.
- Mobil katmanlar, 11 Aralık 2026, 08:46 Europe/Berlin. 320, 375, 390, 430 ve 480 pikselde çerez bandı ile alt menü çakışması 0. Hamburger kabuğu bandın üstünde biter. Menü kapanınca kaydırma geri gelir. Gövde alt boşluğu ölçülen menü ve bant yüksekliğidir. `visualComplete` false.
- Next.js geliştirme rozeti, 11 Aralık 2026, 08:54 Europe/Berlin. `next.config.ts` içinde `devIndicators: false`. Rozet yalnızca `next dev` sıcak yükleyicisindeydi. Beş ölçüde Home tıklanır. Fiziksel telefon yok. `visualComplete` false.
- Stabilizasyon, 11 Aralık 2026, 08:57 Europe/Berlin. Beş ölçü yeniden geçti. Yeni hata yok. Kod değişmedi. `phonePageContract` 5, `phoneLayoutContract` 1 geçti. `visualComplete` false.

## DEVAM EDİYOR

Yok.

## BEKLİYOR

Yok.

## ENGELLİ

- `runPipeline` yazma dalı. `const dryRun = true` duruyor. Bu turda açılmadı.
- `d8-translation-gate`. Model indirilmedi. Sekiz günlük planda tamamlanmamış tek kalem budur. İndirme yasak olduğu için bu turda yapılmadı.
- Supervisor pid 2368076 yok. Yeniden başlatılmadı. Runner pid 2368084, `BUZZARD_SALES_ENABLED=0`.
- Üretim kataloğu, satış, sipariş, ödeme ve dağıtım kapalı.
- 11 Aralık 2026, 09:10 Europe/Berlin. Defter yeniden okundu. Güvenli ve bağımsız tamamlanmamış görev yok. Buzzard kodu değişmedi. `dryRun = true` ve `BUZZARD_SALES_ENABLED=0` duruyor. Runner pid 2368084 yaşıyor. Supervisor yeniden başlatılmadı.
