# C-01 — son insan onayı

Hazırlandı 6 Aralık 2026, Europe/Berlin. Dal `cursor/phases-33-50-completion-c293`. HEAD `474bf7a4a9f5fd4d4c26a7afc8979f9f20e890e8`. PR #519 açık ve birleştirilmemiş.

Kaynak: `docs/software-completion/C-01-bulk-human-decisions.md`. Satırlar o dosyadan alındı. Yeni tarama yapılmadı. Çeviri üretilmedi. Kategori metni değiştirilmedi. Karar uygulanmadı. `reviewed` yazılmadı. Onaylı 20 karar ve önceki 135 eşitleme değiştirilmedi.

Mevcut metin üretilmiş dosyadaki metindir. Alternatif metin katalogdaki metindir.

## Onay metni — genel kararlar

Aşağıdaki beş madde birbirinden ayrıdır. Onay, yalnızca yazdığınız madde için geçerlidir. Onay, metin yazımı veya `reviewed` değildir. Bu belgede hiçbir madde uygulanmamıştır.

Onay cümleleri:

1. `E onaylıyorum. 8.466 eksik çeviri boş kalsın. Almanca kategori adı çeviri yazılmasın.`
2. `F-ar onaylıyorum. 281 Arapça yuvadaki Latin veya Türkçe metin geçerli Arapça çeviri sayılmasın. Yerine metin yazılmasın.`
3. `F-en onaylıyorum. 188 İngilizce yuvadaki Türkçe metin geçerli İngilizce çeviri sayılmasın. Yerine metin yazılmasın.`
4. `G onaylıyorum. 374 onaysız metin onaysız kalsın. Anlam onayı kayıt kayıt verilsin.`
5. `D-koru onaylıyorum. 12 tekrarlanan Almanca ad ve kimlikleri şimdilik değişmesin.`

| Kod | Kayıt | Önerilen karar | Gerekçe | Uygulama |
|---|---|---|---|---|
| E | 8.466 | Boş kalsın. Almanca ad çeviri sayılmasın. | Aynı kimlik ve dilde kaynak yok. | Yok |
| F-ar | 281 | Geçerli Arapça çeviri sayılmasın. Yerine metin yazılmasın. | Yuva Arapça, metin Latin veya Türkçe. Aynı kimlik için Arapça kaynak yok. | Yok |
| F-en | 188 | Geçerli İngilizce çeviri sayılmasın. Yerine metin yazılmasın. | Yuva İngilizce, metin Türkçe. Aynı kimlik için İngilizce kaynak yok. | Yok |
| G | 374 | Onaysız kalsın. | Metin duruyor. Anlamlar farklı. Toplu anlam onayı yok. | Yok |
| D | 12 | Ad ve kimlik şimdilik korunsun. | Aynı ad farklı kimliklerde. Birleştirme ürün kararıdır. | Yok |

## C1–C7

113 satırın tamamı aşağıdadır. Önerilen tercih her grupta taraf seçmemektir. İki metin de hedef dilde geçerlidir. Hub etiketinin üretilmiş metinle aynı olması katalog metnini elemez. Runtime katalogu önce okur. Bu belgede katalog da üretilmiş dosya da değiştirilmedi.

Onaylı 20 karardaki `ve` yazımı C1’e kendiliğinden uygulanmaz.

### C1 — yalnız `&` ve `ve`

- Kayıt sayısı: 7
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Yedi kayıtta kelimeler aynıdır. Fark yalnız `&` ve `ve` bağlacındadır. İkisi de Türkçedir. Önceki 20 onay bu kimlikleri kapsamaz.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-01-05 | tr | Kazak & Triko | Kazak ve Triko |
| cat-01-02-04 | tr | Kazak & Triko | Kazak ve Triko |
| cat-01-01-13 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-02-13 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-03-08 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-01-14 | tr | Takım & Kombin | Takım ve Kombin |
| cat-01-03-07 | tr | Elbise & Etek | Elbise ve Etek |

### C2 — İngilizce Jean / Jeans

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Üç kimlikte mevcut metin `Jean`, alternatif `Jeans`. Almanca düğüm adı da `Jean`. İkisi de etiket olarak duruyor. Türkçe satırlar C3’tedir ve bu tercihle değişmez.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-01-09 | en | Jean | Jeans |
| cat-01-02-08 | en | Jean | Jeans |
| cat-01-03-05 | en | Jean | Jeans |

