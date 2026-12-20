# BUZZARD DUPLICATE AND VERSION ANALYSIS

Karar dosya adıyla verilmedi.

A. Bu 2.638 içinde birebir aynı blob: 0 grup. Yorum ve boşluk silindikten sonra aynı grup: 0.

B. Aynı yol, birden fazla tarihsel blob: 567 yol. Hangisinin doğru olduğu test edilmedi.

C. Fonksiyon kümesi Jaccard 0,75 ve üstü:

- `lib/analytics/adminClient.ts` ↔ `lib/analytics/client.ts` skor 1.0
- `server/__tests__/phases33to50Integration.test.mjs` ↔ `server/__tests__/phases33to50Local.test.mjs` skor 0.76

0,50 eşiğindeki diğer eşleşmeler ortak kısa adlardan geldi. Kabul edilmedi.

D. Farklı uygulama, aynı işlev: kanıtlanmadı.

E. Başka dosyaya aktarılmış eski kod: kanıtlanmadı. `generate-category-translations.mjs` küçülmesi aynı yol üzerindedir. Aktarım BELİRLENEMEDİ.

F. 7.155 çözülen import kopya değil, bağımlılıktır.

G. HEAD'de yolu olmayan 2.638 dosya, bu kümede blob tekrarı olmadığı için yol olarak benzersizdir. Her birinin işlev olarak benzersiz olduğu kanıtlanmadı.

Önceki D kategorisindeki 18 yol bu kümeye girmez. Onlar HEAD'de başka yolda aynı blob olarak durur. Bu tur o 18 yol yeniden hash'lenmedi.
