# AB-27 eş zamanlı pazar hazırlığı — ana rapor

Tarih: 19 Aralık 2026, 16:40 (Europe/Berlin)  
Dal: `cursor/germany-catalog-cart-c293`  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"` (`render.yaml` satır 118 ve 233)

Bu çalışma araştırma ve denetimdir. Kod değiştirilmedi. PIM veya veritabanına yazılmadı. Gerçek olmayan ürün kataloğa eklenmedi. Tedarikçi hesabı açılmadı. Sipariş verilmedi. Ödeme alınmadı. Satış başlatılmadı. Commit, push, merge veya deploy yapılmadı. Phase 1, Phase 2 ve İsviçre çalışmalarına dokunulmadı. Satış kilidi değiştirilmedi.

NAP teklif taslağı gönderilmedi. Önceki Almanya raporları yerinde durur.

## Nihai sonuç

**27 ülkenin hiçbiri satışa hazır değildir.**

Bağlı gerçek tedarikçi 0. Sınıf A ürün 0. Gerçek alış fiyatı yok. Net kâr her ülkede `UNKNOWN`. Canlı ödeme yok. Canlı taşıyıcı yok. Vergi tahsilatı kapalı. OSS kaydı `UNKNOWN`. Satış kilidi kapalı.

Almanya tek kısmi ticari kanıt ülkesidir. O kanıt sınıf B’dir ve satış için yeterli değildir.

## Kanıt standardı

| Sınıf | Anlam |
| --- | --- |
| A | Resmî belge veya gerçek sistem kanıtıyla doğrulandı |
| B | Kısmen doğrulandı, eksik kanıt var |
| C | Demo, test, örnek veya varsayımsal kayıt |
| D | Bilgi yok veya doğrulanamadı |

Bilinmeyen alan `UNKNOWN` yazıldı. Demo tedarikçi gerçek tedarikçi sayılmadı. Demo SKU gerçek ürün sayılmadı. Geçerli EAN, tedarik kanıtı sayılmadı.

## Yöntem

27 ülke aynı A–N listesiyle değerlendirildi. Ülke sonuçları ayrı dosyadadır. Almanya tedarikçi keşfi yeniden yapılmadı; önceki rapor kullanıldı. Diğer 26 ülke için yerel toptancı listesi uydurulmadı. Ortak resmi kaynaklar vergi, OSS, cayma, yasal garanti, GDPR ve euro alanı için kullanıldı. Ulusal ek garanti süresi, ürün güvenliği ve rakip fiyat ülke ülke açılmadı; bu alanlar `UNKNOWN` kaldı.

Ücretli SaaS, API veya abonelik satın alınmadı.

## Resmi kaynaklar

| Konu | Kaynak | Bu turdaki kullanım |
| --- | --- | --- |
| Standart KDV | https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/index_en.htm | 27 standart oran. Tablo son kontrol 13/07/2026. Bölgesel oran yok. |
| OSS | https://vat-one-stop-shop.ec.europa.eu/one-stop-shop_en | Şema isteğe bağlı. Buzzard kaydı UNKNOWN. |
| Cayma | https://europa.eu/youreurope/citizens/consumers/shopping/returns/index_en.htm | 14 gün. Son kontrol 28/04/2026. |
| Yasal garanti | https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm | En az 2 yıl. Son kontrol 16/12/2026. Ulusal ek süre UNKNOWN. |
| GDPR | https://commission.europa.eu/law/law-topic/data-protection_en | AB genelinde geçerli. |
| Euro alanı | https://european-union.europa.eu/institutions-law-budget/euro/countries-using-euro_en | 21 euro ülkesi, Bulgaristan dahil. Son güncelleme 12 Ocak 2026. |

Your Europe standart oranları: AT 20, BE 21, BG 20, CY 19, CZ 21, DE 19, DK 25, EE 24, EL 24, ES 21, FI 25.5, FR 20, HR 25, HU 27, IE 23, IT 22, LT 21, LU 17, LV 21, MT 18, NL 21, PL 23, PT 23, RO 21, SE 25, SI 22, SK 23.