### C3 — Türkçe Jean / Kot Pantolon

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Üç kimlikte mevcut metin `Jean`, alternatif `Kot Pantolon`. İkisi de Türkçedir ve farklı kelimelerdir. İngilizce C2 bu tercihle değişmez.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-01-09 | tr | Jean | Kot Pantolon |
| cat-01-02-08 | tr | Jean | Kot Pantolon |
| cat-01-03-05 | tr | Jean | Kot Pantolon |

### C4 — Aksesuarlar / Aksesuar

- Kayıt sayısı: 4
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Dört kimlikte aynı çift vardır. Mevcut metin çoğul, alternatif tekildir. Anlam farkı bu tercihin içindedir. Başka dile uygulanmaz.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-06-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-07-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-08-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-09-04 | tr | Aksesuarlar | Aksesuar |

### C5 — Bebek Kazak / Bebek Kazağı

- Kayıt sayısı: 2
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: İki kimlikte aynı çifttir. Fark çekim ekidir. Kimlikler birleştirilmez. Almanca ad değişmez.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-04-06 | tr | Bebek Kazak | Bebek Kazağı |
| cat-17-01-06 | tr | Bebek Kazak | Bebek Kazağı |

### C6 — tekil üçüncü seviye farklar

- Kayıt sayısı: 5
- Önerilen tercih: Her satır ayrı kalsın. Taraf seçilmesin.
- Tercihin gerekçesi: Beş satırın kelimeleri birbirinden farklıdır. Bir satırın tercihi diğerine uygulanmaz.
- Durum: BEKLEMEDE. Uygulanmadı.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-01-02-11 | tr | Takım Elbise | Elbise Takımı | yok |
| cat-01-03-10 | tr | Okul Giyim | Okul Kıyafeti | yok |
| cat-01-04-03 | tr | Zıbın | Kruvaze Body | yok |
| cat-01-04-08 | tr | Bebek Mont | Bebek Montu | yok |
| cat-01-05-05 | tr | Termal İçlik | Termal İç Giyim | yok |

### C7 — birinci seviye, 33 kategori, 89 satır

Her kategori kimliği ayrı karardır. Aynı kimliğin dil satırları birlikte gösterilir. Bir kimliğin tercihi başka kimliğe uygulanmaz.

Önerilen tercih, 33 kimliğin hepsinde aynıdır: taraf seçilmesin. Gerekçe: üretilmiş metin ve katalog metni hedef dilde geçerlidir ve farklı anlam veya kapsam taşır.

`cat-25` emekli üst kategoridir. Aşağıdaki üç satır onun birinci seviye etiket farkıdır. Altındaki 15 düğüm aktif kuyruğa eklenmez.

Durum: BEKLEMEDE. Uygulanmadı.

#### cat-02

- Kayıt sayısı: 1
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-02 | ar | التجميل والعناية الشخصية | مستحضرات التجميل والعناية الشخصية | üretilmiş ile aynı |

#### cat-03

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-03 | en | Cleaning Products | Cleaning & Home Care | üretilmiş ile aynı |
| cat-03 | tr | Temizlik Ürünleri | Temizlik ve Ev Bakımı | üretilmiş ile aynı |
| cat-03 | ar | منتجات التنظيف | التنظيف والعناية بالمنزل | üretilmiş ile aynı |

#### cat-04

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-04 | en | School & Office Supplies | Office, School & Stationery | üretilmiş ile aynı |
| cat-04 | tr | Okul ve Ofis Malzemeleri | Ofis, Okul ve Kırtasiye | üretilmiş ile aynı |
| cat-04 | ar | المدرسة والمكتب | المكتب والمدرسة والقرطاسية | üretilmiş ile aynı |

#### cat-06

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-06 | en | Pet Supplies | Pet Supplies & Care | üretilmiş ile aynı |
| cat-06 | tr | Evcil Hayvan Ürünleri | Evcil Hayvan ve Bakım | üretilmiş ile aynı |
| cat-06 | ar | مستلزمات الحيوانات | مستلزمات الحيوانات والعناية | üretilmiş ile aynı |

