# Almanya ilk gerçek tedarikçi ve ürün keşfi

Tarih: 19 Aralık 2026, 16:10 (Europe/Berlin)  
Dal: `cursor/germany-catalog-cart-c293`  
Önceki denetim: `audit-output/germany-first-sale/GERMANY_FIRST_REAL_PRODUCT_SUPPLIER_AUDIT.md`  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"` (`render.yaml` satır 118 ve 233).

Bu çalışma yalnızca araştırma ve raporlamadır. Kod değiştirilmedi. PIM veya veritabanına yazılmadı. Ürün içe aktarılmadı. Tedarikçiye sipariş verilmedi. Hesap açılmadı. Ücretli hizmet veya API satın alınmadı. API anahtarı veya gizli bilgi oluşturulmadı. Commit, push, merge veya deploy yapılmadı. Phase 1, Phase 2 ve İsviçre dosyalarına dokunulmadı.

Kaynak kuralı: yalnızca resmi sayfa, impressum, AGB veya resmi ürün sayfasında görülen bilgi yazıldı. Görülmeyen alan `UNKNOWN` bırakıldı. Arama özeti tek başına kanıt sayılmadı. Üçüncü taraf sayfalar (daparto, Amplifa, CATAMA, retailhub, ZYNQ) tedarikçi koşulu olarak kullanılmadı.

Önceki denetim sonucu değişmedi: Buzzard içinde bağlı gerçek tedarikçi **0**, gerçek katalog **0**. Araştırma kaydı `docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json` hâlâ `RESEARCH_NOT_CONNECTED`, 85 aday, `VERIFIED: 0`.

## Sonuç

**Sınıf A aday yok.**

Hiçbir tedarikçi Buzzard hesabına bağlı değil. Hiçbir ürün için Buzzard alış fiyatı, B2B stok tarihi ve dropshipping sipariş kanıtı birlikte yok. Bu yüzden hiçbir ürün ilk satış ürünü olarak önerilmedi. Kâr hesabı yapılmadı.

| Sınıf | Anlam | Bu tur |
| --- | --- | --- |
| A | Şirket, ürün, stok, fiyat, dropshipping ve Almanya teslimatı kanıtlanmış | **0** |
| B | Gerçek tedarikçi ve ürün var; bazı ticari koşullar doğrulanmamış | 5 ürün adayı, 4 tedarikçi |
| C | Demo, test, örnek veya yalnızca katalog tanıtımı | Buzzard içindeki 15 demo/test SKU; bu turda yeni C ürünü eklenmedi |
| D | Kanıt yetersiz veya tedarikçi bağlantısı yok | Inter Cars dropshipping kanıtı yok; GRANIT Partnershop Buzzard bağlantısı yok; PREXAparts ve IPC için somut ürün sayfası yok |

B sınıfı aday A olarak gösterilmedi.

## Fiyat politikası

Hesap için gereken belgeler yok. Politika yalnızca eşik olarak kaydedildi:

- `server/lib/pricing.js`: varsayılan markup %38, minimum marj %12.
- `docs/BUZZARD_INTELLIGENCE.md`: net kâr €0,50 altı `REJECT`.
- `lib/checkout/shipping.ts`: müşteriye standart kargo 5,99 EUR, 79 EUR üzeri ücretsiz. Bu, Buzzard’ın müşteriden aldığı tutardır. Tedarikçi kargo maliyeti değildir.

Gerçek alış fiyatı olmadığı için satış fiyatı, net kâr ve kârlılık yazılmadı. Hepsi `UNKNOWN`.

## Faz 1 — Tedarikçi araştırması