`data/standard-vat.json` bu standart oranlarla aynıdır. Tahsilat yine kapalıdır.

## Ortak bulgular

### Tedarikçi ve ürün

- Bağlı gerçek tedarikçi: 0
- Araştırma kaydı: 85 aday, `VERIFIED: 0`, `RESEARCH_NOT_CONNECTED`
- Kamuya açık katalog: önceki denetimde toplam 0
- Demo SKU: 15, sınıf C
- Almanya B adayları: NAP, BUGIAD, PREXAparts, IPC. Hiçbiri bağlı değil
- En güçlü B ürün: NAP CAK10690, EAN 4064558034081. Alış fiyatı UNKNOWN
- Diğer 26 ülke: tedarikçi ve ürün sınıf D

### Lojistik ve ödeme

- Canlı taşıyıcı yok
- Ülkeye özel kargo tablosu AB içinde yalnızca DE, FR, NL, PL
- Diğer 23 AB ülkesi DEFAULT kargo kuralına düşer
- Mock ödeme; gerçek para hareketi yok
- BG pazar para birimi BGN; resmi para EUR

### Vergi ve hukuk

- 27 standart oran yazılımda durur ve resmi tabloyla aynıdır
- Oranlar doğrulanmamış anlık görüntüdür; tahsil edilemez
- RO, SK, EE vitrin oranları resmi standart oranla uyuşmaz
- OSS kaydı UNKNOWN
- 14 gün cayma ve 2 yıl asgari garanti AB çerçevesinde yazılıdır
- Ulusal ek tüketici kuralı ve ürün güvenliği UNKNOWN
- GDPR yazılım iskeleti kısmen vardır; operasyonel uyum kanıtlanmadı

### Dil ve hizmet

- Çoğu ülke dilinin locale kaydı vardır
- `ga`, `mt`, `lb` locale listesinde yoktur
- Canlı müşteri hizmeti kadrosu UNKNOWN

### Yazılım

Market, ürün, tedarikçi, fiyat, stok, sipariş, ödeme, kargo, iade, vergi, müşteri hizmeti, orkestratör ve güvenlik parçaları kodda vardır. Canlı ticaret için gereken dış bağlantı ve hukuki onay yoktur. Ayrıntı: `EU27_SOFTWARE_GAP_REPORT.md`.

## Ülke özeti

| Kod | Ülke | Tedarikçi/ürün | Resmi KDV | Vitrin KDV uyumu | Para birimi uyumu | Kargo kuralı | Net kâr | Satışa hazır |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DE | Almanya | B kısmi | 19 | Evet | EUR evet | Ülkeye özel | UNKNOWN | Hayır |
| FR | Fransa | D | 20 | Evet | EUR evet | Ülkeye özel | UNKNOWN | Hayır |
| IT | İtalya | D | 22 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| ES | İspanya | D | 21 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| NL | Hollanda | D | 21 | Evet | EUR evet | Ülkeye özel | UNKNOWN | Hayır |
| BE | Belçika | D | 21 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| LU | Lüksemburg | D | 17 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| AT | Avusturya | D | 20 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| PL | Polonya | D | 23 | Evet | PLN evet | Ülkeye özel | UNKNOWN | Hayır |
| CZ | Çekya | D | 21 | Evet | CZK evet | DEFAULT | UNKNOWN | Hayır |
| SK | Slovakya | D | 23 | Hayır, vitrin 20 | EUR evet | DEFAULT | UNKNOWN | Hayır |
| HU | Macaristan | D | 27 | Evet | HUF evet | DEFAULT | UNKNOWN | Hayır |
| SI | Slovenya | D | 22 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| HR | Hırvatistan | D | 25 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| RO | Romanya | D | 21 | Hayır, vitrin 19 | RON evet | DEFAULT | UNKNOWN | Hayır |
| BG | Bulgaristan | D | 20 | Evet | Hayır, kayıt BGN | DEFAULT | UNKNOWN | Hayır |
| GR | Yunanistan | D | 24 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| CY | Kıbrıs | D | 19 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| MT | Malta | D | 18 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| DK | Danimarka | D | 25 | Evet | DKK evet | DEFAULT | UNKNOWN | Hayır |
| SE | İsveç | D | 25 | Evet | SEK evet | DEFAULT | UNKNOWN | Hayır |
| FI | Finlandiya | D | 25.5 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| EE | Estonya | D | 24 | Hayır, vitrin 22 | EUR evet | DEFAULT | UNKNOWN | Hayır |
| LV | Letonya | D | 21 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| LT | Litvanya | D | 21 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| IE | İrlanda | D | 23 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |
| PT | Portekiz | D | 23 | Evet | EUR evet | DEFAULT | UNKNOWN | Hayır |

