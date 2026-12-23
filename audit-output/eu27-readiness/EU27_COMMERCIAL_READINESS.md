# AB-27 ticari hazırlık raporu

Tarih: 19 Aralık 2026, 16:40 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Gerçek maliyet yoksa kâr uydurulmadı. Buzzard fiyat kuralları korundu.

## Fiyat kuralları

| Kural | Değer | Kaynak |
| --- | --- | --- |
| Varsayılan markup | %38 | `server/lib/pricing.js` |
| Minimum marj | %12 | `server/lib/pricing.js` |
| Net kâr eşiği | €0,50 altı REJECT | `docs/BUZZARD_INTELLIGENCE.md` |
| Eksik kritik veri | REVIEW/HOLD | aynı belge |

Bu kurallar satış fiyatı hesabı için eşiktir. Alış fiyatı yokken satış fiyatı yazılmaz.

## Hesap için gereken gerçek veriler

Her ülke ve ürün için şu kalemler gerekir:

1. Ürün alış maliyeti
2. Kargo
3. Ödeme komisyonu
4. Marketplace komisyonu
5. Vergi
6. İade rezervi
7. Diğer zorunlu maliyetler
8. Tahmini net kâr

Bu turda hiçbir ülke için 1–7 birlikte doğrulanmadı. Bu yüzden 8 hesaplanmadı.

## Ülke ticari tablosu

| Kod | Ülke | Alış | Kargo maliyeti | Ödeme komisyonu | Marketplace komisyonu | Vergi tahsilatı | İade rezervi | Net kâr | Ticari durum |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DE | Almanya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| FR | Fransa | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| IT | İtalya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| ES | İspanya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| NL | Hollanda | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| BE | Belçika | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| LU | Lüksemburg | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| AT | Avusturya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| PL | Polonya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| CZ | Çekya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| SK | Slovakya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| HU | Macaristan | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| SI | Slovenya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| HR | Hırvatistan | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| RO | Romanya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| BG | Bulgaristan | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| GR | Yunanistan | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| CY | Kıbrıs | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| MT | Malta | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| DK | Danimarka | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| SE | İsveç | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| FI | Finlandiya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| EE | Estonya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| LV | Letonya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| LT | Litvanya | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| IE | İrlanda | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |
| PT | Portekiz | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | Kapalı | UNKNOWN | UNKNOWN | Kanıt eksik |

## Almanya için görülen ama kullanılmayan fiyatlar

NAP CAK10690 kamu sayfasında brüt perakende fiyat görüldü. Bu Buzzard alış fiyatı değildir. Net B2B fiyat `UNKNOWN` kaldığı için markup uygulanmadı ve kâr yazılmadı.

NAP Almanya iş müşterisi kargo tarifesi önceki keşifte okundu. Dropshipping siparişine uygulanacağı yazılı teyit yok. Bu yüzden kargo maliyeti `UNKNOWN` bırakıldı.

Vitrin kargo ücretleri müşteriden alınan tutar adayıdır. Tedarikçi kargo maliyeti değildir. DEFAULT 7.99 veya DE 4.99 kâr hesabına maliyet olarak konmadı.

## Vergi

Your Europe standart oranları ülke dosyalarında yazılıdır. Standart oran, otomotiv parçasının uygulanacak oranı değildir. İndirimli oran `UNKNOWN`.

Buzzard vergi hesabı kuru çalışır ve tahsil edilemez. OSS kaydı `UNKNOWN`. Vergi tutarı kâr hesabına konmadı.

RO, SK ve EE vitrin oranları resmi standart oranla uyuşmaz. Bu sapma düzeltilmeden o ülkelerde vitrin vergi gösterimi ticari kullanıma alınamaz.

## Para birimi

Euro alanı: AT, BE, BG, HR, CY, EE, FI, FR, DE, GR, IE, IT, LV, LT, LU, MT, NL, PT, SK, SI, ES. Kaynak: AB euro sayfası, son güncelleme 12 Ocak 2026.

Euro dışı: CZ, HU, PL, RO, SE, DK.

Buzzard BG kaydı hâlâ BGN’dir. Bu kayıt düzeltilmeden Bulgaristan fiyatı ticari kullanıma alınamaz.

## Rekabet

27 ülkenin hiçbirinde gerçek rakip fiyat taraması yapılmadı. Rekabet fiyatı `UNKNOWN`.

## Satışa açılış

Ticari hazırlık yoktur. Satış kilidi `"0"` kalır. Sipariş verilmedi. Ödeme alınmadı. Satış başlatılmadı.

## Sonuç

27 ülkenin tamamında net kâr `UNKNOWN`. Kârlı ürün önerilmedi. Ticari kanıt eksiği Almanya dahil her ülke için geçerlidir.
