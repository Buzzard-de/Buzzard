# AB-27 kritik engel kapatma planı

Tarih: 19 Aralık 2026, 16:45 (Europe/Berlin)  
Dal: `cursor/germany-catalog-cart-c293`  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"` (`render.yaml` satır 118 ve 233)

Bu plan mevcut kanıtları birleştirir. Yeni tedarikçi taraması yapılmadı. Kod değiştirilmedi. PIM veya veritabanına yazılmadı. Vergi oranları uygulama dosyalarına yazılmadı. Ödeme açılmadı. Tedarikçi hesabı açılmadı. Sipariş verilmedi. Satış kilidi değiştirilmedi. NAP e-postası gönderilmedi. Commit, push, merge veya deploy yapılmadı. Phase 1, Phase 2 ve İsviçre dosyalarına dokunulmadı.

## Kaynaklar

- `audit-output/eu27-readiness/EU27_MASTER_READINESS_REPORT.md`
- `audit-output/eu27-readiness/EU27_SUPPLIER_PRODUCT_MATRIX.md`
- `audit-output/eu27-readiness/EU27_SOFTWARE_GAP_REPORT.md`
- `audit-output/eu27-readiness/EU27_COMMERCIAL_READINESS.md`
- `audit-output/eu27-readiness/countries/`
- `audit-output/germany-first-sale/GERMANY_FIRST_REAL_PRODUCT_SUPPLIER_AUDIT.md`
- `audit-output/germany-first-sale/GERMANY_FIRST_REAL_SUPPLIER_AND_PRODUCT_DISCOVERY.md`
- `audit-output/germany-first-sale/NAP_CAK10690_B2B_OFFER_REQUEST.md`

Resmî kaynakla doğrulanmamış vergi veya hukuk bilgisi kesin kabul edilmedi. Ulusal ek tüketici kuralı, ürün güvenliği, yaptırım listesi ve rakip fiyat önceki denetimde `UNKNOWN` kaldı. Bu plan o alanları yeniden araştırmadı.

## Mevcut durum

| Kalem | Sonuç |
| --- | --- |
| Satışa hazır ülke | 0/27 |
| Bağlı gerçek tedarikçi | 0 |
| A sınıfı gerçek ürün | 0 |
| Canlı ödeme | Yok |
| Canlı taşıyıcı | Yok |
| Vergi tahsilatı | Kapalı |
| OSS kaydı | UNKNOWN |
| Net kâr | 27 ülkede UNKNOWN |
| Satış kilidi | `"0"` |

Almanya’da NAP, BUGIAD, PREXAparts ve IPC sınıf B araştırma adayıdır. NAP CAK10690 satılabilir ürün değildir. Diğer 26 ülkede tedarikçi ve ürün sınıf D’dir.

27 ülke durumu değişmedi: hepsi ticari kanıt eksik, hukuki/vergisel engelli, lojistik/ödeme engelli ve yazılım entegrasyonu eksik. Hiçbiri “henüz araştırılmamış” değildir.

## İş sayıları

| Öncelik | Adet |
| --- | --- |
| P0 | 15 |
| P1 | 10 |
| P2 | 5 |
| Toplam | 30 |

Ortak altyapı sorunu 27 ayrı iş olarak yazılmadı. Ülke farkları alt maddedir.

Durum dağılımı:

| Durum | İşler |
| --- | --- |
| BLOCKED | P0-01, P0-02, P0-03, P0-04, P0-05, P0-06, P0-07, P0-08, P0-09, P0-10, P0-15, P1-01, P1-07 |
| PARTIAL | P0-11, P0-13, P1-02, P1-03, P1-08 |
| NOT STARTED | P0-12, P0-14, P1-04, P1-05, P1-06, P1-09, P1-10, P2-01, P2-02, P2-03, P2-04, P2-05 |
| READY FOR IMPLEMENTATION | Yok. Kullanıcı onayı yok. Bu turda uygulama başlamadı. |

P0-13 içindeki Bulgaristan para birimi ve RO/SK/EE vitrin KDV sapması, onay sonrası yazılım düzeltmesine yakındır. Mali müşavir onayı ve tahsilat ayrı iştir. Bu yüzden işin kendisi PARTIAL kaldı.