### 1. NAP carPARTS GmbH

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | NAP carPARTS GmbH, Otto-Hahn-Straße 52–54, 48529 Nordhorn. Amtsgericht Osnabrück, HRB 217185. USt-ID DE349591881. Temsil: Christian Lübke. | https://www.nap-carparts.com/impressum/ |
| Resmî site | https://www.nap-carparts.com/ | impressum ve B2B sayfası |
| Almanya’ya teslimat | Evet. Almanya için iş müşterisi kargo tablosu yayımlanmış. | https://www.nap-carparts.com/versandkosten/ |
| B2B hesap | Gewerbe, Kfz-Teile alanında faaliyet ve Gewerbenachweis ile başvuru. Freischaltung sonrası bireysel net fiyat. | https://www.nap-carparts.com/b2b/ |
| Dropshipping | B2B sayfası: sipariş müşteri teslimat adresine doğrudan gider. Broşür: nötr paket ve bayinin gönderici bilgisi. | B2B sayfası; https://www.nap-carparts.com/media/NAP_carPARTS_aktuelle_Broschuere_de.pdf |
| Katalog bağlantısı | API ile canlı stok ve sipariş. TecDoc Premier Data Supplier. XML/CSV: `UNKNOWN`. | B2B sayfası |
| Gerçek stok ve fiyat | Kamu ürün sayfasında stok adedi ve brüt perakende fiyat görünüyor. Buzzard net alış fiyatı `UNKNOWN`. | ürün sayfaları, 19 Aralık 2026 |
| Müşteri adresine gönderim | Dropshipping metninde evet. Buzzard siparişi ile denenmedi. | B2B sayfası |
| Nötr veya Buzzard markalı gönderim | Broşür ve İngilizce sayfa: nötr paket, bayinin göndericisi. Buzzard için yazılı teyit yok. | broşür |
| Kargo ve süre | İş müşterisi, Almanya, KDV hariç: standart 6,64 €, büyük 16,72 €, Sperrgut 16,72 €, NachtExpress 26,95 €. Hafta içi 13:00’e kadar stoktaki mal aynı gün çıkar. B2B sayfası stoktaki sipariş için genelde 48 saat der. Ürün sayfaları 1–2 iş günü der. | Versandkosten ve ürün sayfaları |
| İade ve garanti | Tüketici Widerruf 14 gün; iade kargosu tüketiciye ait. B2B AGB ayrı belgedir. B2B AGB madde 11.3: üretilen mallarda garanti, aksi yazılmadıkça ilk fatura tarihinden itibaren 3 ay. Madde 11.10: garanti dışı iade bildirimi fatura tarihinden itibaren 3 iş günü; şirket reddedebilir veya düşük değerle alacak yazabilir. Madde 19.4: aksi yazılmadıkça teslim ex works. Madde 19.6: aksi yazılmadıkça ödeme irrevocable letter of credit. B2B sayfası ise hesap sonrası Kauf auf Rechnung der. Bu iki metin çelişiyor. Hangisinin Buzzard’a uygulanacağı `UNKNOWN`. | https://www.nap-carparts.com/widerrufsbelehrung/ ; https://www.nap-carparts.com/media/NAP-carPARTS-AGB-de.pdf |
| Minimum sipariş / ön ödeme | B2B sayfası: Mindestumsatz ve Mindestbestellwert yok. Ön ödeme şartı: B2B sayfası fatura der, AGB letter of credit der. Kesin koşul `UNKNOWN`. | B2B sayfası ve B2B AGB |
| Ücretli üyelik / API aboneliği | `UNKNOWN`. Kamu sayfasında API ücreti yazmıyor. | — |
| Buzzard bağlantısı | Yok. Hesap açılmadı. | bu çalışma |

Sınıf: tedarikçi olarak **B**. Şirket ve kamu koşulları var. Buzzard hesabı, net fiyat ve dropshipping siparişi yok.