#### cat-07

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-07 | en | Garden | Garden & Gardening | üretilmiş ile aynı |
| cat-07 | tr | Bahçe | Bahçe ve Peyzaj | üretilmiş ile aynı |
| cat-07 | ar | الحديقة | الحديقة والبستنة | üretilmiş ile aynı |

#### cat-08

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-08 | en | Work Safety & Workwear | Workwear & Safety | üretilmiş ile aynı |
| cat-08 | tr | İş Güvenliği ve İş Kıyafetleri | İş Kıyafeti ve İş Güvenliği | üretilmiş ile aynı |
| cat-08 | ar | معدات السلامة والملابس المهنية | ملابس العمل والسلامة المهنية | üretilmiş ile aynı |

#### cat-09

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-09 | en | Tools & Hardware | Tools & Workshop | üretilmiş ile aynı |
| cat-09 | tr | Aletler ve Hırdavat | Aletler ve Atölye | üretilmiş ile aynı |
| cat-09 | ar | الأدوات والعدد | الأدوات والورشة | üretilmiş ile aynı |

#### cat-10

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-10 | en | Home & Living | Home & Household | üretilmiş ile aynı |
| cat-10 | tr | Ev ve Yaşam | Ev ve Ev Eşyası | üretilmiş ile aynı |
| cat-10 | ar | المنزل والمعيشة | المنزل والأدوات المنزلية | üretilmiş ile aynı |

#### cat-11

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-11 | en | Furniture | Furniture & Living | üretilmiş ile aynı |
| cat-11 | tr | Mobilya | Mobilya ve Yaşam | üretilmiş ile aynı |
| cat-11 | ar | الأثاث | الأثاث والمعيشة | üretilmiş ile aynı |

#### cat-12

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-12 | en | Electronics | Electronics & Consumer Electronics | üretilmiş ile aynı |
| cat-12 | tr | Elektronik | Elektronik ve Tüketici Elektroniği | üretilmiş ile aynı |
| cat-12 | ar | الإلكترونيات | الإلكترونيات وأجهزة الترفيه | üretilmiş ile aynı |

#### cat-16

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-16 | en | Bags & Accessories | Bags, Luggage & Accessories | üretilmiş ile aynı |
| cat-16 | tr | Çanta ve Aksesuar | Çanta, Valiz ve Aksesuar | üretilmiş ile aynı |
| cat-16 | ar | الحقائب والإكسسوارات | الحقائب والحقائب السفر والإكسسوارات | üretilmiş ile aynı |

#### cat-17

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-17 | en | Mother & Baby | Baby & Nursery | üretilmiş ile aynı |
| cat-17 | tr | Anne ve Bebek | Bebek ve Çocuk Odası | üretilmiş ile aynı |
| cat-17 | ar | الأم والطفل | الرضيع وغرفة الطفل | üretilmiş ile aynı |

#### cat-18

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-18 | en | Toys & Kids | Toys & Games | üretilmiş ile aynı |
| cat-18 | tr | Oyuncak ve Çocuk | Oyuncak ve Oyun | üretilmiş ile aynı |
| cat-18 | ar | الألعاب والأطفال | الألعاب | üretilmiş ile aynı |

#### cat-19

- Kayıt sayısı: 1
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-19 | ar | الهوايات والترفيه | الهوايات وأوقات الفراغ | üretilmiş ile aynı |

#### cat-20

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-20 | en | Livestock & Farm Equipment | Agriculture & Farming | üretilmiş ile aynı |
| cat-20 | tr | Hayvancılık ve Çiftlik Ekipmanı | Tarım ve Çiftçilik | üretilmiş ile aynı |
| cat-20 | ar | معدات تربية الحيوانات | الزراعة | üretilmiş ile aynı |

#### cat-21

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-21 | en | Construction | DIY, Building & Construction | üretilmiş ile aynı |
| cat-21 | tr | İnşaat | Kendin Yap, İnşaat ve Yapı | üretilmiş ile aynı |
| cat-21 | ar | البناء والتشييد | الأشغال والبناء | üretilmiş ile aynı |

#### cat-22

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-22 | en | Electrical & Lighting | Lighting & Lamps | üretilmiş ile aynı |
| cat-22 | tr | Elektrik ve Aydınlatma | Aydınlatma ve Lambalar | üretilmiş ile aynı |
| cat-22 | ar | الكهرباء والإضاءة | الإضاءة والمصابيح | üretilmiş ile aynı |