## Ortak kritik engeller

Her satır 27 ülkeyi etkiler, aksi alt maddede yazılır.

| No | Engel | Etkilenen ülkeler | Mevcut kanıt |
| --- | --- | --- | --- |
| 1 | Gerçek B2B tedarikçi bağlantısı yok | 27 | Bağlı tedarikçi 0. Almanya B adayları bağlı değil. |
| 2 | Gerçek katalog ve ürün doğrulama yok | 27 | Kamuya açık katalog 0. 15 demo SKU sınıf C. |
| 3 | Canlı stok ve alış fiyatı yok | 27 | Alış fiyatı UNKNOWN. CAK10690 kamu fiyatı alış fiyatı değil. |
| 4 | Dropshipping ve tedarikçi sipariş akışı yok | 27 | NAP/BUGIAD iddiası B. Buzzard siparişi yok. Diğer ülkeler D. |
| 5 | KDV tahsilatı kapalı | 27 | `taxProvider.js` `chargeable: false`. Mali müşavir onayı yok. |
| 6 | OSS ve sınır ötesi yükümlülük UNKNOWN | 27 | OSS kaydı doğrulanmadı. |
| 7 | Canlı ödeme yok | 27 | Mock ödeme. `realMoneyMovement: false`. |
| 8 | AB içi kargo ve taşıyıcı yok | 27 | `anyLive: false`. 23 ülkede ülkeye özel tablo yok. |
| 9 | İade ve geri ödeme canlı değil | 27 | `realRefundExecution: false`. |
| 10 | Takip ve müşteri bildirimi yok | 27 | Takip numarası üretilmez. |
| 11 | GDPR operasyonu kanıtlanmadı | 27 | Talep iskeleti var. Otomatik silme yok. |
| 12 | Yaptırım ve ürün uyumluluğu UNKNOWN | 27 | Önceki denetim ürün güvenliğini D bıraktı. |
| 13 | Ülke ve para birimi sapması | BG, RO, SK, EE; ayrıca PL, CZ, HU, RO, DK, SE | BG kayıt BGN. RO/SK/EE vitrin KDV sapması. |
| 14 | Çok dilli müşteri hizmeti yok | 27; IE, MT, LU locale eksiği | Kadro UNKNOWN. |
| 15 | Uçtan uca gerçek sipariş testi yok | 27 | Satış kapalı. Test siparişi verilmedi. |

## İş listesi

Alanlar: tanım, ülkeler, yazılım, işlem, kanıt, bağımlılık, tamamlanma, öncelik, durum.

### P0-01 Gerçek B2B tedarikçi bağlantısı

- Tanım: Buzzard’a bağlı, onaylı gerçek tedarikçi yok.
- Ülkeler: 27. Almanya’da B aday var; diğer 26 ülkede yerel kanıt D.
- Yazılım: `realSupplierConnector.js`, API/XML/CSV kuru adaptörler, `supplierProductionGuard.js`.
- İşlem: Kullanıcı onayıyla tek tedarikçiden yazılı B2B koşul almak. Hesap açmak bu planın uygulaması değildir; ayrı onay ister. NAP taslağı gönderilmedi.
- Kanıt: Onaylı hesap veya yazılı sözleşme, şirket kimliği, Buzzard bağlantı kaydı.
- Bağımlılık: Kullanıcı onayı. Ücretli API varsa maliyet UNKNOWN; satın alınmaz.
- Tamamlanma: En az bir gerçek tedarikçi bağlı ve demo kimliklerden ayrı.
- Öncelik: P0
- Durum: BLOCKED

Alt madde DE: NAP carPARTS GmbH en güçlü B aday. AGB ile B2B sayfası ödeme ve teslimde çelişir.
Alt madde ES: IPC sicili İspanya’dadır; İspanya pazar tedarikçisi sayılmaz.

### P0-02 Gerçek ürün kataloğu ve ürün doğrulama