### 2. BUGIAD GmbH

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | BUGIAD GmbH, Carl-Borgward-Straße 20, 56566 Neuwied. Amtsgericht Montabaur, HRB 14173. USt-ID DE 813 109 119. Geschäftsführer: Wolfgang Kosak. | https://bugiad.de/impressum/ |
| Resmî site | https://bugiad.de/ ve B2B shop https://shop.bugiad.de/ | impressum ve shop |
| Almanya’ya teslimat | Evet. Almanya DPD, 30 kg’a kadar 7,95 €, 1–2 iş günü. Fiyatlar KDV dahil yazılmış. Geçerlilik 01.01.2026. | https://shop.bugiad.de/versandkosten |
| B2B hesap | Shop yalnızca Gewerbetreibende, Einzelhändler ve kurumlara açık. Tüketici satışı yok. Hesap şartlarının tamamı `UNKNOWN`. | shop başlığı |
| Dropshipping | Ana sayfa: “Direktversand an Ihre Kunden”. Nötr paket: `UNKNOWN`. | https://bugiad.de/ |
| Katalog bağlantısı | API, XML, CSV: `UNKNOWN`. | — |
| Gerçek stok ve fiyat | Ürün sayfasında “Auf Lager” görünüyor. Fiyat girişsiz görünmüyor. Alış fiyatı `UNKNOWN`. | ürün sayfaları |
| Müşteri adresine gönderim | Dropshipping cümlesi var. AGB teslimatı “ab Lager” ve müşteri talebiyle başka adrese Versendungskauf olarak tanımlıyor. Dropshipping’in AGB’de ayrıca yazıldığı görülmedi. | https://shop.bugiad.de/agb |
| Nötr gönderim | `UNKNOWN`. Private Label ana sayfada geçiyor; bu, paket üzerindeki gönderici kanıtı değildir. | ana sayfa |
| Kargo ve süre | Almanya 7,95 € / 1–2 iş günü, sipariş kesimi 16:00. NOX 17,95 €, 10 kg’a kadar. | Versandkosten |
| İade ve garanti | AGB Stand 02/2017. Mängel için yasal kurallar, açık ayıp 2 hafta içinde yazılı bildirim. Mängel taleplerinin zamanaşımı teslimden itibaren 1 yıl. Tüketici Widerruf yok, çünkü satış yalnızca işletmeye. Garanti süresi ayrıca `UNKNOWN`. Ana sayfa Gewährleistungsanträge’nin 24 saat içinde işlendiğini söyler. | AGB ve ana sayfa |
| Minimum sipariş / ön ödeme | AGB: fiyat hemen muaccel. Şirket her zaman Vorkasse isteyebilir. Minimum sipariş `UNKNOWN`. | AGB § 5 |
| Ücretli üyelik | `UNKNOWN`. | — |
| Buzzard bağlantısı | Yok. | bu çalışma |

Sınıf: tedarikçi olarak **B**. PKW, NKW ve LKW parçası var. Fiyat ve EAN kamu sayfasında yok.

### 3. IPC AutomotiveB2B / AutomotiveB2B

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | IPC Automotive Technology Europe S.L.U., Camí Vell de Xàtiva 29-C, 46870 Ontinyent (Valencia), İspanya. CIF B98723786. Valencia ticaret sicili: Band 9945, Buch 7227, Blatt 76, Abteilung 8, Seite V-164723. | https://automotiveb2b.com/de/aviso-legal/ |
| Resmî site | https://automotiveb2b.com/de/ ve Almanya shop https://automotiveb2b.de/ | aynı şirket bilgisi shop altında da var |
| Almanya’ya teslimat | Evet. Zone 02 içinde Deutschland. Almanya shop: Almanya anakarasında ücretsiz kargo. 16:00’dan önce onaylanan sipariş aynı gün Ontinyent deposundan çıkar. | https://automotiveb2b.de/ |
| B2B hesap | Yalnızca profesyoneller. Kayıt tek başına yetkili bayi yapmaz. Açık kabul gerekir. | aviso legal |
| Dropshipping | Kurumsal sayfa, e-ticaret için: API ve SFTP ile saatlik stok/fiyat, dropshipping. Kapıya teslim, takip, POD, AB içi DDP. | https://automotiveb2b.com/de/ |
| Katalog bağlantısı | API ve SFTP iddiası kurumsal sayfada. XML/CSV ayrıntısı `UNKNOWN`. | kurumsal sayfa |
| Gerçek stok ve fiyat | Girişsiz ürün fiyatı ve stok görülmedi. `UNKNOWN`. | Almanya shop, arama kayıtlı müşteriye kapalı |
| Müşteri adresine gönderim | Almanya shop: “Ihr Unternehmen oder an die angegebene Adresse”. | https://automotiveb2b.de/ |
| Nötr gönderim | `UNKNOWN`. | — |
| Kargo ve süre | Almanya anakarası ücretsiz. Gün sayısı `UNKNOWN`. | Almanya shop |
| İade ve garanti | Almanya sayfasında süre yok. Fransız shop SSS 30 gün uyumsuz iade der; bu metin Almanya shopunda doğrulanmadı. Almanya için `UNKNOWN`. | — |
| Minimum sipariş | Almanya shop ücretsiz kargoyu minimum tutara bağlamıyor. Minimum sipariş ayrıca `UNKNOWN`. | Almanya shop |
| Ücretli üyelik | Fransız SSS “Sign up for free” der. Almanya için ücret `UNKNOWN`. API ücreti `UNKNOWN`. | — |
| Buzzard bağlantısı | Yok. | bu çalışma |

