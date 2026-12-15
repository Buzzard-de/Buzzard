# Modül eşlemesi

Modül, yol içindeki kanıttan seçildi. Eşleşme yoksa `BELİRLENEMEDİ`. İçerik okundu. Modül, dosya adının çağrışımından uydurulmadı.

| Modül | Yol |
|---|---:|
| BELİRLENEMEDİ | 4.144 |
| Tests | 561 |
| Native Orchestrator | 273 |
| Security / Esat Bey | 255 |
| Logistics / EU27 | 228 |
| Translation / i18n | 208 |
| AI Council | 124 |
| Supplier Integration Engine | 100 |
| Machinery | 87 |
| Reporting / Analytics | 81 |
| Fulfillment | 55 |
| Pusat AI | 44 |
| Commerce Engine | 43 |
| Database | 39 |
| Product Engine | 27 |
| Customer Engine | 26 |
| Customs AI | 23 |
| Storefront | 23 |
| Order Engine | 20 |
| Voice / STT / TTS | 19 |
| Pricing Engine | 18 |
| Market Engine | 16 |
| Inventory Engine | 15 |
| Human Approval Center | 2 |

4.144 yol için hedef klasör seçilmedi. İnceleme veya insan kararı olarak kaldılar.

Product, inventory, pricing ve supplier engine yolları ikinci yığının import ettiği kodlardır. Aktif karşılık `server/lib/pim`, `server/lib/commerce` ve `server/lib/supplier` tarafındadır. İkinci kökler aktif sunucuya bağlanmadı.

Pusat ve Native Orchestrator izole kopyada duruyor. Birbirini require etmiyorlar.