- Tanım: Satılabilir gerçek ürün yok. Demo kayıt gerçek ürün değildir.
- Ülkeler: 27.
- Yazılım: PIM, `demoProductGuard.js`, EAN doğrulama.
- İşlem: Tedarikçi ürününü EAN, marka, stok ve kaynak ile doğrulamak. Demo SKU içe aktarılmaz.
- Kanıt: Tedarikçi ürün kaydı, geçerli EAN, kaynak belgesi. Geçerli EAN tek başına yetmez.
- Bağımlılık: P0-01.
- Tamamlanma: En az bir A sınıfı ürün; katalogda demo ürün yok.
- Öncelik: P0
- Durum: BLOCKED

Alt madde DE: CAK10690 sınıf B. CAF10007 ve CAK10672 EAN kontrolü geçersiz.

### P0-03 Canlı stok ve alış fiyatı

- Tanım: Net alış fiyatı ve zaman damgalı B2B stok yok.
- Ülkeler: 27.
- Yazılım: Inventory Engine, `supplierPriceStockReadiness.js`, Pricing Engine.
- İşlem: Yazılı net fiyat ve stok almak. Markup %38, minimum marj %12, net kâr €0,50 kuralı korunur.
- Kanıt: Tedarikçi fiyat listesi veya yazılı teklif; stok zamanı.
- Bağımlılık: P0-01.
- Tamamlanma: Seçilen ürün için alış fiyatı ve stok kayıtlı; kamu perakende fiyatı kullanılmaz.
- Öncelik: P0
- Durum: BLOCKED

### P0-04 Dropshipping ve tedarikçi sipariş akışı

- Tanım: Müşteri adresine gönderim Buzzard siparişiyle kanıtlanmadı.
- Ülkeler: 27.
- Yazılım: Order Engine, `BUZZARD_SUPPLIER_ORDERS_ENABLED`.
- İşlem: Yazılı dropshipping, nötr gönderim, kargo tarifesi ve iade dönüş şartı almak. Sipariş bu turda verilmez.
- Kanıt: Tedarikçinin Buzzard’a yazılı teyidi.
- Bağımlılık: P0-01, P0-03.
- Tamamlanma: Sipariş akışı kuru testte tedarikçi kuralına bağlı; canlı sipariş satış kilidi açılmadan yok.
- Öncelik: P0
- Durum: BLOCKED

Alt madde DE: NAP B2B AGB garanti dışı iadeyi 3 iş günüyle sınırlar ve reddedebilir. Tüketici iadesiyle çelişki çözülmeden satış açılamaz.

### P0-05 KDV ve vergi tahsilatı

- Tanım: Standart oran tablosu var; tahsilat kapalı ve doğrulanmamış.
- Ülkeler: 27.
- Yazılım: `data/standard-vat.json`, `taxProvider.js`, `lib/market/tax.ts`.
- İşlem: Mali müşavir onayı. Ürüne uygulanacak oran. Vitrin sapmalarının düzeltilmesi P0-13 altındadır. Bu turda oran dosyaya yazılmaz.
- Kanıt: Mali müşavir yazısı; gerekirse TEDB veya ulusal idare teyidi. Your Europe standart tablosu tek başına tahsilat izni değildir.
- Bağımlılık: Mali müşavir. P0-13 vitrin sapması.
- Tamamlanma: Onaylı oran, `vatRateVerified` ve tahsilat kapısı ayrı insan onayıyla açılabilir hale gelir. Satış kilidi yine ayrıdır.
- Öncelik: P0
- Durum: BLOCKED

Alt madde: İndirimli oran UNKNOWN. Bölgesel oran UNKNOWN. Standart oran otomotiv parçası oranı sayılmaz.

### P0-06 OSS ve sınır ötesi satış yükümlülükleri

- Tanım: OSS kaydı UNKNOWN. Eşik ve kayıt modeli doğrulanmadı.
- Ülkeler: 27.
- Yazılım: Tax Engine. OSS kaydı yazılımda yok.
- İşlem: Mali müşavirin OSS veya ülke kaydı kararını belgelemek. Kayıt bu turda yapılmaz.
- Kanıt: Kayıt belgesi veya mali müşavirin “kayıt gerekmez” yazısı. İkisi de yok.
- Bağımlılık: P0-05, mali müşavir.
- Tamamlanma: Buzzard’ın OSS durumu A sınıfı belgede yazılı.
- Öncelik: P0
- Durum: BLOCKED