Sınıf: tedarikçi olarak **B**. Şirket, Almanya teslimatı ve dropshipping iddiası resmi sayfada var. Somut ürün, fiyat ve stok yok.

### 4. PREXAparts / Brechmann Handels GmbH & Co. KG

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | Brechmann Handels GmbH & Co. KG. Impressum: Sunderweg 3, 33649 Bielefeld. Amtsgericht Bielefeld, HRA 13680. Komplementärin: Brechmann Geschäftsführung GmbH, HRB 35748. Geschäftsführer: Andreas Jedaschko, Sven Posmetni, Florian Wiegandt. Aynı sitede Sunderweg 10 da geçiyor. | https://prexaparts.com/impressum/ |
| Resmî site | https://prexaparts.com/ | impressum |
| Almanya’ya teslimat | Händlerportal SSS: Almanya içinde çoğunlukla 1–2 iş günü. Lojistik sayfası: 15:00’e kadar sipariş aynı gün çıkabilir. | https://prexaparts.com/haendlerportal/ ; https://prexaparts.com/logistik/ |
| B2B hesap | Ticaret unvanı, sicil, kuruluş yılı, USt-ID, web sitesi, iletişim ve Handelsregisterauszug PDF. Yalnızca ticari müşteri. | Händlerportal |
| Dropshipping | Koşullu. “Sofern Art, Umfang und Wirtschaftlichkeit passen.” Nötr veya bayi markası. Lojistik sayfası anonim dropshipping için “bestimmte Voraussetzungen” der. | Händlerportal ve lojistik |
| Katalog bağlantısı | TecCom, webshop ve API. XML/CSV: `UNKNOWN`. | Händlerportal |
| Gerçek stok ve fiyat | Girişsiz ürün fiyatı görülmedi. `UNKNOWN`. | — |
| Müşteri adresine gönderim | Dropshipping metninde var, uygunluk incelemesine bağlı. | Händlerportal |
| Nötr gönderim | Metinde var, koşullu. | Händlerportal |
| Kargo ücreti | `UNKNOWN`. 99 € üzeri ücretsiz kargo ve 180 gün iade cümlesi Händlerportal’da bir partner shop tanıtımının içindedir. PREXAparts’ın kendi tarifesi olarak yazılmadı. | Händlerportal |
| İade | SSS: iade mümkün, ayrıntı temsilciyle. Süre `UNKNOWN`. | Händlerportal |
| Minimum sipariş | SSS: Mindestabnahmemenge yok. Ön ödeme `UNKNOWN`. | Händlerportal |
| Ücretli üyelik | `UNKNOWN`. | — |
| Telefon çelişkisi | Impressum +49 521 97242-0. SSS +49 (0) 202 696 00 660. Hangisinin güncel olduğu `UNKNOWN`. | impressum ve Händlerportal |
| Buzzard bağlantısı | Yok. | bu çalışma |

Sınıf: tedarikçi olarak **B**, dropshipping ise koşullu ve henüz Buzzard için onaylanmamış. Somut ürün yok. Bu yüzden ürün tarafında PREXAparts **D**.

### 5. Inter Cars

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | Almanya sitesi: Inter Cars Deutschland GmbH, Westhafenstraße 1, 13353 Berlin. Telefon +49 (202) 75855610. Araştırma kaydındaki unvan Inter Cars S.A. İki unvanın ilişki belgesi bu turda ayrıca çekilmedi. | https://intercars.de/de/kontakt |
| Resmî site | https://intercars.de/de | aynı |
| Almanya’ya teslimat | Şirket sayfası Werkstätten ve Händler’e Almanya genelinde tedarik der. Son müşteri adresine dropshipping yazısı görülmedi. | https://intercars.de/de |
| B2B hesap | e-Katalog erişimi satış temsilcisi veya iletişim sonrası. | https://intercars.de/de/intercars-e-katalog |
| Dropshipping | Resmî Almanya ve API sayfalarında görülmedi. `UNKNOWN`. Üçüncü taraf dropshipping iddiası kullanılmadı. | — |
| Katalog bağlantısı | API JSON. CSV: ProductInformation (EAN dahil), WholesalePricing, Stock. Dosyalar günlük. Stok dosyası daha sık güncellenebilir. | https://intercars.com/en/business-solutions-inter-cars/business-services/software/api-and-csv-employee-inter-cars |
| Gerçek stok ve fiyat | Mevcut müşteri ve şifre gerekir. Buzzard’da yok. `UNKNOWN`. | API/CSV sayfası |
| Müşteri adresine gönderim | `UNKNOWN`. | — |
| Nötr gönderim | `UNKNOWN`. | — |
| Kargo ve süre | Almanya için yayımlanmış tarife bu turda görülmedi. `UNKNOWN`. | — |
| İade ve garanti | `UNKNOWN`. | — |
| Minimum sipariş | `UNKNOWN`. | — |
| Ücretli üyelik / API | API kullanımı ücretsiz. Entegrasyon maliyeti müşteriye ait. Sorgu limiti varsayılan 600/dakika. CSV/API aktivasyonu mevcut müşteri ve Help Center talebi ister. | API/CSV sayfası |
| Buzzard bağlantısı | Yok. `server/` altında Inter Cars adaptörü önceki denetimde yoktu. | önceki denetim |

