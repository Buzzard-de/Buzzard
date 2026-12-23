# AB-27 yazılım eksik ve bağımlılık raporu

Tarih: 19 Aralık 2026, 16:40 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"` (`render.yaml` satır 118 ve 233)

Bu rapor mevcut çalışan özellikleri yeniden geliştirme önerisi değildir. Üç kutu ayrıdır: mevcut özellik, eksik, dış bağımlılık.

Kod değiştirilmedi. PIM veya veritabanına yazılmadı. Satış kilidi değiştirilmedi.

## Ortak yazılım sonucu

Buzzard 27 AB ülkesini pazar listesinde tutar. Varsayılan pazar Almanya’dır. Satış, canlı ödeme, canlı kargo, vergi tahsilatı ve gerçek tedarikçi siparişi kapalıdır. Bu kilit 27 ülkenin tamamı için geçerlidir.

## Motor denetimi

### Market Engine

Mevcut:
- `lib/market/countries.ts` varsayılan ülke `DE`.
- `data/buzzard_europe_countries.json` 42 kayıt. AB-27 kodlarının tamamı var. Yunanistan kodu `GR`.
- Dil, para birimi, locale ve `taxRate` ülke kaydında durur.

Eksik:
- Romanya vitrin `taxRate` 0.19; resmi standart oran %21.
- Slovakya vitrin `taxRate` 0.20; resmi standart oran %23.
- Estonya vitrin `taxRate` 0.22; resmi standart oran %24.
- Bulgaristan pazar para birimi `BGN`; AB euro sayfası Bulgaristan’ı euro alanı ülkesi olarak listeler.
- Belçika pazar dili yalnızca `nl`. Lüksemburg pazar dili yalnızca `fr`. Malta ve İrlanda pazar dili `en`.
- `lib/market/tax.ts` ülke yoksa 0.19 döner. Sunucu vergi sağlayıcısı bilinmeyen ülkede `tax_rate_unknown` döner. İki katman aynı kuralı kullanmaz.

Dış bağımlılık: yok. Bu bir veri doğruluğu işidir.

### Product Engine

Mevcut:
- PIM, ürün doğrulama, kimlik ve demo koruması var.
- `server/lib/pim/demoProductGuard.js` demo/test ürününü ayırır.
- Önceki denetimde kamuya açık katalog toplamı 0.

Eksik:
- Gerçek, tedarikçiye bağlı ürün 0.
- Vitrin dosyasında 15 demo SKU durur. Bunlar gerçek katalog değildir.

Dış bağımlılık: gerçek tedarikçi kataloğu, TecDoc veya eşdeğer veri. Ücretli erişim alınmadı.

### Supplier Integration Engine

Mevcut:
- API, XML, CSV ve gerçek bağlayıcı kuru çalışır.
- Üretim koruması `SUP-DEMO-001` kimliğini TEST ONLY sayar.
- Araştırma kaydı bağlı değildir.

Eksik:
- Canlı tedarikçi bağlantısı 0.
- Inter Cars için `server/` altında adaptör yok. Önceki Almanya denetimi.
- NAP, BUGIAD, IPC, PREXAparts hesabı yok.

Dış bağımlılık: tedarikçi hesabı, API anahtarı, sözleşme. Bu turda açılmadı.

### Pricing Engine

Mevcut:
- `server/lib/pricing.js` varsayılan markup %38, minimum marj %12.
- `docs/BUZZARD_INTELLIGENCE.md` net kâr €0,50 altını `REJECT` eder.

Eksik:
- Gerçek alış fiyatı olmadığı için satış fiyatı üretilemez.
- Ülke para birimi dönüşümü ve yerel rakip fiyatı bağlı değil.

Dış bağımlılık: tedarikçi net fiyat listesi.

### Inventory Engine

Mevcut:
- `server/lib/wmsInventory.js` depo ve stok tablolarını okur.
- Fiyat motorunda güvenlik stoğu hesabı var.

Eksik:
- Gerçek tedarikçi stoğu bağlı değil.
- Ülke bazında satılabilir stok kanıtı yok.

Dış bağımlılık: tedarikçi stok beslemesi.

### Order Engine

Mevcut:
- `server/lib/commerce/orderService.js` ticari siparişi satış kapalıyken keser.
- Kuru çalışma ve katalog modu vardır.

Eksik:
- Gerçek müşteri siparişi ve tedarikçi siparişi kapalı.
- `BUZZARD_SUPPLIER_ORDERS_ENABLED` satış kapalıyken açılamaz.