### P0-07 Canlı ödeme altyapısı

- Tanım: Canlı tahsilat yok.
- Ülkeler: 27. Euro dışı: PL, CZ, HU, RO, DK, SE. BG kayıt sapması P0-13.
- Yazılım: `paymentService.js`, `commerceFeatureFlags.js`.
- İşlem: Üye işyeri ve yöntem kararı. Ücret UNKNOWN. Satın alma yok. Satış kilidi kapalı kalır.
- Kanıt: Sağlayıcı hesabı, ülke yöntem listesi, komisyon belgesi.
- Bağımlılık: P0-05, P0-13, kullanıcı onayı.
- Tamamlanma: Kontrollü ortamda gerçek para hareketi olmadan önce sağlayıcı hazır; canlı tahsilat satış kilidine bağlı kalır.
- Öncelik: P0
- Durum: BLOCKED

### P0-08 AB içi kargo ve taşıyıcı entegrasyonu

- Tanım: Canlı taşıyıcı yok. Takip yok.
- Ülkeler: 27. Ülkeye özel tablo yalnızca DE, FR, NL, PL. Diğer 23 DEFAULT kullanır.
- Yazılım: `shippingProvider.js`, `shippingConnectorRegistry.js`, `data/buzzard_europe_shipping.json`.
- İşlem: Taşıyıcı hesabı ve ülke tarifesi. Anahtar maliyeti UNKNOWN. Canlı etiket alınmaz.
- Kanıt: Taşıyıcı sözleşme veya tarife; ülke para birimi yazılı tablo.
- Bağımlılık: P0-04 kargo maliyeti; taşıyıcı hesabı.
- Tamamlanma: 27 ülke için yazılı tarife ve kuru etiket/takip yolu; canlı gönderi satış kilidine bağlı.
- Öncelik: P0
- Durum: BLOCKED

Alt madde PL: tabloda 449 ve 29.99 var, para birimi yazmıyor.
Alt madde: sunucu kargo kuralı vitrin ülke tablosuyla aynı değil.

### P0-09 İade ve geri ödeme

- Tanım: RMA iskeleti var; canlı geri ödeme yok.
- Ülkeler: 27.
- Yazılım: `returnsRma.js`, `customerReturnReadiness.js`.
- İşlem: Tüketici 14 gün cayma ve tedarikçi iade şartını bağlamak. Canlı iade satış kilidine bağlı.
- Kanıt: İade adresi, süre, kargo sorumlusu, ödeme iade yolu.
- Bağımlılık: P0-04, P0-07.
- Tamamlanma: Kuru iade kaydı ve kapalı canlı geri ödeme kanıtı; ulusal ek süre ayrıca P1-04.
- Öncelik: P0
- Durum: BLOCKED

### P0-10 Sipariş takibi ve müşteri bildirimleri

- Tanım: Takip numarası üretilmez. Bildirim kanıtı yok.
- Ülkeler: 27.
- Yazılım: Shipping ve müşteri bildirim hazırlığı.
- İşlem: Taşıyıcı takip kimliğini siparişe bağlamak. Bildirim kanalı maliyeti UNKNOWN.
- Kanıt: Kuru siparişte takip alanı ve bildirim kaydı.
- Bağımlılık: P0-08.
- Tamamlanma: Takip kimliği kuru akışta görünür; canlı gönderi yokken sahte takip üretilmez.
- Öncelik: P0
- Durum: BLOCKED

### P0-11 GDPR ve veri güvenliği

- Tanım: GDPR AB genelinde geçerli. Operasyonel kapanış kanıtlanmadı.
- Ülkeler: 27.
- Yazılım: `customerPrivacyReadiness.js`, güvenlik kapıları.
- İşlem: Silme hattı, saklama süresi ve ülke veri işleme kaydı. İnsan onayı korunur.
- Kanıt: İşlem kaydı, silme/dışa aktarma testi, saklama politikası.
- Bağımlılık: Yok; diğer işlerle eş zamanlı ilerleyebilir.
- Tamamlanma: 27 ülke için aynı GDPR kontrol listesi A veya belgelenmiş B olur.
- Öncelik: P0
- Durum: PARTIAL