Sınıf: **D** ilk satış bağlantısı için. Şirket gerçek. Dropshipping, Almanya müşteri kargosu, fiyat ve stok kanıtı yok. Araştırma kaydında `PARTIALLY_VERIFIED` olması bağlantı değildir.

### 6. GRANIT Parts / Wilhelm Fricke SE

| Alan | Bulgu | Kaynak |
| --- | --- | --- |
| Gerçek şirket | Partnershop sayfası: © Wilhelm Fricke SE 2026. Satış yalnızca iş müşterisine. Telefon +49-4281-712-712. Impressum bu turda ayrıca açılmadı. Tam sicil `UNKNOWN`. | https://www.granit-parts.eu/e/service/partnershop-dealer-2024 |
| Model | Fachhändler için kendi logolu Partnershop. Bu, Buzzard’ın kendi mağazasına API ile dropshipping kanıtı değildir. | aynı sayfa |
| Almanya teslimatı, fiyat, stok, API, iade | `UNKNOWN`. | — |
| Buzzard bağlantısı | Yok. | bu çalışma |

Sınıf: **D**. Traktör/tarım önceliği için bakıldı. İlk satış tedarikçisi olarak seçilmedi.

Lastik için ayrı bir B2B dropshipping sözleşmesi bu turda resmi sayfadan doğrulanmadı. Lastik tedarikçisi `UNKNOWN` kaldı. Inter Cars sortimentinde Reifen geçer; dropshipping kanıtı yoktur.

## Faz 2 — Ürün adayları

Stok kontrol zamanı: 19 Aralık 2026, yaklaşık 16:10 (Europe/Berlin).  
EAN kontrolü: `server/lib/productValidator.js` içindeki `validateEan`. Geçerli kontrol basamağı ürünün tedarik edilebilir olduğunu kanıtlamaz.

Kamu NAP fiyatları **perakende brüt fiyattır**, KDV dahil. Bunlar Buzzard alış fiyatı değildir. Alış fiyatı `UNKNOWN`.

### Aday 1 — NAP CAK10690

| Alan | Bulgu |
| --- | --- |
| Ürün adı | NAP carPARTS Katalysator – CAK10690 |
| Üretici / marka | Sayfa markası NAP carPARTS. GPSR üretici: NAP Manufaktur GmbH, Nordhorn. |
| Üretici ürün numarası | CAK10690. OE: SEAT, SKODA, VW 036253020JX, 036253020PX. |
| EAN/GTIN | 4064558034081. Sayfada “EAN: 4064558034081”. `validateEan`: geçerli kontrol basamağı. |
| Görsel | https://www.nap-carparts.com/media/NAP-carPARTS-CAK10690_01.webp (HTTP 200) |
| Kaynak | https://www.nap-carparts.com/nap-carparts-katalysator-cak10690/ |
| Tedarikçi ürün numarası | CAK10690 |
| Alış fiyatı | `UNKNOWN`. Kamu fiyatı 197,00 €, KDV dahil, kargo hariç. |
| Stok | “2 vorrätig”. Kontrol: 19 Aralık 2026, 16:10 (Europe/Berlin). Bu, kamu shop stoğudur. B2B depo stoğu ayrıca `UNKNOWN`. |
| Almanya müşteri kargosu | İş müşterisi standart Almanya 6,64 € KDV hariç, Versandklasse Standard ise. Bu SKU’nun Standard mı Groß mü olduğu sayfada “Versandklasse: Standard” yazar. Dropshipping kargosunun aynı tarife olduğu yazılı teyit edilmedi. |
| Teslimat süresi | Sayfa: 1–2 Werktage. |
| İade | Tüketici 14 gün. B2B iade: AGB 11.10, 3 iş günü bildirim, kabul zorunlu değil. Bu SKU için ayrı iade satırı yok. |
| Sipariş edilebilirlik kanıtı | Kamu sayfası stok ve fiyat gösteriyor. Buzzard’ın B2B sipariş verebildiği kanıtlanmadı. Hesap yok. |
| Sınıf | **B** |

