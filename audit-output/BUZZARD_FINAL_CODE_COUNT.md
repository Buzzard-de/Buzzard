# Satır sayımı

Kapsamlar ayrıdır. Toplanmadı.

## Bu tur, 6.490 eksik yol

Satır kuralı: `splitlines`. Sondaki yeni satır fazladan satır sayılmaz. NUL içeren dosyada satır 0. Aynı blob bir kez.

| Sınıf | Dosya | Benzersiz blob satırı |
|---|---:|---:|
| Programlama kodu, test hariç | 2.563 | 1.112.435 |
| Test | 562 | 79.213 |
| JSON veri ve katalog | 218 | 1.253.641 |
| Dokümantasyon | 816 | 185.396 |
| Arşiv sınıfı | 1.607 | 32.783 |
| Konfigürasyon | 3 | 84 |
| Diğer metin | 93 | 68.623 |
| Görsel, ses, sqlite | 628 | 0 |

Programlama uzantıları: js, mjs, cjs, jsx, ts, tsx, css, scss, html, sql, py, sh, bash. Test yolları bu satırdan çıkarılıp ayrı yazıldı.

Arşiv sınıfı 1.607, karar tablosundaki 1.580'den 27 fazladır. Bu 27 yol karar olarak insan kararıdır. Yolları `exports/` altındadır veya zip, tgz, bak türündedir. 6.490 kararı değişmez.

## Önceki sayılar, başka kapsam

Kaynak: `BUZZARD_LOST_AND_UNNAMED_FILES_FORENSIC_AUDIT.md`. Uzantılar js, mjs, cjs, jsx, ts, tsx, css, scss, html, sql, py, sh. `node_modules`, `.next`, `out`, `tools` yok. Testler programlama satırının içindedir.

| Kapsam | Dosya | Satır |
|---|---:|---:|
| `e4b89029`, 5 Aralık, bu uzantılar | 2.927 | 304.493 |
| `682e3a5c`, bu dal, bu uzantılar | 2.181 | 207.881 |

304.835, 304.493 sayısının 342 satır üstündeki 5 Aralık çalışma ağacı ölçümüdür. Fazla Python dosyasının yolu o kayıtta belirlenemedi. Bu tur onu bulmadı ve toplama katmadı.

197.586 bu yöntem notunda yok. Yeni toplama ona eklenmedi.

1.112.435, dalda olmayan 6.490 yolun kod satırıdır. 207.881, dalda olan dosyaların satırıdır. İkisi aynı küme değildir.
