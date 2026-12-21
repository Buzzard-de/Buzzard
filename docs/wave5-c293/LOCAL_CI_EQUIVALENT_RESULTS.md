# Yerel CI eşdeğeri sonuçları

Tarih: 21 Aralık 2026, Europe/Berlin  
Sınıf: LOCAL_CI_EQUIVALENT  
GitHub CI PASS: hayır

## Neden yerel yol kullanıldı

`.github/workflows/ci.yml` yalnızca `main` veya `cursor/internal-software-completion-c293` hedefli PR'lerde ve `main` push'unda çalışır. Wave PR tabanı `cursor/g00-final-integration-c293`. Workflow değiştirilmedi. `main` değiştirilmedi. Push yapılmadı. PR açılmadı veya birleştirilmedi.

## Ortam

- Worktree: `/tmp/buzzard-wave5-c293/integration`
- `BUZZARD_SALES_ENABLED=0`
- `STOCK_BUY=BLOCKED`
- `BUZZARD_SUPPLIER_PERSISTENCE=0`
- `BUZZARD_DB_PATH` unset
- G05 yol değişkenleri test öncesi temizlendi
- İzole test DB'leri
- Çıktılar: `/tmp/buzzard-wave5-c293/ci-output/`

## Komutlar

```
npx vitest run --config vitest.final-wave.config.ts
npx vitest run --config vitest.isolated-lib.config.ts
node --test server/lib/pusat/finalWave.test.js server/lib/pusat/pusat.completion.test.js server/lib/security/esatBey.final.test.js server/lib/security/esatBey.completion.test.js server/lib/security/esatBey.standaloneLoad.test.js server/lib/commerce/providers/paymentLogistics.finalWave.test.js server/lib/commerce/providers/paymentLogistics.completion.test.js
npx vitest run --config vitest.final-wave.config.ts server/__tests__/finalWavePluginBinding.test.mjs
node --test server/lib/security/esatBey.standaloneLoad.test.js
```

## Sonuçlar

| Suit | Sonuç |
| --- | --- |
| Final-wave Vitest | PASS 211/211 |
| İzole lib foundation | PASS 200/200 |
| Pusat/Esat/paylog | PASS 57/57 |
| Plugin binding, doğru Vitest komutu | PASS 1/1 |
| Plugin binding, yanlış `node --test` denemesi | FAIL, komut hatası; ürün sonucu değil |
| G09 tek başına | PASS |
| G09 + G08 | PASS |
| Hash öncesi/sonrası | PASS, değişmedi |

İlk G09 dalı tek başına koşusunda birleşik yükleme testi G08 dosyası olmadığı için FAIL oldu. Test, G08 yokken birleşik yüklemeyi SKIP edecek şekilde düzeltildi. Yeniden koşu: 1 PASS, 1 SKIP, 0 FAIL. Tek başına yükleme PASS.

Bu sonuç GitHub CI yerine geçmez.