### Aday 2 — NAP CAF10007

| Alan | Bulgu |
| --- | --- |
| Ürün adı | NAP carPARTS Abgasrohr – CAF10007 |
| Üretici / marka | NAP carPARTS / NAP Manufaktur GmbH |
| Üretici ürün numarası | CAF10007. OE Mitsubishi MR340605, MR431670, MR912132. |
| EAN/GTIN | 4064558025416. `validateEan`: `invalid_ean_checksum`. Kontrol basamağı geçersiz. |
| Görsel | https://www.nap-carparts.com/media/NAP-carPARTS-CAF10007_01.webp (HTTP 200) |
| Kaynak | https://www.nap-carparts.com/nap-carparts-abgasrohr-caf10007/ |
| Tedarikçi ürün numarası | CAF10007 |
| Alış fiyatı | `UNKNOWN`. Kamu fiyatı 80,09 €, KDV dahil. |
| Stok | “3 vorrätig”. Kontrol: 19 Aralık 2026, 16:10 (Europe/Berlin). |
| Kargo | Versandklasse Standard. İş müşterisi standart Almanya tarifesi 6,64 € KDV hariç. Dropshipping’e uygulanacağı `UNKNOWN`. |
| Teslimat | 1–2 Werktage |
| İade | Aday 1 ile aynı: B2B koşulu AGB’ye bağlı, bu SKU için ayrı satır yok. |
| Sipariş kanıtı | Kamu sayfası stok gösteriyor. B2B sipariş kanıtı yok. |
| Sınıf | **B**. EAN kontrol basamağı hatalı olduğu için kimlik verisi zayıf. |

### Aday 3 — NAP CAK10672

| Alan | Bulgu |
| --- | --- |
| Ürün adı | NAP carPARTS Katalysator – CAK10672 |
| Üretici / marka | NAP carPARTS / NAP Manufaktur GmbH |
| Üretici ürün numarası | CAK10672 |
| EAN/GTIN | 4064558033909. `validateEan`: `invalid_ean_checksum`. |
| Görsel | https://www.nap-carparts.com/media/NAP-carPARTS-CAK10672_01.webp (HTTP 200) |
| Kaynak | https://www.nap-carparts.com/nap-carparts-katalysator-cak10672/ |
| Tedarikçi ürün numarası | CAK10672 |
| Alış fiyatı | `UNKNOWN`. Kamu fiyatı 272,11 €, KDV dahil. |
| Stok | “2 vorrätig”. Kontrol: 19 Aralık 2026, 16:10 (Europe/Berlin). |
| Kargo / süre | Versandklasse Standard. 1–2 Werktage. |
| İade | B2B koşulu bu SKU için ayrıca yazılmamış. |
| Sipariş kanıtı | Kamu sayfası stok gösteriyor. B2B sipariş kanıtı yok. |
| Sınıf | **B**. EAN kontrol basamağı hatalı. |

Not: NAP yapılandırılmış verisinde kargo 0 € ve transit 3–14 gün geçiyor. Görünen sayfa “zuzüglich Lieferkosten” ve “1–2 Werktage” diyor. Versandkosten tablosu iş müşterisi için 6,64 € diyor. Hesapta yapılandırılmış veri kullanılmadı. Çelişki `UNKNOWN` olarak bırakıldı.

### Aday 4 — BUGIAD 82689