### P0-12 Yaptırım ve ürün uyumluluğu

- Tanım: Yaptırım taraması ve kategori ürün güvenliği önceki denetimde doğrulanmadı.
- Ülkeler: 27.
- Yazılım: ürün doğrulama ve güvenlik kapıları. Uyum motoru bu planda yeniden geliştirilmez.
- İşlem: Resmî yaptırım ve ürün güvenliği kaynağıyla kontrol listesi. Bu turda yeni araştırma başlatılmadı.
- Kanıt: Resmî kaynak taraması ve ürün belge seti. Şu an UNKNOWN.
- Bağımlılık: P0-02 ürün kimliği.
- Tamamlanma: Seçilen ürün için uyum belgesi ve yaptırım kontrol kaydı.
- Öncelik: P0
- Durum: NOT STARTED

### P0-13 Ülke ve para birimi ayarları

- Tanım: Pazar kaydı 27 ülkeyi tutar; bazı alanlar resmi durumla uyuşmaz.
- Ülkeler: BG, RO, SK, EE zorunlu sapma. PL, CZ, HU, RO, DK, SE euro dışı tahsilat. 27 ülke genel ayar.
- Yazılım: `data/buzzard_europe_countries.json`, `lib/market/tax.ts`, `taxProvider.js`.
- İşlem: Onay sonrası BG para birimini EUR yapmak; RO/SK/EE vitrin oranını sunucu tablosu ve resmi standart tabloyla hizalamak. Bu turda dosyaya yazılmaz. Tahsilat P0-05’e bağlıdır.
- Kanıt: AB euro sayfası 12 Ocak 2026; Your Europe KDV tablosu 13/07/2026; mevcut JSON sapması.
- Bağımlılık: Kullanıcı onayı. Tahsilat için P0-05.
- Tamamlanma: BG EUR; RO/SK/EE vitrin oranı sunucu tablosuyla aynı; bilinmeyen ülke vitrinde sessiz %19 olmaz.
- Öncelik: P0
- Durum: PARTIAL

### P0-14 Çok dilli müşteri hizmetleri

- Tanım: Locale çoğu dilde var; canlı kadro UNKNOWN. `ga`, `mt`, `lb` yok.
- Ülkeler: 27. IE, MT, LU locale eksiği. BE, LU, FI, CY tek pazar dili.
- Yazılım: `lib/i18n/types.ts`, müşteri destek modülü.
- İşlem: Ülke dilinde yanıt yolu ve kadro kararı. Locale eklemek P2 değil, satış öncesi hizmet kanıtı P1’e de bağlanır. Canlı hizmet yoksa o ülkede satış açılmaz.
- Kanıt: Dil bazında iletişim kanalı, saat, sorumlu.
- Bağımlılık: Yok; ülke hazırlıkları eş zamanlı ilerleyebilir.
- Tamamlanma: Satış açılacak her ülke için dil ve hizmet kaydı.
- Öncelik: P0
- Durum: NOT STARTED

Not: Kullanıcı listesinde 14. madde müşteri hizmetidir. Yazılım locale işi P2-01’de ayrı durur. Hizmet kanıtı satış engelidir.

### P0-15 Gerçek siparişin uçtan uca testi

- Tanım: Tedarik, ödeme, vergi, kargo, takip ve iade birlikte denenmedi.
- Ülkeler: 27. İlk kuru test Almanya adayıyla sınırlı kalabilir; diğer ülkeler aynı kabul listesini kullanır.
- Yazılım: Order, Payment, Tax, Shipping, Returns.
- İşlem: Satış kilidi kapalıyken kuru uçtan uca test. Gerçek sipariş ve gerçek ödeme yok.
- Kanıt: Kuru test kaydı; her adımın kapalı veya başarılı olduğu.
- Bağımlılık: P0-01 ile P0-13 arası ilgili kapılar. P0-12 ve P0-14.
- Tamamlanma: Kuru zincir geçer; canlı satış ayrı kullanıcı onayı ister. Kilit `"0"` kalır.
- Öncelik: P0
- Durum: BLOCKED