#### cat-24

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-24 | en | Kitchen & Dining | Kitchen & Cooking | üretilmiş ile aynı |
| cat-24 | tr | Mutfak ve Yemek | Mutfak ve Pişirme | üretilmiş ile aynı |
| cat-24 | ar | المطبخ والطعام | المطبخ والطبخ | üretilmiş ile aynı |

#### cat-25

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-25 | en | Food & Beverages | Food & Supermarket | yok |
| cat-25 | tr | Gıda ve İçecek | Gıda ve Süpermarket | yok |
| cat-25 | ar | الأغذية والمشروبات | الأغذية والسوبرماركت | yok |

#### cat-28

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-28 | en | Office & Business | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-28 | tr | Ofis ve Ticaret | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-28 | ar | المكتب والتجارة | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

#### cat-30

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-30 | en | Industrial & Commercial Equipment | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-30 | tr | Endüstriyel ve Ticari Ekipman | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-30 | ar | معدات صناعية وتجارية | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

#### cat-31

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-31 | en | Security & Surveillance | Smart Home & Security | üretilmiş ile aynı |
| cat-31 | tr | Güvenlik ve Gözetim | Akıllı Ev ve Güvenlik | üretilmiş ile aynı |
| cat-31 | ar | الأمن والمراقبة | المنزل الذكي والأمان | üretilmiş ile aynı |

#### cat-32

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-32 | en | Travel & Luggage | Travel & Mobility | üretilmiş ile aynı |
| cat-32 | tr | Seyahat ve Valiz | Seyahat ve Mobilite | üretilmiş ile aynı |
| cat-32 | ar | السفر والحقائب | السفر والتنقل | üretilmiş ile aynı |

#### cat-33

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-33 | en | Garden Hobby & Camping | Outdoor, Camping & Adventure | üretilmiş ile aynı |
| cat-33 | tr | Bahçe Hobi ve Kamp | Outdoor, Kamp ve Macera | üretilmiş ile aynı |
| cat-33 | ar | الحديقة والتخييم | الهواء الطلق والتخييم والمغامرة | üretilmiş ile aynı |

#### cat-34

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-34 | en | Seasonal & Celebrations | Seasonal & Holiday Items | üretilmiş ile aynı |
| cat-34 | tr | Sezonluk ve Kutlama | Sezonluk ve Bayram Ürünleri | üretilmiş ile aynı |
| cat-34 | ar | موسمي واحتفالات | موسمي ومناسبات | üretilmiş ile aynı |

#### cat-35

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-35 | en | Decoration | Home Decor | üretilmiş ile aynı |
| cat-35 | tr | Dekorasyon | Ev Dekorasyonu | üretilmiş ile aynı |
| cat-35 | ar | الديكور | ديكور المنزل | üretilmiş ile aynı |

#### cat-36

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-36 | en | Personal Electronics & Mobile | Mobile & Telecommunications | üretilmiş ile aynı |
| cat-36 | tr | Kişisel Elektronik ve Mobil | Mobil ve Telekomünikasyon | üretilmiş ile aynı |
| cat-36 | ar | الإلكترونيات الشخصية والجوال | الجوال والاتصالات | üretilmiş ile aynı |

#### cat-37

- Kayıt sayısı: 1
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-37 | ar | التصوير والفيديو | الصورة والفيديو | üretilmiş ile aynı |

#### cat-38

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-38 | en | Computer & Gaming | Computer & IT | üretilmiş ile aynı |
| cat-38 | tr | Bilgisayar ve Oyun | Bilgisayar ve BT | üretilmiş ile aynı |
| cat-38 | ar | الكمبيوتر والألعاب | الكمبيوتر وتقنية المعلومات | üretilmiş ile aynı |

#### cat-40

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-40 | en | Energy & Solar | Heating, Climate & Energy | üretilmiş ile aynı |
| cat-40 | tr | Enerji ve Solar | Isıtma, İklim ve Enerji | üretilmiş ile aynı |
| cat-40 | ar | الطاقة والطاقة الشمسية | التدفئة والمناخ والطاقة | üretilmiş ile aynı |