| Alan | Bulgu |
| --- | --- |
| Ürün adı | Ladeluftschlauch |
| Üretici / marka | BUGIAD. Sayfa markayı ayrıca “üretici” diye ayırmıyor. Üretici tüzel kişilik `UNKNOWN`. |
| Üretici ürün numarası | BUGIAD Nr. 82689. OE VAG 7L6145738A. |
| EAN/GTIN | Sayfada yok. `UNKNOWN`. |
| Görsel | https://shop.bugiad.de/img/artikel/82689.jpg (HTTP 200) |
| Kaynak | https://shop.bugiad.de/artikel/82689 |
| Tedarikçi ürün numarası | 82689 |
| Alış fiyatı | `UNKNOWN`. Girişsiz fiyat yok. |
| Stok | “Auf Lager”. Adet yok. Kontrol: 19 Aralık 2026, 16:10 (Europe/Berlin). |
| Kargo | Almanya 7,95 €, sayfa “inkl. MwSt.” der. 0,47 kg, 30 kg sınırının altında. |
| Teslimat | 1–2 Werktage, sipariş kesimi 16:00. |
| İade | AGB: işletmeler arası, tüketici Widerruf yok. Mängel süresi 1 yıl. Bu SKU için ayrı iade satırı yok. |
| Sipariş kanıtı | Shop “Auf Lager” gösteriyor. Fiyat ve sepet girişi görülmedi. Buzzard hesabı yok. |
| Sınıf | **B** |

Uyum: Audi Q7, VW Touareg, VW Sharan. Touareg binek/SUV; Sharan binek. Ticari araç kanıtı bu SKU’da yok.

### Aday 5 — BUGIAD 82091

| Alan | Bulgu |
| --- | --- |
| Ürün adı | Ladeluftschlauch |
| Marka | BUGIAD |
| Üretici ürün numarası | 82091. OE Audi 4G0145738AA. |
| EAN | `UNKNOWN` |
| Görsel | Sayfa `/img/artikel/82091.jpg` istiyor. Doğrudan istek HTTP 404 döndü. Görsel kaynağı doğrulanamadı. |
| Kaynak | https://shop.bugiad.de/artikel/82091 |
| Alış fiyatı | `UNKNOWN` |
| Stok | “Auf Lager”. Adet yok. Kontrol: 19 Aralık 2026, 16:10 (Europe/Berlin). |
| Ağırlık | 0,56 kg |
| Kargo / süre | Almanya 7,95 €, 1–2 iş günü, tabloya göre. |
| İade | AGB genel. SKU satırı yok. |
| Sipariş kanıtı | Stok yazısı var. Fiyat yok. |
| Sınıf | **B** |

BUGIAD 87630 (VW Crafter, OE 2E0145828B) arama sonucunda “Auf Lager” göründü. Ürün sayfası bu turda ayrıca açılmadı. Bu yüzden ticari araç adayı olarak sıralamaya alınmadı. Durumu `UNKNOWN`.

PREXAparts, IPC ve Inter Cars için girişsiz, EAN ve stok gösteren ürün sayfası bulunamadı. Bu tedarikçilerin ürün adayı **D**.

## Faz 3 — Ticari hesap

Hiçbir aday için gerçek alış fiyatı belgesi yok. Kamu brüt fiyat alış fiyatı sayılmadı.

| Kalem | Değer |
| --- | --- |
| Müşteri satış fiyatı | `UNKNOWN` |
| Tedarikçi alış fiyatı | `UNKNOWN` |
| Tedarikçi müşteri teslimat kargosu | NAP ve BUGIAD için yayımlanmış tarife var. Dropshipping siparişine uygulanacağı yazılı teyit yok. IPC Almanya anakarası ücretsiz diyor; ürün yok. |
| Ödeme / pazar yeri komisyonu | `UNKNOWN` |
| İade rezervi | `UNKNOWN` |
| Diğer zorunlu maliyet | `UNKNOWN` |
| Tahmini net kâr | `UNKNOWN` |

Kâr hesaplanmadı. Kârsız ürün ilk ürün olarak önerilmedi. Kârlı ürün de önerilmedi, çünkü kâr bilinmiyor.

NAP B2B AGB madde 11.3’teki 3 aylık garanti, Buzzard’ın tüketiciye karşı 2 yıllık yasal sorumluluğuyla ayrıca incelenmedi. Bu hukuki boşluk ilk satışı engeller. Bu rapor hukuki görüş değildir.

## Faz 4 — Sıralama

### En güçlü 3 tedarikçi