## P1 işleri

### P1-01 Net kâr hesabı

- Tanım: Alış, kargo, komisyon, vergi, iade rezervi yok.
- Ülkeler: 27.
- Yazılım: `server/lib/pricing.js`, intelligence eşiği.
- İşlem: Gerçek maliyet gelince hesaplamak. Kâr uydurulmaz.
- Kanıt: Maliyet belgeleri.
- Bağımlılık: P0-03, P0-05, P0-07, P0-08, P0-09.
- Tamamlanma: Ürün ve ülke için net kâr yazılı; €0,50 altı red.
- Öncelik: P1
- Durum: BLOCKED

### P1-02 Vitrin ve sunucu kargo kuralı uyumu

- Tanım: Vitrin ülke tablosu ile `shippingProvider.js` aynı kuralı kullanmaz. Checkout sabitleri 5.99 / 79 durur.
- Ülkeler: 27.
- Yazılım: `lib/checkout/shipping.ts`, `lib/market/shipping.ts`, `shippingProvider.js`.
- İşlem: Tek kural kaynağı. Canlı taşıyıcıdan ayrıdır.
- Kanıt: Aynı ülke ve sepette aynı ücret.
- Bağımlılık: P0-08 tarife kararı ile birlikte yapılabilir.
- Tamamlanma: Vitrin ve sunucu aynı ülkeye aynı ücreti üretir.
- Öncelik: P1
- Durum: PARTIAL

### P1-03 Vitrin vergi fallback

- Tanım: `lib/market/tax.ts` ülke yoksa 0.19 döner. Sunucu `tax_rate_unknown` döner.
- Ülkeler: 27, özellikle bilinmeyen veya hatalı kod.
- Yazılım: `lib/market/tax.ts`, `taxProvider.js`.
- İşlem: Vitrinin bilinmeyen ülkede oran uydurmaması.
- Kanıt: Bilinmeyen kodda tahsilat ve gösterim engeli.
- Bağımlılık: P0-05 ile birlikte.
- Tamamlanma: İki katman aynı engeli uygular.
- Öncelik: P1
- Durum: PARTIAL

### P1-04 Ulusal tüketici hukuku teyidi

- Tanım: AB 14 gün cayma ve 2 yıl asgari garanti yazılıdır. Ulusal ek süre UNKNOWN.
- Ülkeler: 27.
- Yazılım: vitrin metinleri, iade modülü.
- İşlem: Her ülke için resmî ulusal kaynak. Bu planda yeni araştırma turu açılmadı.
- Kanıt: Ülke resmî sayfası veya hukuk teyidi.
- Bağımlılık: Yok; ülkeler eş zamanlı.
- Tamamlanma: 27 ülke dosyasında ulusal ek kural A veya UNKNOWN olmaktan çıkar.
- Öncelik: P1
- Durum: NOT STARTED

### P1-05 Ülke ödeme yöntemi matrisi

- Tanım: Ülkeye özel yöntem listesi canlı doğrulanmadı.
- Ülkeler: 27.
- Yazılım: Payment.
- İşlem: Sağlayıcı belgesinden ülke yöntemleri. Ücret UNKNOWN.
- Kanıt: Sağlayıcı ülke listesi.
- Bağımlılık: P0-07.
- Tamamlanma: 27 ülke için yöntem ve para birimi yazılı.
- Öncelik: P1
- Durum: NOT STARTED

### P1-06 Impressum ve satıcı kimliği

- Tanım: Önceki Almanya çalışmasında sokak ve KDV kimliği repo varsayılanında boştu.
- Ülkeler: 27, satıcı Almanya ise tüm mesafeli satışlar.
- Yazılım: yayımlanmış iletişim varsayılanları.
- İşlem: İnsan satıcı kimliğini tamamlar. Bu plan kimlik uydurmaz.
- Kanıt: Impressum’da sokak ve vergi kimliği.
- Bağımlılık: İnsan / şirket kaydı.
- Tamamlanma: Yayımlanan satıcı kimliği eksiksiz.
- Öncelik: P1
- Durum: NOT STARTED

