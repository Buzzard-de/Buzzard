# AB-27 bağımlılık sırası

Tarih: 19 Aralık 2026, 16:45 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Bir iş, bağlı olduğu iş bitmeden başlamaz. 27 ülkenin bağımsız hazırlıkları eş zamanlı ilerleyebilir. Bu dosya uygulama başlatmaz.

## Sabit kural

`BUZZARD_SALES_ENABLED` bu planda `"0"` kalır. Kilit, kabul kriterleri ve ayrı kullanıcı onayı olmadan değişmez.

## Sıra

### Dalga 0 — kilit ve kanıt

- Satış, ödeme, tedarikçi siparişi kapalı kalır.
- Mevcut raporlar kaynak kabul edilir.
- NAP e-postası gönderilmez.

### Dalga 1 — eş zamanlı hazırlık

Birbirini beklemez:

- P0-11 GDPR
- P0-13 ülke ve para birimi sapması, kullanıcı onayı sonrası
- P0-14 müşteri hizmeti kanıtı
- P1-03 vitrin vergi fallback
- P1-04 ulusal tüketici hukuku teyidi
- P1-06 satıcı kimliği
- P2-01, P2-02 dil genişletmesi
- 27 ülke dosyasının aynı kontrol listesi

P0-12 ürün kimliği olmadan kapanmaz; kontrol listesi hazırlığı başlayabilir.

### Dalga 2 — tedarik

P0-01 bitmeden başlamaz:

- P0-02 katalog
- P0-03 stok ve alış fiyatı

P0-01 kullanıcı onayı ve tedarikçi yanıtı olmadan BLOCKED kalır.

### Dalga 3 — sipariş ve maliyet

P0-03 bitmeden başlamaz:

- P0-04 dropshipping akışı
- P1-09 tedarikçi iade çelişkisi

### Dalga 4 — vergi

P0-13 vitrin sapması ve mali müşavir olmadan tahsilat başlamaz:

- P0-05 KDV tahsilatı
- P0-06 OSS
- P2-04 bölgesel KDV

P0-05 ve P0-06, tedarik dalgasıyla eş zamanlı yürüyebilir. İkisi de satış öncesi zorunludur.

### Dalga 5 — ödeme ve kargo

- P0-07 ödeme: P0-05 ve P0-13 sonrası
- P0-08 kargo: tarife ve taşıyıcı hesabı sonrası
- P1-02 kargo kuralı uyumu: P0-08 ile birlikte
- P1-05 ödeme yöntemi matrisi: P0-07 sonrası
- P1-07 euro dışı para: P0-07 ve P0-13 sonrası
- P1-08 23 ülke kargo tablosu: P0-08 tarifesi sonrası

P0-07 ve P0-08 birbirini beklemeden hazırlanabilir. İkisi de P0-15 öncesi gerekir.

### Dalga 6 — iade ve takip

- P0-09 iade: P0-04 ve P0-07 sonrası
- P0-10 takip: P0-08 sonrası
- P1-01 net kâr: P0-03, P0-05, P0-07, P0-08, P0-09 sonrası

### Dalga 7 — uçtan uca kuru test

P0-15 başlamaz; ta ki P0-01 ile P0-14 kapanana veya kuru test için yazılı istisna kullanıcı tarafından verilene kadar. Bu planda istisna yoktur.

Kuru test gerçek sipariş ve gerçek ödeme kullanmaz.

### Dalga 8 — satış kilidi

Bu dalga bu planın parçası olarak çalıştırılmaz. Ayrı kullanıcı onayı ister.

## Başlamaması gereken işler

| İş | Bekler |
| --- | --- |
| P0-02 | P0-01 |
| P0-03 | P0-01 |
| P0-04 | P0-01, P0-03 |
| P0-05 tahsilat | Mali müşavir, P0-13 |
| P0-06 | P0-05 |
| P0-07 canlı hazırlık | P0-05, P0-13 |
| P0-09 | P0-04, P0-07 |
| P0-10 | P0-08 |
| P0-12 kapanış | P0-02 |
| P0-15 | P0-01 … P0-14 |
| P1-01 | Maliyet belgeleri |
| P1-07 | P0-07, P0-13 |
| P1-08 | Gerçek tarife |
| Satış kilidi | Tüm P0 ve ayrı onay |

## Eş zamanlı ülke işleri

Şunlar 27 ülkede aynı anda yürüyebilir:

- Ulusal hukuk teyidi
- Müşteri hizmeti dili
- Kargo tablosu için tarife toplama
- GDPR kontrolü
- BG, RO, SK, EE veri sapması

Almanya tedarikçi yazışması, kullanıcı onaylarsa, diğer ülke hazırlıklarını durdurmaz. Diğer ülkede yerel tedarikçi yoksa o ülke P0-01’de açık kalır.

## Durum

Sıra tanımlandı. Hiçbir dalga uygulanmadı.
