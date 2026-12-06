# C-01 — insan kategori etiketi inceleme listesi

Güncel kapanış `docs/software-completion/C-01-closeout.md` içindedir. Aşağıdaki metin 5 Aralık 2026 kuyruk anıdır. 20 çelişki sonra onaylandı ve üretilmiş dosyalara yazıldı. 9.309 satırın güncel kararı `C-01-human-decision-table.md` içindedir.

Hazırlandı 5 Aralık 2026, 22:30 Europe/Berlin, branch `cursor/phases-33-50-completion-c293`, HEAD `460e027f7b059c84bc83cd031310e5e708eb7455`. Bu dosya inceleme kuyruğudur. Kategori metinleri, çeviri dosyaları ve kategori ağacı değiştirilmedi. Hiçbir etiket `reviewed: true` yapılmadı. B-01 başlatılmadı.

Tam tablo: `docs/software-completion/C-01-human-label-review.json`. Her kayıtta kategori kimliği, kategori adı, dil, mevcut metin, reviewed, fallback, insan kararı `BEKLEMEDE` ve insan notu vardır.

Kaynaklar salt okundu: `data/buzzard_categories.json`, `data/taxonomy/retired_shop_l1.json`, `lib/categories/translations/catalog-locale.json`, `de.generated.ts`, `en.generated.ts`, `tr.generated.ts`, `ar.generated.ts`, `lib/i18n/supported-locales.json`.

Bir etiket ancak `catalog-locale.json` içinde o kimlik ve dil için boş olmayan bir metin varsa reviewed sayıldı. Üretilmiş dosyalar reviewed yapılmadı. Almanca ad, kimlik ve fallback zinciri duruyor.

## Sayılar

| Ölçü | Sayı |
|---|---:|
| Aktif ikinci seviye düğüm | 330 |
| İnceleme bekleyen düğüm | 321 |
| 29 Almanca dışı dilin tümünde reviewed düğüm | 9 |
| Almanca dışı dil | 29 |
| Dil etiketi yuvası (330 × 29) | 9570 |
| Reviewed yuva | 261 |
| Reviewed olmayan yuva | 9309 |
| Mevcut metni boş yuva | 8466 |
| Üretilmiş dosyada metni olup incelenmemiş yuva | 843 |
| İnsan kararı `BEKLEMEDE` | 9309 |

321 düğümün hiçbir Almanca dışı dilinde reviewed metin yok. Kısmi düğüm yok. 9 düğümün 29 dili de `catalog-locale.json` içinde: `cat-01-01` Damenbekleidung, `cat-01-02` Herrenbekleidung, `cat-01-03` Kinderbekleidung, `cat-01-04` Babybekleidung, `cat-01-05` Unterwäsche, `cat-01-06` Haushaltstextilien, `cat-01-07` Socken, `cat-01-08` Taschen & Accessoires, `cat-01-09` Arbeits- & Outdoor-Textilien. Bu 261 yuva kuyruğa alınmadı ve yeniden onaylanmadı.

8466 yuvada dile ait metin yok. Fallback `source`. Ekranda görünen ad Almanca kategori adıdır. 843 yuvada `en`, `tr` veya `ar` üretilmiş dosyasında metin var. Bu metin mevcut metin alanına olduğu gibi yazıldı. Reviewed değil. Fallback yine `source`.

## Çelişen etiketler

20 yuvada `catalog-locale.json` ile üretilmiş dosya aynı kimlik ve dil için farklı metin tutuyor. Metinler değiştirilmedi. İnsan kararı bu 20 yuva için de `BEKLEMEDE`. Reviewed durumu değiştirilmedi.

| Kimlik | Dil | catalog-locale | Üretilmiş dosya |
|---|---|---|---|
| cat-01-01 | en | Women's Clothing | Kadın Giyim |
| cat-01-01 | ar | ملابس نسائية | Kadın Giyim |
| cat-01-02 | en | Men's Clothing | Erkek Giyim |
| cat-01-02 | ar | ملابس رجالية | Erkek Giyim |
| cat-01-03 | en | Children's Clothing | Çocuk Giyim |
| cat-01-03 | ar | ملابس أطفال | Çocuk Giyim |
| cat-01-04 | en | Baby Clothing | Bebek Giyim |
| cat-01-04 | ar | ملابس رضع | Bebek Giyim |
| cat-01-05 | en | Underwear | İç Giyim |
| cat-01-05 | ar | ملابس داخلية | İç Giyim |
| cat-01-06 | en | Home Textiles | Ev Tekstili |
| cat-01-06 | ar | منسوجات منزلية | Ev Tekstili |
| cat-01-07 | en | Socks | Çorap |
| cat-01-07 | ar | جوارب | Çorap |
| cat-01-08 | en | Bags & Accessories | Çanta & Aksesuar |
| cat-01-08 | tr | Çanta ve Aksesuar | Çanta & Aksesuar |
| cat-01-08 | ar | حقائب وإكسسوارات | Çanta & Aksesuar |
| cat-01-09 | en | Work & Outdoor Textiles | İş & Outdoor Tekstili |
| cat-01-09 | tr | İş ve Outdoor Tekstil | İş & Outdoor Tekstili |
| cat-01-09 | ar | منسوجات العمل والهواء الطلق | İş & Outdoor Tekstili |

## Tekrarlanan adlar

Aynı Almanca ad iki ayrı ikinci seviye düğümde duruyor. Adlar değiştirilmedi.

| Almanca ad | Kimlikler |
|---|---|
| Babybekleidung | cat-01-04, cat-17-01 |
| Haarpflege | cat-02-02, cat-44-01 |
| Filter | cat-05-02, cat-23-05 |
| Spielzeug | cat-06-08, cat-17-05 |
| Garten Möbel | cat-07-08, cat-11-04 |
| Arbeit Schuhe | cat-08-01, cat-15-06 |
| Werkstatt Ausrüstung | cat-09-08, cat-30-03 |
| Büro Möbel | cat-11-03, cat-28-01 |
| Sicherheit Kameras | cat-12-07, cat-31-01 |
| Reise Taschen | cat-16-03, cat-32-02 |
| Koffer | cat-16-05, cat-32-01 |
| Puzzle | cat-18-04, cat-19-05 |

İncelenmemiş üretilmiş metinlerden aynı yazı iki düğümde geçiyor: Filtreler, Oyuncak, Bahçe Mobilyaları, Atölye Ekipmanları, Ofis Mobilyaları, Güvenlik Kameraları, Seyahat Çantaları. Her biri `en`, `tr` ve `ar` için ayrı. Reviewed Türkçe `Bebek Giyim` (`cat-01-04`) ile üretilmiş `cat-17-01` metni de aynı.

Boş veya yalnızca boşluktan oluşan catalog-locale metni yok. Boş Almanca kategori adı yok.
