# Eksik özellikler ve bağımlılıklar

Mevcut dal HEAD `682e3a5c`. Aşağıdakiler bu dalda klasör olarak yok, envanterde var. Yeni dosya üretilmedi.

| Alan | Kanıt | Bu dal |
|---|---|---|
| Market engine | `lib/market-engine/` 16 dosya | yok |
| Trade route fulfillment | `lib/trade-route-fulfillment/index.ts` var | yok |
| Fulfillment control tower | `lib/fulfillment-control-tower/index.ts` var | yok |
| Customs fulfillment gate | `lib/customs-fulfillment-gate/index.ts` var | yok |
| Agricultural machinery | `server/lib/agriculturalMachinery/` 14 dosya | yok |
| Construction machinery | `server/lib/constructionMachinery/` 23 dosya | yok |
| Vehicle parts intelligence | `server/lib/vehiclePartsIntelligence/engine.js` | yok |
| Machinery domain kit | `server/lib/machineryDomainKit/router.js` | yok |
| Pusat | 84 dosya | yok |
| Orchestrator / BuzzardNative | 248 dosya | yok |

799 import kaydının 30'unda basename yoktu. Bu 30'un hedef klasörü yukarıdaki gibi envanterde duruyor. Eksik dosya diye açılmaz.

Ana modül eşlemesi, bu dalda kodu görülenler ve yalnızca başka dalda görülenler:

- Product, Order, Inventory, Pricing, Supplier, Payment, Logistics, Security: bu dalda karşılık dosyaları var. Tamamlanmış denmedi.
- VAT: sandbox şema ve fiyat motoru başka dalda. Bu dalda ayrı bir VAT motoru kökü doğrulanmadı.
- AI Workforce, Pusat, Orchestrator, Human Approval, merkezi hafıza: onay ve hafıza fonksiyonları başka dalda. Bu dalda yok.
- Customer Service, Marketing, Reporting: bu turda yeni bir eksik kök kanıtlanmadı.
- Multilingual: 30 dil envanteri önceki turda duruyor. Bu turda katalog değiştirilmedi.

Belgede olup kodu bu turda aranmayanlar KANIT YETERSİZ: DHL canlı API, AI Core migration 004–007, worker id biçimi. Belge blob'ları `stage6-archive-docs.json` içindedir.
