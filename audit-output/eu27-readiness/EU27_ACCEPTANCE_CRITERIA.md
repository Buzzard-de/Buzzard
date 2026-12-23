# AB-27 kabul kriterleri

Tarih: 19 Aralık 2026, 16:45 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Bir iş, aşağıdaki kanıt olmadan tamam sayılmaz. Demo kayıt, geçerli EAN tek başına, kamu perakende fiyatı ve varsayılan kargo tablosu kabul değildir.

## Ortak kabul

27 ülkenin herhangi biri satışa hazır sayılmaz; ta ki o ülke için şu kapılar kapanana kadar:

1. Bağlı gerçek tedarikçi
2. A sınıfı ürün
3. Yazılı alış fiyatı ve stok
4. Dropshipping teyidi
5. Onaylı vergi tahsilatı
6. Belgelenmiş OSS veya kayıt durumu
7. Ödeme yolu
8. Kargo ve takip
9. İade ve geri ödeme yolu
10. GDPR kontrolü
11. Yaptırım ve ürün uyumu
12. Doğru para birimi ve ülke ayarı
13. Müşteri hizmeti dili
14. Kuru uçtan uca test

Satış kilidi bu kabul listesinin dışındadır. Liste tamamlansa bile kilit ayrı onay ister.

## İş kabul kriterleri

| No | Tamamlanma kriteri | Şu an |
| --- | --- | --- |
| P0-01 | En az bir gerçek tedarikçi bağlı; demo kimlik ayrı | Karşılanmadı |
| P0-02 | A ürün katalogda; demo SKU yok; EAN ve kaynak birlikte | Karşılanmadı |
| P0-03 | Net alış fiyatı ve zaman damgalı stok | Karşılanmadı |
| P0-04 | Yazılı dropshipping, nötr gönderim, kargo ve iade dönüşü | Karşılanmadı |
| P0-05 | Mali müşavir onaylı oran; tahsilat kapısı belgelenmiş | Karşılanmadı |
| P0-06 | OSS veya ülke kaydı A sınıfı belgede | Karşılanmadı |
| P0-07 | Sağlayıcı, yöntem, komisyon belgesi; canlı tahsilat kilitli | Karşılanmadı |
| P0-08 | 27 ülke tarifesi ve taşıyıcı yolu; canlı etiket kilitli | Karşılanmadı |
| P0-09 | İade adresi, süre, geri ödeme yolu | Karşılanmadı |
| P0-10 | Takip kimliği ve bildirim kaydı | Karşılanmadı |
| P0-11 | 27 ülke GDPR kontrol listesi kapalı | Kısmi |
| P0-12 | Ürün uyum belgesi ve yaptırım kaydı | Karşılanmadı |
| P0-13 | BG EUR; RO/SK/EE vitrin oranı sunucu tablosuyla aynı; bilinmeyen ülke engelli | Karşılanmadı |
| P0-14 | Satış ülkesinde dil ve hizmet kaydı | Karşılanmadı |
| P0-15 | Kuru zincir kaydı; gerçek sipariş yok | Karşılanmadı |
| P1-01 | Gerçek maliyetle net kâr; €0,50 altı red | Karşılanmadı |
| P1-02 | Vitrin ve sunucu aynı kargo ücreti | Karşılanmadı |
| P1-03 | Vitrin bilinmeyen ülkede %19 uydurmaz | Karşılanmadı |
| P1-04 | 27 ülke ulusal tüketici teyidi | Karşılanmadı |
| P1-05 | 27 ülke ödeme yöntemi | Karşılanmadı |
| P1-06 | Satıcı sokak ve vergi kimliği yayımlı | Karşılanmadı |
| P1-07 | PL, CZ, HU, RO, DK, SE para birimi tahsilatı | Karşılanmadı |
| P1-08 | 23 ülkede kaynaklı kargo tablosu | Karşılanmadı |
| P1-09 | Tedarikçi iade koşulu tüketici yükümlülüğüyle yazılı bağlı | Karşılanmadı |
| P1-10 | Ülke hizmet işletim kaydı | Karşılanmadı |
| P2-01 | `ga`, `mt`, `lb` locale | Karşılanmadı |
| P2-02 | BE, LU, FI, CY çok dil | Karşılanmadı |
| P2-03 | Kaynaklı rakip fiyat veya UNKNOWN kaydı | Karşılanmadı |
| P2-04 | Bölgesel KDV kapalı veya onaylı | Karşılanmadı |
| P2-05 | Orkestratör bağlı veya bilinçli kapalı | Karşılanmadı |

## Ülke kabulü

| Kod | Satışa hazır | Ek kabul |
| --- | --- | --- |
| DE | Hayır | NAP veya başka tedarikçi A kanıtı; CAK10690 A değil |
| BG | Hayır | Para birimi EUR |
| RO | Hayır | Vitrin KDV sunucu/resmi standart ile aynı; RON tahsilatı |
| SK | Hayır | Vitrin KDV sunucu/resmi standart ile aynı |
| EE | Hayır | Vitrin KDV sunucu/resmi standart ile aynı |
| FR, NL, PL | Hayır | Mevcut kargo tablosu canlı taşıyıcı yerine geçmez |
| Diğer ülkeler | Hayır | DEFAULT kargo kabul değil; yerel tedarikçi kanıtı yok |

PL için ek kabul: kargo tablosunda para birimi yazılı olmalı.

## Red kriterleri

- Demo tedarikçi veya demo SKU
- Yalnızca geçerli EAN
- Kamu brüt fiyatını alış fiyatı saymak
- Kâr uydurmak
- Your Europe standart oranını ürün oranı ve tahsilat izni saymak
- DEFAULT kargoyu ülke tarifesi saymak
- Mock ödemeyi canlı ödeme saymak
- Satış kilidini kabul listesi bitmeden açmak

## Fiyat kuralı

Kabul edilen fiyat hesabı markup %38, minimum marj %12 ve net kâr €0,50 eşiğini korur. Maliyet yoksa hesap yapılmaz.

## Durum

Hiçbir kabul kriteri satış açacak düzeyde karşılanmadı. Kilit `"0"` kaldı.
