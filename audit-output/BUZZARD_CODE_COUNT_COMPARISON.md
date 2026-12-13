# Kod sayımı karşılaştırması

13 Aralık 2026, Europe/Berlin. Dosyalar okundu. Hiçbiri yeniden adlandırılmadı ve taşınmadı.

## Yöntem, 5 ve 13 Aralık

Uzantılar: js, mjs, cjs, jsx, ts, tsx, css, scss, html, sql, py, sh.

Hariç: `node_modules`, `.next`, `out`, `tools`, `artifacts`.

Fiziksel satır: `splitlines`. Sondaki yeni satır fazladan satır sayılmaz. NUL içeren dosyada satır 0.

Bu kural bu turda yeniden çalıştı.

| Kapsam | Dosya | Fiziksel satır |
|---|---:|---:|
| `e4b89029`, 5 Aralık, yol başına | 2.927 | 304.493 |
| `682e3a5c`, 13 Aralık, yol başına | 2.181 | 207.881 |
| Aynı 13 Aralık kümesi, blob başına bir kez | 1.956 | 196.271 |

207.881, 225 yinelenen yol kopyasını da sayar. Blob başına bir kez sayılınca 196.271 kalır. İkisi aynı yöntemdir. Biri yol toplar, biri aynı içeriği bir kez alır.

304.835, 304.493 sayısının 342 satır üstündeki çalışma ağacı ölçümüdür. Fazla Python dosyasının yolu kayıtta yoktur. Toplama katılmadı.

197.586 bu yöntem notunda yoktur. Yeni toplama ona eklenmedi.

Bu tarihsel toplam HTML, CSS, SQL, test, boş satır ve yorumu da içerir.

## Bu turun gerçek programlama kodu

Gerçek programlama kodu: js, mjs, cjs, jsx, ts, tsx, py, sh, bash. Test yolları ayrıdır. HTML, CSS, SCSS ve SQL ayrıdır. JSON, Markdown, CSV ve ikili dosyalar dahil değildir.

Kod satırı: boş olmayan ve tamamı yorum olmayan satır. String içindeki yorum benzeri metin yorum sayılmadı. Aynı blob bir kez.

| Küme | Benzersiz blob | Kod satırı |
|---|---:|---:|
| Mevcut HEAD | 1.835 | 154.114 |
| 6.490 eksik yol | 2.582 | 1.087.916 |
| İkisi birlikte, ortak blob bir kez | 4.413 | 1.241.906 |

154.114 + 1.087.916 = 1.242.030. Birleşik toplam 1.241.906. Aradaki 124 satır, iki kümede de bulunan aynı blobdur.

## Tarihsel uzantılar, blob başına bir kez

| Küme | Benzersiz blob | Fiziksel satır |
|---|---:|---:|
| Mevcut HEAD | 1.956 | 196.271 |
| 6.490 eksik yol | 3.143 | 1.204.682 |
| Birleşik, ortak blob bir kez | 5.095 | 1.400.813 |

Ortak tarihsel blob: 4. Ortak fiziksel satır: 140.

1.400.813, 5 ve 13 Aralık uzantılarıyla mükerrer blob'u çıkarılmış birleşik fiziksel satırdır. Test, HTML, CSS ve SQL dahildir. 1.241.906 ise onların çıkarıldığı kod satırıdır.

## 6.939

6.490 + 449 = 6.939. 449 UNKNOWN yolun tamamı 6.490'ın içindedir. Dışarıda kalan unknown yol: 0. 6.939 ayrı bir dosya kümesi değildir. Satır toplamı 6.490 üzerinden bir kez alındı.
