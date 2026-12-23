# AB-27 P0 dış bağımlılıklar

Tarih: 19 Aralık 2026, 16:51 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Bu dosyadaki işler yalnızca hazırlık ve doğrulama durumundadır. Hiçbiri tamamlanmış işaretlenmedi. Tedarikçi hesabı açılmadı. Sipariş verilmedi. Ödeme alınmadı. OSS kaydı yapılmadı. Ücretli SaaS/API satın alınmadı. NAP e-postası gönderilmedi.

## Dış bağımlılık listesi

| Bağımlılık | İlgili P0 | Durum | Bu turda yapılan | Tamam için gereken kanıt |
| --- | --- | --- | --- | --- |
| Gerçek tedarikçi hesabı ve sözleşmesi | P0-01 | BLOCKED | Yok | Onaylı hesap veya yazılı sözleşme, şirket kimliği, Buzzard bağlantı kaydı |
| B2B alış fiyatı ve stok teyidi | P0-03 | BLOCKED | Fiyat uydurulmadı | Yazılı net fiyat ve zaman damgalı stok |
| Dropshipping onayı | P0-04 | BLOCKED | Sipariş verilmedi | Tedarikçinin yazılı dropshipping, nötr gönderim, kargo ve iade dönüş teyidi |
| Canlı ödeme sağlayıcısı hesabı | P0-07 | BLOCKED | Hesap açılmadı; ödeme kapalı | Sağlayıcı hesabı, ülke yöntem listesi, komisyon belgesi |
| Gerçek taşıyıcı sözleşmeleri ve fiyatları | P0-08 | BLOCKED | Eksik tablo tespit edildi; tarife yazılmadı | 27 ülke yazılı tarife ve taşıyıcı yolu |
| OSS ve vergi kayıtları | P0-06 | BLOCKED | Kayıt yapılmadı | OSS belgesi veya mali müşavirin “kayıt gerekmez” yazısı |
| KDV tahsilat onayı | P0-05 | BLOCKED | Oran tahsilata uygulanmadı | Mali müşavir yazısı; ürün oranı; tahsilat kapısı ayrı onay |
| İnsan hukuki ve ticari onayları | P0-05, P0-12, P0-13, satış kilidi | BLOCKED | Onay varsayılmadı | Yazılı insan onayı |

## P0 bazında dış durum

### P0-01

BLOCKED. Bağlı gerçek tedarikçi 0. Almanya B adayları bağlı değil. NAP CAK10690 satılabilir ürün değildir. Kullanıcı onayı yok.

### P0-02

Kapanış P0-01’e bağlı. Demo kapısı yazılımda güçlendirildi. A sınıfı ürün yok.

### P0-03

BLOCKED. Alış fiyatı UNKNOWN. Kamu perakende fiyatı kullanılmadı.

### P0-04

BLOCKED. Yazılı dropshipping teyidi yok. NAP AGB iade çelişkisi çözülmedi. Tedarikçi siparişi kapalı.

### P0-05

BLOCKED. `chargeable: false`. `vatRateVerified: false`. `legalApproval: false`. RO/SK/EE resmi standart oran doğrulandı; vitrin sapması duruyor; tahsilat yok.

### P0-06

BLOCKED. OSS kaydı UNKNOWN.

### P0-07

BLOCKED. Mock ödeme. `realMoneyMovement: false`. Sağlayıcı hesabı yok.

### P0-08

BLOCKED. `anyLive` / `liveCarrier: false`. 23 ülkede ülke tablosu yok. DEFAULT tarife sayılmadı. Taşıyıcı sözleşmesi yok.

### P0-09

Canlı iade P0-04 ve P0-07’ye bağlı. Yazılım fail-closed. İade adresi, süre ve ödeme iade yolu belgelenmedi.

### P0-10

Canlı takip P0-08’e bağlı. Sahte takip üretilmez. Gerçek takip kimliği yok.

### P0-11

Dış kurum kaydı bu işin tek engeli değil. Operasyonel GDPR kapanışı insan süreci ister. Otomatik silme yok.

### P0-12

Resmi yaptırım ve ürün güvenliği kaynağı taranmadı. Kanıt UNKNOWN. Kapanış P0-02’ye bağlı.

### P0-13

BG EUR yazılım kaydı yapıldı. RO/SK/EE vitrin hizası hukuki/kullanıcı onayı olmadan uygulanmadı. Mevcut veritabanı locale satırı yazılmadı.

### P0-14

Canlı kadro, saat ve sorumlu UNKNOWN. Dış hizmet kararı yok.

### P0-15

P0-01 … P0-14 kapanmadan başlamaz. Kuru zincir çalıştırılmadı. Gerçek sipariş yok.

## Yapılmayan dış işlemler

- Tedarikçi hesabı açılmadı
- Tedarikçiye e-posta, arama veya sipariş yok
- B2B fiyat listesi alınmadı
- Dropshipping sözleşmesi yok
- Stripe, PayPal veya başka canlı ödeme hesabı açılmadı
- Taşıyıcı hesabı ve etiket yok
- OSS veya ülke vergi kaydı yok
- Mali müşavir onayı yok
- Satış kilidi açılmadı

## Satış etkisi

Dış bağımlılıklar açık olduğu için 27 ülkenin hiçbiri satışa hazır değildir. `BUZZARD_SALES_ENABLED` `"0"` kaldı. Ödeme kapalı. Gerçek müşteri tahsilatı kapalı. Demo ürünler satışa kapalı.