Ülke dosyaları: `audit-output/eu27-readiness/countries/`.

## Altı grup

### Satışa hazır

Yok.

### Ticari kanıtları eksik

27 ülkenin tamamı:

Almanya, Fransa, İtalya, İspanya, Hollanda, Belçika, Lüksemburg, Avusturya, Polonya, Çekya, Slovakya, Macaristan, Slovenya, Hırvatistan, Romanya, Bulgaristan, Yunanistan, Kıbrıs, Malta, Danimarka, İsveç, Finlandiya, Estonya, Letonya, Litvanya, İrlanda, Portekiz.

Almanya’da kısmi B kanıt vardır. Alış fiyatı, bağlı stok ve Buzzard hesabı olmadığı için ticari kanıt yine eksiktir.

### Hukuki veya vergisel engeli var

27 ülkenin tamamı.

Ortak engel: vergi tahsilatı kapalı ve doğrulanmamış; OSS kaydı UNKNOWN; mali müşavir onayı yok; ulusal tüketici ek kuralı ve ürün güvenliği doğrulanmadı.

Ek yazılım sapması: Romanya, Slovakya, Estonya vitrin KDV oranı; Bulgaristan para birimi.

### Lojistik veya ödeme engeli var

27 ülkenin tamamı.

Ortak engel: canlı taşıyıcı yok, canlı ödeme yok, takip yok, canlı iade ödemesi yok.

Ek: 23 ülkede ülkeye özel kargo tablosu yok. Euro dışı altı ülkede canlı para birimi tahsilatı doğrulanmadı. Bulgaristan kaydı BGN.

### Yazılım entegrasyonu eksik

27 ülkenin tamamı.

Ortak engel: gerçek tedarikçi bağlantısı yok, gerçek katalog 0, vergi chargeable değil, satış kilidi kapalı.

### Henüz araştırılmamış

Yok. 27 ülkenin tamamına ortak liste uygulandı. Birçok alan `UNKNOWN` kaldı. Bu, ülkenin araştırılmadığı anlamına gelmez.

## Açık eksikler

1. Gerçek B2B hesap ve yazılı alış fiyatı yok.
2. Dropshipping’in Buzzard siparişiyle kanıtı yok.
3. Gerçek katalog 0.
4. Canlı API/XML/CSV yok.
5. Canlı kargo ve takip yok.
6. Canlı ödeme yok.
7. Vergi tahsilatı ve OSS yok.
8. Ulusal tüketici ve ürün güvenliği teyidi yok.
9. Ülke müşteri hizmeti kadrosu yok.
10. Rakip fiyat yok.
11. Net kâr hesaplanamaz.
12. RO/SK/EE KDV ve BG para birimi yazılım sapması duruyor.

## Durma

Raporlar yazıldı. Yeni faz başlatılmadı. Uygulamaya geçilmedi. Satış kilidi `"0"` olarak kaldı.

İlgili dosyalar:

- `audit-output/eu27-readiness/EU27_MASTER_READINESS_REPORT.md`
- `audit-output/eu27-readiness/countries/`
- `audit-output/eu27-readiness/EU27_SUPPLIER_PRODUCT_MATRIX.md`
- `audit-output/eu27-readiness/EU27_SOFTWARE_GAP_REPORT.md`
- `audit-output/eu27-readiness/EU27_COMMERCIAL_READINESS.md`