### P1-07 Euro dışı tahsilat ve vergi para birimi

- Tanım: `taxProvider.js` tutarı EUR yazar. PL, CZ, HU, RO, DK, SE canlı para birimi doğrulanmadı.
- Ülkeler: PL, CZ, HU, RO, DK, SE.
- Yazılım: Tax Engine, Payment, Market Engine.
- İşlem: Ülke para biriminde tutar ve kur kuralı. Kur kaynağı maliyeti UNKNOWN.
- Kanıt: Para birimi ve yuvarlama kaydı.
- Bağımlılık: P0-07, P0-13.
- Tamamlanma: Altı ülkede tahsilat para birimi pazar kaydıyla aynı.
- Öncelik: P1
- Durum: BLOCKED

### P1-08 23 ülke kargo tablosu

- Tanım: IT, ES, BE, LU, AT, CZ, SK, HU, SI, HR, RO, BG, GR, CY, MT, DK, SE, FI, EE, LV, LT, IE, PT DEFAULT kullanır.
- Ülkeler: yukarıdaki 23.
- Yazılım: `data/buzzard_europe_shipping.json`.
- İşlem: Gerçek tarife gelince ülke tablosu. Tarife yokken rakam yazılmaz.
- Kanıt: Taşıyıcı veya tedarikçi ülke tarifesi.
- Bağımlılık: P0-08.
- Tamamlanma: 23 ülkede DEFAULT yerine kaynaklı tablo; para birimi yazılı.
- Öncelik: P1
- Durum: PARTIAL

DE, FR, NL, PL tablosu vardır. Canlı taşıyıcı yine yoktur. Bu yüzden P0-08 kapanmadan satış açılmaz.

### P1-09 Tedarikçi garanti ve iade çelişkisi

- Tanım: NAP B2B AGB 3 ay / 3 iş günü der. Tüketici asgari 2 yıl ve 14 gün cayma AB kaynağında yazılıdır.
- Ülkeler: Önce DE; aynı tedarikçi başka ülkeye satarsa o ülkeler.
- Yazılım: Returns, tedarikçi koşul kaydı.
- İşlem: Yazılı tedarikçi teyidi. Hukuki görüş bu plan değildir.
- Kanıt: Tedarikçi iade ve garanti yazısı.
- Bağımlılık: P0-01, P0-04.
- Tamamlanma: Tüketici yükümlülüğü ile tedarikçi koşulu yazılı olarak bağlanır.
- Öncelik: P1
- Durum: NOT STARTED

### P1-10 Ülke müşteri hizmeti işletimi

- Tanım: Destek modülü var; ülke kadrosu UNKNOWN.
- Ülkeler: 27.
- Yazılım: `customerSupport.js`, hesap paneli.
- İşlem: Saat, dil, sorumlu. P0-14 ile aynı kapı; bu iş işletim kaydıdır.
- Kanıt: Hizmet kaydı.
- Bağımlılık: P0-14.
- Tamamlanma: Satış açılacak ülkede hizmet kaydı var.
- Öncelik: P1
- Durum: NOT STARTED

## P2 işleri

### P2-01 Eksik locale

- Tanım: `ga`, `mt`, `lb` yok.
- Ülkeler: IE, MT, LU.
- Yazılım: `lib/i18n/types.ts`.
- İşlem: Locale eklemek. İngilizce veya Fransızca tek başına resmi dil kapsamı sayılmaz.
- Kanıt: Locale dosyası ve vitrin kontrolü.
- Bağımlılık: P0-14 hizmet kararı.
- Tamamlanma: Üç locale yüklenir.
- Öncelik: P2
- Durum: NOT STARTED

### P2-02 Çok dilli pazar kaydı

- Tanım: BE yalnızca nl, LU yalnızca fr, FI fi, CY el.
- Ülkeler: BE, LU, FI, CY.
- Yazılım: Market Engine.
- İşlem: İkinci resmi dil seçimi.
- Kanıt: Pazar kaydı ve vitrin dil seçimi.
- Bağımlılık: P2-01 gerekirse.
- Tamamlanma: Ülke resmi dilleri seçilebilir.
- Öncelik: P2
- Durum: NOT STARTED