#### cat-41

- Kayıt sayısı: 3
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-41 | en | Offers & Special Collections | General Products & Marketplace | üretilmiş ile aynı |
| cat-41 | tr | Fırsatlar ve Özel Koleksiyonlar | Genel Ürünler ve Pazar Yeri | üretilmiş ile aynı |
| cat-41 | ar | العروض والمجموعات الخاصة | منتجات عامة والسوق | üretilmiş ile aynı |

#### cat-44

- Kayıt sayısı: 1
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-44 | tr | Kişisel Bakım | Vücut Bakımı | üretilmiş ile aynı |

#### cat-45

- Kayıt sayısı: 1
- Önerilen tercih: Taraf seçilmesin. Bekleme.
- Tercihin gerekçesi: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-45 | tr | Eczane ve Medikal Ürünler | Eczane ve Tıbbi Ürünler | üretilmiş ile aynı |

## Almanca ad tekrarları — 12

Önerilen karar, on iki adın hepsi için: kimlik ve ad değişmesin. Bu öneri uygulanmadı. Onay cümlesi yukarıdaki `D-koru` maddesidir. Bir çifti ayırmak isterseniz çiftin adını ayrıca yazın.

Mevcut durum: karar tablosunda BEKLEMEDE. Kimlik ve ad değiştirilmedi.

### 1. Babybekleidung

- Kategori kimlikleri: cat-01-04, cat-17-01
- Dil: de
- Mevcut ad: Babybekleidung
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 2. Haarpflege

- Kategori kimlikleri: cat-02-02, cat-44-01
- Dil: de
- Mevcut ad: Haarpflege
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 3. Filter

- Kategori kimlikleri: cat-05-02, cat-23-05
- Dil: de
- Mevcut ad: Filter
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 4. Spielzeug

- Kategori kimlikleri: cat-06-08, cat-17-05
- Dil: de
- Mevcut ad: Spielzeug
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 5. Garten Möbel

- Kategori kimlikleri: cat-07-08, cat-11-04
- Dil: de
- Mevcut ad: Garten Möbel
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 6. Arbeit Schuhe

- Kategori kimlikleri: cat-08-01, cat-15-06
- Dil: de
- Mevcut ad: Arbeit Schuhe
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 7. Werkstatt Ausrüstung

- Kategori kimlikleri: cat-09-08, cat-30-03
- Dil: de
- Mevcut ad: Werkstatt Ausrüstung
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 8. Büro Möbel

- Kategori kimlikleri: cat-11-03, cat-28-01
- Dil: de
- Mevcut ad: Büro Möbel
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 9. Sicherheit Kameras

- Kategori kimlikleri: cat-12-07, cat-31-01
- Dil: de
- Mevcut ad: Sicherheit Kameras
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 10. Reise Taschen

- Kategori kimlikleri: cat-16-03, cat-32-02
- Dil: de
- Mevcut ad: Reise Taschen
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 11. Koffer

- Kategori kimlikleri: cat-16-05, cat-32-01
- Dil: de
- Mevcut ad: Koffer
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 12. Puzzle

- Kategori kimlikleri: cat-18-04, cat-19-05
- Dil: de
- Mevcut ad: Puzzle
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Mevcut durum: BEKLEMEDE. İki kimlik aynı Almanca adı taşıyor. Birleştirilmedi.
- Önerilen tercih: Kimlik ve ad değişmesin.
- Tercihin gerekçesi: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

## Sayılar

| Grup | Kayıt |
|---|---|
| C1 | 7 |
| C2 | 3 |
| C3 | 3 |
| C4 | 4 |
| C5 | 2 |
| C6 | 5 |
| C7 | 89 satır, 33 kategori |
| C1–C7 toplam | 113 |
| Almanca ad tekrarı | 12 |
| E | 8.466 |
| F-ar | 281 |
| F-en | 188 |
| G | 374 |

## Korunanlar

- Onaylı 20 çelişki kararı.
- Önceki 135 kaynak eşitlemesi.
- 9.309 kuyruk kapsamı.
- `reviewed` sayısı sıfır.
- Emekli 15 düğüm aktif kuyrukta değil.
- Satış kilidi, egress engeli ve canlı motor bayrakları bu dosyayla değişmez.
