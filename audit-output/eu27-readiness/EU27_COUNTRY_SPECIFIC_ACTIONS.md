# AB-27 ülkeye özgü aksiyonlar

Tarih: 19 Aralık 2026, 16:45 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Ortak P0 işleri her ülkede geçerlidir. Bu dosya yalnızca ülke farkını yazar. Ulusal hukuk ve ürün oranı, resmî kaynakla doğrulanmadığı için kesin kural olarak yazılmadı. Önceki ülke denetiminde ulusal ek cayma, garanti ve ürün güvenliği `UNKNOWN` kaldı.

Ortak aksiyon, 27 ülke için: P0-01 ile P0-15. Ülke dosyası: `audit-output/eu27-readiness/countries/`.

## Zorunlu yazılım sapmaları

Bu dört sapma önceki denetimde dosya ve resmî tablo karşılaştırmasıyla görüldü. Bu turda uygulama dosyasına yazılmadı.

| Ülke | Sapma | Resmî dayanak | Aksiyon | İş |
| --- | --- | --- | --- | --- |
| BG | Pazar para birimi BGN | AB euro sayfası Bulgaristan’ı euro alanı ülkesi listeler. Son güncelleme 12 Ocak 2026. | Onay sonrası kaydı EUR yapmak | P0-13 |
| RO | Vitrin `taxRate` 0.19 | Your Europe standart oran %21, tablo son kontrol 13/07/2026. `standard-vat.json` 21. | Onay sonrası vitrin oranını sunucu tablosuyla hizalamak. Tahsilat ayrı. | P0-13, P0-05 |
| SK | Vitrin `taxRate` 0.20 | Your Europe standart oran %23. Sunucu tablosu 23. | Aynı | P0-13, P0-05 |
| EE | Vitrin `taxRate` 0.22 | Your Europe standart oran %24. Sunucu tablosu 24. | Aynı | P0-13, P0-05 |

Standart oran, otomotiv parçasına uygulanacak oran değildir. Mali müşavir onayı olmadan tahsilat açılmaz.

## Kargo tablosu

Ülkeye özel tablo var: DE, FR, NL, PL.  
DEFAULT kullanan 23 ülke: IT, ES, BE, LU, AT, CZ, SK, HU, SI, HR, RO, BG, GR, CY, MT, DK, SE, FI, EE, LV, LT, IE, PT.

Aksiyon: gerçek tarife gelmeden rakam yazmamak. İş: P0-08 ve P1-08.

PL tablosunda para birimi yazmıyor. Pazar kaydı PLN. Aksiyon: para birimini tabloya yazmak, tarife kaynağıyla.

## Ülke listesi

| Kod | Ülke | Ortak durum | Ülkeye özgü aksiyon | Kanıt durumu |
| --- | --- | --- | --- | --- |
| DE | Almanya | Satışa hazır değil | NAP yazılı teklif taslağı duruyor, gönderilmedi. CAK10690 A değil. AGB iade/garanti çelişkisi. Ülke kargo tablosu var, canlı taşıyıcı yok. | Tedarikçi/ürün B kısmi |
| FR | Fransa | Satışa hazır değil | Yerel tedarikçi kanıtı yok. Kargo tablosu var, canlı taşıyıcı yok. Ulusal hukuk UNKNOWN. | D |
| IT | İtalya | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. Ulusal hukuk UNKNOWN. | D |
| ES | İspanya | Satışa hazır değil | DEFAULT kargo. IPC sicili İspanya’da; pazar tedarikçisi değil. Bölgesel KDV UNKNOWN. | D |
| NL | Hollanda | Satışa hazır değil | Kargo tablosu var, canlı taşıyıcı yok. Yerel tedarikçi D. | D |
| BE | Belçika | Satışa hazır değil | DEFAULT kargo. Pazar dili yalnızca nl. Ulusal hukuk UNKNOWN. | D |
| LU | Lüksemburg | Satışa hazır değil | DEFAULT kargo. Pazar dili fr. `lb` locale yok. | D |
| AT | Avusturya | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. | D |
| PL | Polonya | Satışa hazır değil | Kargo tablosu var, para birimi yazmıyor. Canlı PLN tahsilatı doğrulanmadı. | D |
| CZ | Çekya | Satışa hazır değil | DEFAULT kargo. CZK tahsilatı doğrulanmadı. | D |
| SK | Slovakya | Satışa hazır değil | Vitrin KDV sapması. DEFAULT kargo. | D |
| HU | Macaristan | Satışa hazır değil | DEFAULT kargo. HUF tahsilatı doğrulanmadı. | D |
| SI | Slovenya | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. | D |
| HR | Hırvatistan | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. | D |
| RO | Romanya | Satışa hazır değil | Vitrin KDV sapması. DEFAULT kargo. RON tahsilatı doğrulanmadı. | D |
| BG | Bulgaristan | Satışa hazır değil | Para birimi kaydı BGN. DEFAULT kargo. | D |
| GR | Yunanistan | Satışa hazır değil | DEFAULT kargo. Vergi kodu yazılımda GR→EL. | D |
| CY | Kıbrıs | Satışa hazır değil | DEFAULT kargo. Pazar dili el. | D |
| MT | Malta | Satışa hazır değil | DEFAULT kargo. Pazar dili en. `mt` locale yok. | D |
| DK | Danimarka | Satışa hazır değil | DEFAULT kargo. DKK tahsilatı doğrulanmadı. Euro opt-out. | D |
| SE | İsveç | Satışa hazır değil | DEFAULT kargo. SEK tahsilatı doğrulanmadı. | D |
| FI | Finlandiya | Satışa hazır değil | DEFAULT kargo. Pazar dili fi. İsveççe locale ayrıca var. | D |
| EE | Estonya | Satışa hazır değil | Vitrin KDV sapması. DEFAULT kargo. | D |
| LV | Letonya | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. | D |
| LT | Litvanya | Satışa hazır değil | DEFAULT kargo. Yerel tedarikçi D. | D |
| IE | İrlanda | Satışa hazır değil | DEFAULT kargo. Pazar dili en. `ga` locale yok. | D |
| PT | Portekiz | Satışa hazır değil | DEFAULT kargo. Bölgesel KDV UNKNOWN. | D |

## Ülke hukuku ve vergi

27 ülke için ortak ve resmî çerçeve önceki raporda yazılıdır: standart KDV tablosu, OSS sayfası, 14 gün cayma, en az 2 yıl yasal garanti, GDPR.

Ülkeye özgü tüketici ek kuralı, kayıt eşiği uygulaması, ürün güvenliği ve indirimli oran bu planda kesinleştirilmedi. Aksiyon: P1-04 ve P0-05/P0-06/P0-12. Kaynak yoksa alan `UNKNOWN` kalır.

## Eş zamanlılık

BG para birimi, RO/SK/EE vitrin KDV, 23 ülke kargo tablosu hazırlığı, ulusal hukuk teyidi ve dil hizmeti birbirini beklemeden ilerleyebilir. Hiçbiri satış kilidini açmaz.

## Durum

Ülkeye özgü düzeltmeler uygulanmadı. 27 ülke satışa hazır değil.