Dış bağımlılık: satış açılışı, ödeme, tedarikçi sipariş kanalı. Bu turda açılmadı.

### Payment

Mevcut:
- `server/lib/commerce/paymentService.js` varsayılanı mock. `realMoneyMovement: false`.
- Stripe ve PayPal yalnızca satış açık, bayrak açık ve anahtar varken etkinleşir.
- `commerceFeatureFlags.js` satış kapalıyken ödemeyi kapatır.

Eksik:
- Canlı tahsilat yok.
- Ülkeye özel ödeme yöntemi matrisi bu turda canlı doğrulanmadı: `UNKNOWN`.
- Vergi sağlayıcısı tutarı `EUR` yazar. Euro dışı PL, CZ, HU, RO, DK, SE için canlı para birimi tahsilatı doğrulanmadı.

Dış bağımlılık: Stripe, PayPal veya eşdeğer ödeme kuruluşu, üye işyeri hesabı. Satın alınmadı.

### Shipping

Mevcut:
- Vitrin kargo hesabı `lib/market/shipping.ts` ülke kuralını kullanır. Kural yoksa `DEFAULT`.
- Checkout standart yöntem pazar kuralını kullanır. `lib/checkout/shipping.ts` içinde `STANDARD_SHIPPING_COST = 5.99` ve `FREE_SHIPPING_THRESHOLD = 79` sabitleri hâlâ durur; standart hesap pazar kuralına gider.
- Sunucu `shippingProvider.js` kuru çalışır, `liveCarrier: false`, gönderi oluşturmaz.
- Taşıyıcı kaydı DHL, DPD, UPS, GLS, Hermes. `anyLive: false`, `liveShipment: false`.

Eksik:
- AB-27 içinde ülkeye özel kargo tablosu yalnızca DE, FR, NL, PL.
- Diğer 23 AB ülkesi `DEFAULT` kullanır: 100 üzeri ücretsiz, 2 kg 7.99. Para birimi JSON’da yazmaz.
- PL tablosu 449 ve 29.99 kullanır. Para birimi yazmaz. Pazar kaydı PLN’dir.
- Sunucu kargo sağlayıcısı Almanya dışı için +5 ekler ve 100 üzeri 2 düşer. Bu, vitrin ülke tablosuyla aynı kural değildir.
- Takip numarası üretilmez.

Dış bağımlılık: taşıyıcı API anahtarları. `CARRIER_*_API_KEY` yok. Canlı etiket alınmadı.

### Returns

Mevcut:
- RMA modülü ve müşteri iade hazırlığı var.
- Satış kapalıyken iade para hareketi kapalı. `realRefundExecution: false`.

Eksik:
- Canlı ödeme iadesi yok.
- Tedarikçi iade adresi ve ülke iade tarifesi yok.

Dış bağımlılık: ödeme sağlayıcısı iade API’si ve tedarikçi iade koşulu.

### Tax Engine

Mevcut:
- `data/standard-vat.json` 27 standart oran. Yunanistan `EL`. `taxProvider.js` `GR` kodunu `EL` yapar.
- Oranlar Your Europe standart oran tablosuyla bu turda karşılaştırıldı ve aynıdır. Tablo son kontrol: 13/07/2026.
- Bilinmeyen ülke `tax_rate_unknown` ve `blocked: true`.
- Hesap `dryRun: true`, `chargeable: false`, `vatRateVerified: false`, `rateStatus: UNVERIFIED_SNAPSHOT`, `liveService: false`.

Eksik:
- İndirimli oran yok.
- OSS kaydı ve ülke kayıt yükümlülüğü yazılımda doğrulanmış değil.
- Mali müşavir onayı yok. `docs/software-completion/BUZZARD_MASTER_FINAL_CHECKLIST.md` PAY-06.
- Vitrin RO/SK/EE oranları sunucu tablosuyla ve resmi tabloyla uyuşmuyor.
- Bölgesel oranlar (ör. Kanarya Adaları, Azorlar) tabloda yok. Your Europe tablosu da bölgesel oranları dışarıda bırakır.

Dış bağımlılık: mali müşavir, OSS kaydı, gerekirse TEDB veya ulusal vergi idaresi teyidi. Bu turda kayıt yapılmadı.

### Customer Service

Mevcut:
- Destek modülü ve hesap destek paneli hazırlık kontrolünde görünür.
- Satış kapalıyken bilet açılabilir.

