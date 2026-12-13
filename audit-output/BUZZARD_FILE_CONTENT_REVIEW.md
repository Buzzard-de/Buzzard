# İçerik incelemesi

6.490 yolun blob baytları okundu. Okuma durumu dosya adına bakılarak verilmedi.

| Okuma | Yol |
|---|---:|
| Tamamen | 6.490 |
| Kısmen | 0 |
| Okunamadı | 0 |

Aynı blob birden fazla yolda ise baytlar bir kez okundu ve her yola aynı işlev yazıldı. 226 blob birden fazla yolda. Fazladan yol sayısı 1.387. Satır toplamı bu kopyaları ikinci kez saymaz.

İşlev kuralı:

- Kaynakta görünen fonksiyon, sınıf veya `def` adları yazıldı. En fazla 12 ad.
- JSON ise gerçek anahtarlar veya dizi uzunluğu yazıldı.
- ZIP ve gzip üye listesi, üye baytları 32 MB altında ise üye içeriği de okundu.
- Metin başlığı varsa başlık yazıldı.
- Bunların hiçbiri yoksa `KANIT YETERSİZ`. Dosya adından görev uydurulmadı.
- NUL içeren veya PNG, JPEG, PDF, ses ve sqlite dosyalarında satır 0. Tür, dosya başlığından geldi.

İkili görsellerin pikselleri bir işlev cümlesine çevrilmedi. Baytları okundu ve türleri yazıldı.

47 yeniden adlandırma yolu, silen commitin ebeveynindeki blob ile tamamlandı. Ebeveynde de blob olmayan yol kalmadı.
