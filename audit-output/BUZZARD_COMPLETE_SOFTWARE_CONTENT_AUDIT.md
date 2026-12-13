# BUZZARD COMPLETE SOFTWARE CONTENT AUDIT

Salt okunur içerik taraması. 13 Aralık 2026, Europe/Berlin. Dal `cursor/internal-software-completion-c293`, HEAD `682e3a5c`. Proje kaynak dosyaları değiştirilmedi. 15 yerel değişiklik duruyor. Çıktı `audit-output/` klasöründedir.

## Kapsam

Önceki envanter tablosu yeniden sayıldı: 10.124 yol, B 4.352, programlama uzantılı B 2.638, F 1.580, H 472, C 49, I 19, D 18. Yayınlanan sayılarla aynı.

2.638 dosyanın blob'u `git cat-file` ile son bayta kadar okundu. Okunamayan programlama dosyası yok. Görev cümlesi yalnızca dosyanın kendi başlık yorumu veya docstring'idir.

## On sekiz soru

1. Benzersiz tarihsel yol: **10.124**. Bu yol sayısıdır, blob sayısı değildir.
2. Okunan programlama yolu: **2.638**. Fiziksel satır: **1.157.814**. Dil: JavaScript 1.438, TypeScript 887, Python 285, Shell 16, CSS 5, PowerShell 4, HTML 3.
3. Baytı baytına okunan programlama dosyası: **2.638 / 2.638**. H kategorisindeki 472 dosya da okundu. 1.580 arşiv yolu hash'lendi. Zip üyeleri bellekte açıldı, diske yazılmadı.
4. Kendi metninden görev cümlesi çıkan dosya: **707**. Fonksiyon veya sınıf adı çıkan: **2492**.
5. Ad kuralıyla isimsiz: **0**. Kabul edilen UNKNOWN: **449**. H dosyalarında başlık yorumu olmayan: **351**.
6. Bu dalda yolu olmayan programlama dosyası: **2.638**. Küme içinde aynı blob'dan ikinci yol yok.
7. Birebir kopya grubu: **0**. HEAD ile fonksiyon benzerliği 0,75 ve üstü: **2**.
8. Aynı yolda birden fazla tarihsel blob: **567** / 2.638. Eski blob'un daha doğru olduğu test edilmedi.
9. Bu dalda karşılığı olmayan programlama yolu: **2.638**. Önceki D kategorisindeki 18 tam kopya bu kümeye dahil değildir.
10. COMPLETE modül yok. CODE_ONLY küme entegrasyon adayı diye otomatik işaretlenmedi.
11. Yolunda `pusat` geçen programlama dosyası: **84**. `buzzardNative` veya `orchestrator` geçen: **248**. İkisi de HEAD'de yok.
12. COMPLETE: **yok**. Test bu turda çalıştırılmadı.
13. Modülün tamamı kısmi sayılmadı. Kısa dosya ile todo/mock ifadesi birlikte görülen PARTIAL: **8** dosya.
14. Metinle sabit mock: `scripts/isolated/selftest/stub-server.cjs`, `lib/supplier-order-rehearsal/simulation.ts`, `server/lib/workforce/translation/engine.js`, `server/core/automotiveCore/tecdocAdapter.js`.
15. `desktop-bridge/src/openaiOptional.js` `OPENAI_API_KEY` ve `BUZZARD_BRIDGE_OPENAI_LIVE` okur. 303 dosyalık otomatik blocked etiketi kabul edilmedi.
16. Korunacak örnek uçlar: phases-33-50-completion (805 dosyanın örnek dalı), buzzard-master-final (501), ai-orchestrator-foundation (252), buzzard-ai-core-final-audit (178), origin/main (135), autonomous-dev-system (122).
17. Uygulanmayan sıra: bu uçları silmeyin. `.bundle.cjs` ve `exports/` kopyalarını yeni modül sanmayın. Pusat ve orchestrator'ı satış kilidi kapalıyken insan okusun. UNKNOWN sıraya konmadı.
18. Ek kanıt: fonksiyon adı olmayan UNKNOWN **64**, fonksiyon adı olup görev cümlesi yazılmayan UNKNOWN **385**, reddedilen 0,50 benzerlik eşiği ve reddedilen 303 blocked etiketi.

## Kabul edilen durum

| Durum | Dosya |
|---|---:|
| CODE_ONLY | 2177 |
| UNKNOWN | 449 |
| PARTIAL | 8 |
| MOCK_ONLY | 4 |

Ham tarayıcı etiketleri kanıt değildir: CODE_ONLY 1781, UNKNOWN 523, BLOCKED_EXTERNAL 303, MOCK_ONLY 22, PARTIAL 9.

COMPLETE, DUPLICATE, BROKEN ve SUPERSEDED bu kümede 0'dır. Python `ast.parse` hatası 0'dır.

## Satırların bileşimi

1.157.814 fiziksel satırın 333.496 tanesi 15 `*.bundle.cjs` dosyasındadır.

## Bağlantı ve arşiv

Çözülen import 7.155. Çözülemeyen göreli import 799. Paket adı 4.707. 340 export Python yolu **54** blob'dur. Zip içinden yeni kaynak blob'u çıkmadı.

## Tutarsızlık

Envanter sayıları tuttu. İlk otomatik BLOCKED ve MOCK etiketleri tutmadı. 0,50 Jaccard eşiği tutmadı. H dosyalarında fonksiyon görülen 372, başlık yorumu 121. Modül atanmadı.