Eksik:
- Ülke dilinde canlı kadro, saat ve yanıt süresi `UNKNOWN`.
- İrlandaca, Maltaca ve Lüksemburgca locale yok.
- 14 gün cayma ve 2 yıl yasal garanti metninin her ülke vitrininde hukuken yeterli olduğu doğrulanmadı.

Dış bağımlılık: insan müşteri hizmeti. Yazılım tek başına ülke hizmetini kanıtlamaz.

### AI Orchestrator

Mevcut:
- `server/lib/orchestratorBridge.js` `BUZZARD_ORCHESTRATOR_URL` yoksa `NOT_CONFIGURED` döner.

Eksik:
- Bu denetimde orkestratörün 27 ülke satış kararı verdiği görülmedi.
- Orkestratör satış kilidinin yerine geçmez.

Dış bağımlılık: orkestratör servis adresi. Bu turda bağlanmadı.

### Security and Compliance

Mevcut:
- Satış güvenlik kapısı, bayrak ihlali kontrolü, demo tedarikçi koruması.
- Gizlilik hazırlığı: dışa aktarma ve silme talebi var; otomatik silme hattı yok; silme bayrak düzeyinde; insan onayı gerekir.
- Güvenlik hazırlığı satış bayraklarını okur ve kendiliğinden açmaz.

Eksik:
- GDPR’nin 27 ülkede operasyonel olarak tamamlandığı kanıtlanmadı.
- Ürün güvenliği ve kategori mevzuatı ülke ülke doğrulanmadı: `UNKNOWN`.
- Impressum sokak ve KDV kimliği repo varsayılanlarında boş kalmıştı. Önceki Almanya çalışması.

Dış bağımlılık: hukuki inceleme, mali müşavir, gerekirse ulusal ürün güvenliği teyidi.

## Ülkeye özel yazılım sapmaları

| Ülke | Sapma | Etki |
| --- | --- | --- |
| RO | Vitrin KDV %19, resmi ve sunucu tablosu %21 | Yanlış vitrin vergi gösterimi riski |
| SK | Vitrin KDV %20, resmi ve sunucu tablosu %23 | Yanlış vitrin vergi gösterimi riski |
| EE | Vitrin KDV %22, resmi ve sunucu tablosu %24 | Yanlış vitrin vergi gösterimi riski |
| BG | Pazar para birimi BGN, resmi para EUR | Yanlış fiyat para birimi riski |
| DE, FR, NL, PL dışındaki 23 AB ülkesi | Ülkeye özel kargo tablosu yok | DEFAULT tarife |
| PL, CZ, HU, RO, DK, SE | Euro dışı para | Canlı tahsilat ve vergi para birimi doğrulanmadı |
| IE, MT, LU | Resmi dil locale eksik | Müşteri dili eksik |
| BE, LU, FI, CY | Pazar kaydı tek dil | Çok dilli ülke kapsamı kısmi |

## Yeniden geliştirilmeyecek mevcut özellikler

- Pazar listesi ve varsayılan Almanya
- 27 standart KDV anlık görüntüsü ve bilinmeyen ülke engeli
- Satış kilidi ve ödeme/tedarikçi sipariş bayraklarının satışa bağlanması
- Mock ödeme ve kuru kargo
- Demo tedarikçi koruması
- Fiyat markup ve minimum marj
- İade ve gizlilik talebi iskeleti

Bu parçalar vardır. Eksik olan, gerçek veri, hukuki onay ve canlı dış bağlantıdır.

## Dış bağımlılık özeti

| Bağımlılık | Durum |
| --- | --- |
| Gerçek B2B tedarikçi hesabı | Yok |
| Tedarikçi API anahtarı | Yok |
| Canlı ödeme hesabı | Satış kapalı; canlı hareket yok |
| Taşıyıcı API anahtarı | Yok |
| OSS / vergi kaydı | UNKNOWN |
| Mali müşavir onayı | Yok |
| Ülke müşteri hizmeti kadrosu | UNKNOWN |
| Orkestratör URL | Bu denetimde yapılandırılmış canlı kullanım kanıtlanmadı |

## Sonuç

Yazılım 27 ülkeyi listeleyebilir ve satışı kapalı tutabilir. 27 ülkenin hiçbirinde canlı ticaret entegrasyonu tamam değildir. Eksikler kod yazılarak bu turda kapatılmadı. Kullanıcı onayı olmadan uygulamaya geçilmedi.