1. **NAP carPARTS GmbH — B.** Alman şirket, impressum, B2B dropshipping, API, yayımlanmış iş müşterisi kargosu, kamu ürün sayfasında stok ve EAN. Eksik: Buzzard hesabı, net alış fiyatı, dropshipping sipariş teyidi, AGB ile B2B sayfası arasındaki ödeme/teslim çelişkisi.
2. **BUGIAD GmbH — B.** Alman şirket, B2B shop, stok yazısı, Almanya kargo tarifesi, dropshipping cümlesi, PKW/NKW/LKW. Eksik: fiyat, EAN, API, nötr gönderim, Buzzard hesabı.
3. **IPC AutomotiveB2B — B.** İspanyol şirket, Almanya shop, ücretsiz Almanya anakara kargosu, dropshipping ve API/SFTP iddiası. Eksik: somut ürün, fiyat, stok, iade süresi, nötr gönderim, Buzzard hesabı.

PREXAparts dördüncü sırada kalır: şirket gerçek, dropshipping koşullu, ürün sayfası yok. Inter Cars ve GRANIT bu sıralamada ilk satış tedarikçisi değildir.

### En güçlü 3 ürün

1. **NAP CAK10690 — B.** Geçerli EAN kontrol basamağı, stok “2 vorrätig”, kamu sayfası, görsel, OE numarası, Standard Versandklasse. Alış fiyatı yok.
2. **NAP CAF10007 — B.** Stok “3 vorrätig”, daha düşük kamu fiyatı, görsel. EAN kontrol basamağı geçersiz. Alış fiyatı yok.
3. **BUGIAD 82689 — B.** Stok “Auf Lager”, görsel var, Almanya kargo tarifesi var. Fiyat ve EAN yok.

NAP CAK10672 dördüncü kalır: stok var, EAN kontrol basamağı geçersiz, kamu fiyatı daha yüksek.

Hiçbiri A değildir. Hiçbiri ilk satış ürünü olarak önerilmedi.

## Kapanış

### 1. En güçlü gerçek tedarikçi

**NAP carPARTS GmbH, Nordhorn.** Sınıf B. Onaylanmış tedarikçi değildir.

### 2. En güçlü gerçek ürün

**NAP carPARTS Katalysator CAK10690, EAN 4064558034081.** Sınıf B. İlk satış ürünü olarak önerilmedi. Alış fiyatı ve net kâr `UNKNOWN`.

### 3. Eksik kanıtlar

- Buzzard adına açılmış ve onaylanmış tedarikçi hesabı
- Yazılı B2B net alış fiyatı
- B2B stok adedi ve stok zamanı
- Dropshipping siparişinin müşteri adresine gideceğine dair Buzzard’a özel teyit
- Nötr veya Buzzard gönderici bilgisinin yazılı teyidi
- Dropshipping kargo ücretinin hangi tarifeden kesileceği
- NAP B2B AGB ile B2B sayfası arasındaki ödeme ve teslim çelişkisinin çözümü
- Tüketici iadesinin tedarikçiye nasıl yansıyacağı
- Ödeme komisyonu ve iade rezervi
- BUGIAD için fiyat ve EAN
- IPC, PREXAparts ve Inter Cars için somut ürün
- Inter Cars için Almanya son müşteri dropshipping kanıtı
- CAF10007 ve CAK10672 için geçerli EAN
- API ücretinin olup olmadığı

### 4. İlk satışa engel olan somut koşullar

- `BUZZARD_SALES_ENABLED = "0"` duruyor.
- Bağlı tedarikçi yok.
- Sınıf A ürün yok.
- Alış fiyatı olmadığı için minimum marj %12 ve net kâr €0,50 kontrolü yapılamıyor.
- NAP B2B AGB, garanti dışı iadeyi 3 iş günüyle sınırlıyor ve reddedebilir. Tüketici satışı için bu koşul çözülmeden satış açılamaz.
- NAP B2B AGB aksi yazılmadıkça ex works ve letter of credit diyor. B2B sayfası fatura ve dropshipping diyor. Yazılı sipariş koşulu yok.
- Katalog, PIM ve canlı API’de satılabilir gerçek ürün yok. Önceki denetimdeki 15 SKU demo/test olarak kaldı.

### 5. Bir sonraki tek işlem

NAP carPARTS GmbH’den, hesap açmadan ve sipariş vermeden, CAK10690 için yazılı B2B teklif istemek: net alış fiyatı, stok, dropshipping kargo ücreti, nötr gönderim, ödeme koşulu ve tüketici iadesinin tedarikçiye dönüş şartı. Teklif gelmeden ürün içe aktarılmaz, satış açılmaz, kâr hesaplanmaz.
