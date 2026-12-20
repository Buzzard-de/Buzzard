# Bağımlılık haritası

Aktif ağaç, arşiv hariç, `tsc --noEmit` ile 0 hata verdi. Bu, ikinci yığının ve UNKNOWN_REVIEW kopyalarının derleme dışı bırakılmasıyla oldu. Kurallar gevşetilmedi. `strict` duruyor.

## Aktif Pusat bağı

`server/lib/pusat/orchestrator.js` kuyruk, uzman dağıtımı ve kimlik kaydını require eder. `liveCouncilGate.js` aynı dağıtımı, Pusat belleğini, `PRODUCTION_SAFETY_LOCK` ve egress politikasını require eder. Döngüsel require bu iki giriş arasında yok.

Kuyruk `better-sqlite3` ister. Paket yalnızca izole kopyanın `server/node_modules` klasöründedir. Ana deponun `node_modules` klasörüne yazılmadı. Kuyruk geçici bir sqlite dosyası açar. Adı `buzzard_guardian` ile başlayan dosyayı reddeder. Ana `server/data/buzzard.db` açılmadı.

## İkinci yığının çözülmeyen importları

Bu modüller izole kopyada yok. Aktif sisteme eklenmedi:

- `@/lib/product-engine` ve `supplier`, `translations`, `types`, `fixtures`
- `@/lib/inventory-engine` ve `reservation`, `test-fixtures`
- `@/lib/pricing-engine/price`, `shipping`, `types`, `test-fixtures`
- `@/lib/supplier-engine` ve `registry`, `health`, `network`, `internationalOrigin`, `orderSandbox/persistence`, `fixtures`, `testReset`
- `@/lib/marketplace-engine` ve `registry`
- `@/lib/returns-engine/registry`
- `@/lib/carrier-production/adapter`
- `@/lib/tracking-fulfillment/adapter`
- `@/lib/ai-orchestrator/index`
- `@/lib/i18n/international/config` ve `types`
- `@/data/global/market_country_overlay.json`
- `@/data/global/market_engine_extensions.json`
- `@/data/global/order_engine_extensions.json`

Önceki 58 tip hatası bu importlardandır. Dosyalar `archive/held-second-commerce-stack/` altındadır. Aktif derlemede görünmezler. Derlemeye alınırlarsa hatalar geri gelir.

## 77 eski fonksiyon adı

Otomatik geri eklenmedi. Karşılık araması, yeni Pusat kapanışının bu adları çağırmadığını gösterdi. Adapter yazılmadı.

## Konuşma modeli

`data/models/speech/tr_TR-antalia-medium.onnx` git geçmişinde yok. `speakForAgent` `TURKISH_VOICE_MISSING` döner. İndirilmedi. LIVE değil.

## Çift modül

İki sipariş yolu duruyor: aktif `server/lib/commerce/orderService.js` ve tutulan `archive/held-second-commerce-stack/lib/order-engine`. İkincisi sunucuya bağlanmadı.
