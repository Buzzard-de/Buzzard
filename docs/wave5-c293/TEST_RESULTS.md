# Wave 5 test sonuçları

Tarih: 21 Aralık 2026, Europe/Berlin  
Sınıf: LOCAL_CI_EQUIVALENT  
Canlı doğrulama: NOT RUN

| # | Kontrol | Sonuç | Kanıt |
| --- | --- | --- | --- |
| 1 | Final-wave Vitest | PASS | 211/211 |
| 2 | İzole lib foundation | PASS | 200/200 |
| 3 | Pusat/Esat/payment-logistics | PASS | 57/57 |
| 4 | Plugin binding | PASS | 1/1 Vitest |
| 5 | G09 tek başına controller yükleme | PASS | G09 dalı ve kopya ağaç |
| 6 | G09 + G08 birleşik yükleme | PASS | koordinatör |
| 7 | G01/G02/G03 rezervasyon ve fallback | PASS | 39/39 |
| 8 | G05 fixture dışı SKU | PASS | açık kimlik saklandı, çözülemeyen raporlandı |
| 9 | G05 eski EUR kredi kayıtları | PASS | CHF hesap para birimi korundu |
| 10 | XXE ve stok satın alma kilidi | PASS | `XXE_BLOCKED`, `STOCK_BUY_BLOCKED` |
| 11 | Negatif stok ve eşzamanlı rezervasyon | PASS | negatif yazılmadı; 10/24 başarı |
| 12 | Test öncesi/sonrası veri bütünlüğü | PASS | korunan hash'ler aynı |

## Ek notlar

- Yanlış `node --test` ile plugin binding denemesi FAIL kaydedildi. Doğru Vitest koşusu PASS.
- G09 dalında birleşik yükleme testi G08 yokken SKIP. Bu birleşik yükleme PASS sayılmaz; birleşik yükleme koordinatörde PASS.
- Production `server.js`: NOT RUN
- GitHub CI #559–#562: NOT RUN
- Canlı tedarikçi, ödeme, kargo, kimlik, KDV: BLOCKED

Başarısız test gizlenmedi. Test koşulları PASS üretmek için gevşetilmedi.
