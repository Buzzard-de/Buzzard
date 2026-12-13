# Mimari karar

Aktif ticaret kodu bu dalın `server/lib` ağacıdır. `controlCenter.js` yerel kopyası ve HEAD bırakıldı. `BUZZARD_SALES_ENABLED` `"0"`.

## İkinci yığın

`archive/held-second-commerce-stack/` altında duruyor. Sunucuya bağlanmadı. Derlemeye alınırsa product, inventory, pricing ve supplier engine importları eksik kalır. İki sipariş motoru yan yana açılmadı.

## 51 farklı blob

Kapanışta 51 ortak yolun blob'u HEAD ile `c4f0ec8d` arasında farklıdır. Hiçbiri üzerine yazılmadı.

| Fark | Sonuç |
|---|---|
| İşlev | 24 dosyada uçta olup HEAD'de olmayan fonksiyon adı var. En büyüğü `auth.js` 27, `db.js` 23. |
| Kod | Fark fonksiyon listesiyle sınırlı kaydedildi. Otomatik yama yok. |
| Güvenlik | İki tarafta da `PRODUCTION_SAFETY_LOCK = false` yok. |
| Bağımlılık | Uçtaki ek fonksiyonlar, alınmayan uç sürümlerinin çağrılarıdır. |
| Uyum | HEAD sürümü bu dalda derlenen ağaçtır. |
| Öneri | Korumak. Birleştirme ayrı onay ister. |

## Güvenlik yüzünden alınmayan iki dosya

`server/lib/goLiveActivation.js`. `mutateEnv` varsayılanı false. True ise `BUZZARD_SALES_ENABLED` değerini `"1"` yapar. Aktif ağaca konmadı.

`server/lib/software/testReliabilityOpsIntegrity.js`. Bir kapıya `BUZZARD_SALES_ENABLED: "1"` gönderir. Aktif ağaca konmadı.

## İsim ve modül

0 dosya yeniden adlandırıldı. 4.144 yolun modülü belirlenemedi. Onlar aktif klasöre taşınmadı.
