# AB-27 P0 engeller

Tarih: 19 Aralık 2026, 16:45 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

P0, satışa başlamayı doğrudan engelleyen iştir. 15 P0 iş vardır. Hiçbiri kapanmadı.

## P0 listesi

| No | İş | Ülkeler | Durum | Neden P0 |
| --- | --- | --- | --- | --- |
| P0-01 | Gerçek B2B tedarikçi bağlantısı | 27 | BLOCKED | Bağlı tedarikçi 0 |
| P0-02 | Gerçek katalog ve ürün doğrulama | 27 | BLOCKED | A ürün 0; katalog 0 |
| P0-03 | Canlı stok ve alış fiyatı | 27 | BLOCKED | Alış fiyatı UNKNOWN |
| P0-04 | Dropshipping ve tedarikçi siparişi | 27 | BLOCKED | Buzzard sipariş teyidi yok |
| P0-05 | KDV tahsilatı | 27 | BLOCKED | `chargeable: false`; mali müşavir yok |
| P0-06 | OSS ve sınır ötesi yükümlülük | 27 | BLOCKED | OSS kaydı UNKNOWN |
| P0-07 | Canlı ödeme | 27 | BLOCKED | Mock ödeme; para hareketi yok |
| P0-08 | Kargo ve taşıyıcı | 27 | BLOCKED | `anyLive: false` |
| P0-09 | İade ve geri ödeme | 27 | BLOCKED | Canlı iade yok |
| P0-10 | Takip ve bildirim | 27 | BLOCKED | Takip numarası yok |
| P0-11 | GDPR | 27 | PARTIAL | İskelet var; operasyon kanıtı yok |
| P0-12 | Yaptırım ve ürün uyumu | 27 | NOT STARTED | Kanıt UNKNOWN |
| P0-13 | Ülke ve para birimi | 27; sapma BG, RO, SK, EE | PARTIAL | Yanlış para veya vitrin KDV |
| P0-14 | Çok dilli müşteri hizmeti | 27 | NOT STARTED | Kadro UNKNOWN |
| P0-15 | Uçtan uca sipariş testi | 27 | BLOCKED | Zincir denenmedi |

## Ülke etkisi

27 ülkenin tamamı 15 P0 işinin ortak kapsamındadır.

Ek ülke etkisi:

| Ülke | Ek P0 nedeni |
| --- | --- |
| DE | B aday var; hesap, fiyat, dropshipping teyidi ve AGB çelişkisi yok |
| BG | Pazar para birimi BGN; resmi para EUR |
| RO | Vitrin KDV %19; Your Europe standart oran %21; sunucu tablosu 21 |
| SK | Vitrin KDV %20; Your Europe standart oran %23; sunucu tablosu 23 |
| EE | Vitrin KDV %22; Your Europe standart oran %24; sunucu tablosu 24 |
| IT, ES, BE, LU, AT, CZ, SK, HU, SI, HR, RO, BG, GR, CY, MT, DK, SE, FI, EE, LV, LT, IE, PT | Ülkeye özel kargo tablosu yok; P0-08 altında |
| PL, CZ, HU, RO, DK, SE | Euro dışı para; canlı tahsilat doğrulanmadı |
| IE, MT, LU | Resmi dil locale eksik; P0-14 hizmet kanıtı yok |

Your Europe oranları standart oran anlık görüntüsüdür. Ürüne uygulanacak oran ve tahsilat izni değildir. Bu dosya oranları uygulama dosyasına yazmaz.

## P0 kapanmadan yapılmayacaklar

- Satış kilidini `"1"` yapmak
- Canlı ödeme almak
- Tedarikçiye sipariş vermek
- Gerçek olmayan ürünü kataloğa koymak
- NAP taslağını bu planla göndermek

## Bağımlı P0 sırası

1. P0-01
2. P0-02 ve P0-03
3. P0-04
4. P0-05 ve P0-06
5. P0-07 ve P0-13
6. P0-08
7. P0-09 ve P0-10
8. P0-11, P0-12, P0-14 paralel
9. P0-15 en sonda

P0-11, P0-13 ve P0-14 tedarikçi yanıtını beklemeden hazırlanabilir. Satış yine de diğer P0’lar kapanmadan açılmaz.

## Durum

P0 kapanışı başlamadı. Satış kilidi `"0"` kaldı.