### P2-03 Rakip fiyat

- Tanım: 27 ülkede rakip fiyat taraması yok.
- Ülkeler: 27.
- Yazılım: Pricing Engine.
- İşlem: Kaynaklı fiyat gözlemi. Ücretli fiyat servisi alınmaz.
- Kanıt: Tarihli kaynak.
- Bağımlılık: P0-03.
- Tamamlanma: Seçilen ürün için ülke fiyat notu; yoksa UNKNOWN kalır.
- Öncelik: P2
- Durum: NOT STARTED

### P2-04 Bölgesel KDV

- Tanım: Kanarya Adaları, Azorlar gibi bölgesel oranlar tabloda yok. Your Europe standart tablosu da bunları dışarıda bırakır.
- Ülkeler: ES, PT başta; diğer bölge UNKNOWN.
- Yazılım: Tax Engine.
- İşlem: Mali müşavir kapsam kararı. Oran uydurulmaz.
- Kanıt: Resmî bölgesel oran kaynağı.
- Bağımlılık: P0-05.
- Tamamlanma: Bölge satışı ya kapalı kalır ya da onaylı oranla açılır.
- Öncelik: P2
- Durum: NOT STARTED

### P2-05 Orkestratör bağlantısı

- Tanım: `BUZZARD_ORCHESTRATOR_URL` yoksa `NOT_CONFIGURED`.
- Ülkeler: 27, satış kararı vermez.
- Yazılım: `orchestratorBridge.js`.
- İşlem: Gerekirse bağlamak. Satış kilidinin yerine geçmez.
- Kanıt: Sağlık yanıtı.
- Bağımlılık: Yok.
- Tamamlanma: Yapılandırılmış veya bilinçli olarak kapalı kayıt.
- Öncelik: P2
- Durum: NOT STARTED

## Kaynak ve maliyet

| Hizmet | Zorunluluk | Maliyet | Politika |
| --- | --- | --- | --- |
| Buzzard kendi yazılımı | Evet | Mevcut | Öncelik |
| Açık kaynak | Uygunsa | UNKNOWN | Öncelik |
| Tedarikçi hesabı / API | P0-01 için gerekir | UNKNOWN. NAP API ücreti UNKNOWN | Satın alınmaz |
| Ödeme kuruluşu | Canlı satış için gerekir | UNKNOWN | Satın alınmaz |
| Taşıyıcı API | Canlı kargo için gerekir | UNKNOWN | Satın alınmaz |
| Mali müşavir | Vergi ve OSS için gerekir | UNKNOWN | Bu turda tutulmaz |
| OSS kaydı | UNKNOWN | UNKNOWN | Kayıt yapılmaz |
| Ücretli SaaS | Hayır | — | Alınmaz |

Ücretsiz olduğu kanıtlanmayan hizmet ücretsiz yazılmadı.

## Sıra

Ayrıntı: `EU27_DEPENDENCY_SEQUENCE.md`.

Paralel yürüyebilir: P0-11, P0-12 hazırlığı, P0-13 onay sonrası veri düzeltmesi, P0-14, P1-04, ülke dosyaları.

Başlamaması gerekenler: P0-02 ve P0-03, P0-01 olmadan; P0-09, P0-07 olmadan; P0-10, P0-08 olmadan; P0-15, önceki P0 kapıları olmadan; satış kilidi, kabul kriterleri olmadan.

## Kabul

Ayrıntı: `EU27_ACCEPTANCE_CRITERIA.md`.

Bir ülke satışa hazır sayılmaz; ta ki bağlı tedarikçi, A ürün, alış fiyatı, dropshipping teyidi, onaylı vergi, OSS durumu, ödeme, kargo, iade, takip, GDPR, uyum, para birimi, müşteri hizmeti ve kuru uçtan uca test tamamlanana kadar. Satış kilidi bu planla açılmaz.

## Durma

Plan yazıldı. Uygulama başlamadı. Yeni analiz turu yok. `BUZZARD_SALES_ENABLED = "0"`.
