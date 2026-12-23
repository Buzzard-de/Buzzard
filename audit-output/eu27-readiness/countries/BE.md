# Belçika (BE) pazar hazırlığı

Tarih: 19 Aralık 2026, 16:40 (Europe/Berlin)
Standart: AB-27 ortak kontrol listesi
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

## Sonuç

Satışa hazır değil.

- Ticari kanıt: eksik
- Hukuk ve vergi: ülke oranı resmi tabloda var; Buzzard tahsilatı kapalı ve mali müşavir onayı yok
- Lojistik ve ödeme: canlı taşıyıcı ve canlı ödeme yok
- Yazılım: pazar kaydı var; satış, vergi tahsilatı ve tedarikçi bağlantısı yok

## A. Gerçek B2B tedarikçi

Sınıf **D**. Bu ülke için bağlı gerçek B2B tedarikçi yok. Yerel tedarikçi hesabı açılmadı. Önceki Almanya keşfindeki adaylar bu ülke için ürün ve fiyat kanıtı vermez. IPC AutomotiveB2B Almanya shopu bu turda yeniden açıldı; sayfa Almanya anakarası teslimatını yazar. Bu ülkeye teslimat yazısı görülmedi.

Demo tedarikçi kimlikleri `SUP-DEMO-001` ve benzerleri gerçek tedarikçi değildir. Sınıf C.

## B. Dropshipping ve doğrudan müşteri gönderimi

Sınıf **D**. Bu ülkeye Buzzard adına doğrulanmış dropshipping yok.

## C. Gerçek ürün, EAN, stok, fiyat

Sınıf **D**. Bu ülke için gerçek ürün, EAN, stok ve alış fiyatı doğrulanmadı.

Vitrindeki 15 SKU `BUZ-AUTO-000001`–`000015` demo/test kaydıdır. Sınıf C. Gerçek ürün sayılmadı.

## D. API, XML, CSV

Sınıf **D** canlı bağlantı için. Buzzard adaptörleri kuru çalışır. NAP API ve Inter Cars API/CSV resmi sayfada anlatılır; Buzzard kimlik bilgisi yok. Ücretli erişim alınmadı.

## E. Kargo, teslimat, takip, iade

Yazılım kargo kuralı: DEFAULT tablo. Kaynak: `data/buzzard_europe_shipping.json`.
Taşıyıcı kaydı `server/lib/logistics/shippingConnectorRegistry.js`: `anyLive: false`, `liveShipment: false`. Takip numarası üretilmez.
AB mesafeli satışta 14 gün cayma hakkı Your Europe sayfasında yazılıdır. Ulusal ek süre bu turda ülke ülke açılmadı: `UNKNOWN`.
Sınıf: yazılım kuralı B, canlı lojistik D.

## F. Ödeme

Pazar kaydı para birimi: EUR. Resmi para birimi: EUR.
Para birimi kaydı resmi euro/ulusal para ayrımıyla uyumlu görünüyor. Canlı tahsilat yine kapalı.
`paymentService.js` varsayılanı mock. Stripe ve PayPal satış kapalıyken para hareketi yapmaz. Sınıf C mock, canlı ödeme D.

## G. KDV ve OSS

Your Europe standart KDV: %21. Tablo son kontrol: 13/07/2026. Kaynak: https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/index_en.htm
`data/standard-vat.json` bu ülke için sunucu tablosunda durur. `taxProvider.js` oranı `UNVERIFIED_SNAPSHOT`, `chargeable: false`, `vatRateVerified: false` döner.
Vitrin pazar kaydı `taxRate`: 0.21.
Vitrin standart oranı resmi tabloyla aynı görünüyor. Yine de tahsilat için doğrulanmış sayılmaz.
OSS kaydı: `UNKNOWN`. Buzzard OSS mükellefi olarak doğrulanmadı. AB OSS sayfası şemanın isteğe bağlı olduğunu ve seçilince tüm ilgili teslimleri kapsadığını yazar.
İndirimli oran ve otomotiv parçasına uygulanacak oran: `UNKNOWN`. Standart oran tek başına ürün oranı kanıtı değildir.
Sınıf: resmi oran tablosu A, Buzzard vergi tahsilatı D.

## H. Tüketici hakları, garanti, iade

Your Europe: mesafeli sözleşmede 14 gün cayma; ayıplı malda satıcı en az 2 yıl yasal garanti. Ulusal ek koruma ülke sayfalarında ayrıca durur. Bu turda ulusal sayfalar tek tek açılmadı. Ulusal ek süre `UNKNOWN`.
Buzzard iade modülü var; canlı ödeme iadesi kapalı. Sınıf B yazılım, hukuki uygulama D.

## I. Ürün güvenliği

Otomotiv yedek parça için ülkeye özel tip onayı ve piyasa gözetimi bu turda doğrulanmadı: `UNKNOWN`.
Sınıf D.

## J. GDPR

GDPR AB genelinde geçerlidir. Buzzard gizlilik hazırlığı: hesap dışa aktarma ve silme talebi var; otomatik silme hattı yok; silme bayrak düzeyinde; insan onayı gerekir. Kaynak: `server/lib/customer/customerPrivacyReadiness.js`.
Sınıf B.

## K. Dil ve müşteri hizmetleri

Desteklenen locale listesinde `nl` var. Pazar kaydı dili nl. Fransızca ve Almanca da resmi dildir; ülke kaydı bunları ayrı pazar dili olarak tutmuyor.
Bu dilde canlı müşteri hizmeti kadrosu ve yanıt süresi: `UNKNOWN`.
Sınıf: arayüz dili B, operasyon D.

## L. Rekabet ve fiyat

Sınıf **D**. Bu ülke için gerçek rakip fiyat taraması yapılmadı. `UNKNOWN`.

## M. Maliyet ve net kâr

Alış maliyeti, kargo maliyeti, ödeme komisyonu, pazar yeri komisyonu, vergi tutarı, iade rezervi ve net kâr: `UNKNOWN`.
Kâr hesaplanmadı. Fiyat kuralı korunur: markup %38, minimum marj %12, net kâr €0,50 altı red.

## N. Yazılım

Ülke pazar listesinde var. Varsayılan pazar Almanya. Satış kilidi kapalı. Gerçek katalog 0.

## Gruplar

- Satışa hazır: hayır
- Ticari kanıtları eksik: evet
- Hukuki veya vergisel engel: evet, tahsil edilebilir doğrulanmış vergi ve OSS durumu yok
- Lojistik veya ödeme engeli: evet
- Yazılım entegrasyonu eksik: evet
- Henüz araştırılmamış: hayır; ortak liste uygulandı, birçok alan UNKNOWN kaldı
