# AB-27 tedarikçi ve ürün matrisi

Tarih: 19 Aralık 2026, 16:40 (Europe/Berlin)  
Kapsam: 27 AB ülkesi, aynı kanıt standardı  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Bu matris gerçek tedarikçiyi demo tedarikçiden, gerçek ürünü örnek katalog kaydından ayırır. EAN kontrol basamağının geçerli olması, ürünün tedarik edilebilir olduğunu kanıtlamaz.

## Ortak sonuç

| Kalem | Sonuç | Sınıf |
| --- | --- | --- |
| Buzzard’a bağlı gerçek tedarikçi | 0 | D |
| Araştırma kaydı | `RESEARCH_NOT_CONNECTED`, 85 aday, `VERIFIED: 0` | D bağlantı |
| Kamuya açık katalog | Önceki Almanya denetiminde yerel ve canlı `/api/catalog/products` toplamı 0 | D |
| Vitrin dosyası | 15 SKU `BUZ-AUTO-000001`–`000015`, `supplier_id` `SUP-DEMO-001` | C |
| Sınıf A ürün | 0 | — |
| Net alış fiyatı | Hiçbir ülke ve ürün için yok | UNKNOWN |

Kaynaklar: `docs/catalog-expansion/b2b-supplier-research/SUPPLIER_REGISTRY.json`, `data/buzzard_products.json`, `audit-output/germany-first-sale/GERMANY_FIRST_REAL_PRODUCT_SUPPLIER_AUDIT.md`, `audit-output/germany-first-sale/GERMANY_FIRST_REAL_SUPPLIER_AND_PRODUCT_DISCOVERY.md`.

## Demo kayıtlar — sınıf C

| Kayıt | Ne olduğu | Neden gerçek sayılmadı |
| --- | --- | --- |
| `BUZ-AUTO-000001` ve diğer 14 SKU | Vitrin test ürünü. Örnek ad: “Premium Bremsscheibe Testprodukt”. | `SUP-DEMO-001`. Gerçek stok ve alış fiyatı yok. |
| `SUP-DEMO-001` | Demo tedarikçi kimliği. Üretim koruması bunu TEST ONLY sayar. | `server/lib/supplier/supplierProductionGuard.js` |
| Mock adaptör `MOCK-001`, `MOCK-002` | Test adaptörü | Canlı değil |

Demo EAN değerleri gerçek ürün kanıtı değildir.

## Almanya — önceki keşif, sınıf B, bağlantı yok

Bu satırlar Almanya keşif raporundan alındı. Bu turda yeni tedarikçi hesabı açılmadı. NAP teklif e-postası gönderilmedi.

| Tedarikçi | Ülke kaydı | Dropshipping iddiası | Ürün | EAN | Stok | Alış fiyatı | Buzzard bağlantısı | Sınıf |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NAP carPARTS GmbH, Nordhorn | Almanya | B2B sayfası ve broşür: evet, nötr paket iddiası | CAK10690 katalizör | 4064558034081, kontrol basamağı geçerli | Kamu sayfasında stok yazısı | UNKNOWN. Kamu fiyatı brüt perakende | Yok | B |
| NAP carPARTS GmbH | Almanya | Aynı | CAF10007 | 4064558025416, kontrol basamağı geçersiz | Kamu sayfası | UNKNOWN | Yok | B ürün, EAN kusurlu |
| NAP carPARTS GmbH | Almanya | Aynı | CAK10672 | 4064558033909, kontrol basamağı geçersiz | Kamu sayfası | UNKNOWN | Yok | B ürün, EAN kusurlu |
| BUGIAD GmbH, Neuwied | Almanya | Ana sayfa: müşteriye doğrudan gönderim | 82689 | UNKNOWN | “Auf Lager” | UNKNOWN | Yok | B |
| BUGIAD GmbH | Almanya | Aynı | 82091 | UNKNOWN | Sayfa görüldü | UNKNOWN | Yok | B |
| IPC AutomotiveB2B / IPC Automotive Technology Europe S.L.U. | Sicil İspanya, Ontinyent | Kurumsal sayfa: dropshipping iddiası | Somut ürün yok | UNKNOWN | Girişsiz görünmüyor | UNKNOWN | Yok | Tedarikçi B, ürün D |
| PREXAparts / Brechmann Handels GmbH & Co. KG | Almanya | Koşullu | Somut ürün yok | UNKNOWN | UNKNOWN | UNKNOWN | Yok | Tedarikçi B, ürün D |
| Inter Cars Deutschland GmbH | Almanya sitesi | Son müşteri dropshipping yazısı görülmedi | Yok | UNKNOWN | UNKNOWN | UNKNOWN | Yok | D |

NAP B2B AGB ile B2B sayfası ödeme ve teslim konusunda çelişir. Hangisinin Buzzard’a uygulanacağı `UNKNOWN`. Ayrıntı: `audit-output/germany-first-sale/NAP_CAK10690_B2B_OFFER_REQUEST.md`. Taslak gönderilmedi.

IPC Almanya shopu bu turda yeniden açıldı: https://automotiveb2b.de/. Sayfa Almanya anakarasında ücretsiz teslimat, kayıtlı müşteriye kapalı arama ve Ontinyent deposu yazar. Ürün fiyatı ve stok girişsiz görünmez. Bu sayfa diğer AB ülkelerine teslimat kanıtı değildir.

## Ülke matrisi

| Kod | Ülke | Bağlı gerçek tedarikçi | Yerel B2B kanıtı | Dropshipping | Gerçek ürün | EAN / stok / alış | Entegrasyon | Sınıf |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DE | Almanya | 0 | NAP, BUGIAD, PREXAparts, IPC şirket sayfaları | NAP ve BUGIAD iddiası, Buzzard siparişi yok | CAK10690 ve diğer B adayları | CAK10690 EAN geçerli; alış UNKNOWN | Canlı API yok | B kısmi, A yok |
| FR | Fransa | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| IT | İtalya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| ES | İspanya | 0 | IPC sicili İspanya’da; İspanya pazar kanıtı değil | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| NL | Hollanda | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| BE | Belçika | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| LU | Lüksemburg | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| AT | Avusturya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| PL | Polonya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| CZ | Çekya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| SK | Slovakya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| HU | Macaristan | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| SI | Slovenya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| HR | Hırvatistan | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| RO | Romanya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| BG | Bulgaristan | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| GR | Yunanistan | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| CY | Kıbrıs | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| MT | Malta | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| DK | Danimarka | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| SE | İsveç | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| FI | Finlandiya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| EE | Estonya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| LV | Letonya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| LT | Litvanya | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| IE | İrlanda | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |
| PT | Portekiz | 0 | Bu turda yerel tarama yok | Doğrulanmadı | Yok | UNKNOWN | Yok | D |

Almanya dışındaki 26 ülke için yerel tedarikçi listesi uydurulmadı. Ortak kontrol uygulandı; ticari alanlar `UNKNOWN` / sınıf D kaldı.

## Entegrasyon

| Yol | Buzzard durumu | Dış bağımlılık |
| --- | --- | --- |
| API | `server/lib/supplier/apiSupplierAdapter.js` kuru çalışma | Tedarikçi kimlik bilgisi yok |
| XML | `xmlSupplierAdapter.js` kuru çalışma | Canlı uç yok |
| CSV | `csvSupplierAdapter.js` kuru çalışma | Canlı dosya yok |
| Gerçek bağlayıcı | `realSupplierConnector.js` varsayılan kuru çalışma; canlı içe aktarma `REAL_SUPPLIER_LIVE_IMPORT` ve güvenlik kapısına bağlı | Hesap ve anahtar yok |
| NAP API | Tedarikçi sayfasında anlatılır | Buzzard anahtarı yok; ücretli erişim alınmadı |
| IPC API / SFTP | Kurumsal sayfada iddia | Buzzard anahtarı yok |
| Inter Cars | Önceki denetim: `server/` altında adaptör yok | Hesap yok |

## Sonuç

Hiçbir AB-27 ülkesi için gerçek, bağlı ve fiyatı bilinen tedarik zinciri yoktur. Almanya tek kısmi kanıt ülkesidir ve o kanıt da sınıf B’dir. Diğer 26 ülke tedarikçi ve ürün alanında sınıf D’dir.
