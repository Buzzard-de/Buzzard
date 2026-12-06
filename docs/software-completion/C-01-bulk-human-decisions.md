# C-01 — toplu insan kararları

Durum kaynağı `docs/software-completion/C-01-closeout.md`. Bu dosya grup dökümüdür.

Hazırlandı 6 Aralık 2026, 11:12 Europe/Berlin. Dal `cursor/phases-33-50-completion-c293`. HEAD `7f432ef0f9c18d0a0e30c5f190a408d317eb6882`. PR #519 açık ve birleştirilmemiş.

Kaynak tablo: `docs/software-completion/C-01-human-decision-table.md`. Bu dosya o tablodaki 9.434 satırı yeniden hesaplamaz. Satırlar oradan gruplandı. 8.466 ve 469 satır burada tekrar edilmedi.

Uygulama 6 Aralık 2026, Europe/Berlin. Kullanıcı kararları kaydedildi. Uygulama yazmamaktır. Etiket metni değişmedi. `reviewed` yazılmadı. Onaylı 20 karar (G) ve önceki 135 eşitleme (H) korundu. C-01 `VERIFIED_COMPLETE` değildir.

## Kaydedilen kararlar

1. **A, önceki E.** 8.466 boş yuva boş kaldı. Almanca ad yazılmadı. Çeviri açık.
2. **B, önceki F-ar.** 281 kayıt geçerli Arapça sayılmadı. Yeni metin yazılmadı. Yanlış dil açık.
3. **C, önceki F-en.** 188 kayıt geçerli İngilizce sayılmadı. Yeni metin yazılmadı. Yanlış dil açık.
4. **D, önceki G.** 374 metin onaysız kaldı. `reviewed` yazılmadı. Anlam onayı açık.
5. **E, C1.** 7 kayıtta taraf seçilmedi. `&` ve `ve` duruyor.
6. **E, C2.** 3 kayıtta `Jean` ve `Jeans` duruyor.
7. **E, C3.** 3 kayıtta `Jean` ve `Kot Pantolon` duruyor.
8. **E, C4.** 4 kayıtta `Aksesuarlar` ve `Aksesuar` duruyor.
9. **E, C5.** 2 kayıtta `Bebek Kazak` ve `Bebek Kazağı` duruyor.
10. **E, C6.** 5 tekil satırda taraf seçilmedi.
11. **E, C7.** 33 kategoride ve 89 satırda taraf seçilmedi.
12. **F, önceki D.** 12 Almanca ad ve kimlikler korundu. Tekrar açık.

## A — Aynı karar bütün kayıtlara güvenle uyar

Bu gruplarda karar bir metin seçmez. Karar, yazmama kuralıdır. Anlamlar birbirine karıştırılmaz.

### E — 8.466 eksik çeviri

- Kayıt: 8.466. Dil dağılımı tabloda: 26 dilde 321’er kayıt, ayrıca en 40, tr 40, ar 40.
- Ortak sorun: Aynı kimlik ve dilde katalog, üretilmiş dosya, hub etiketi ve onay kaydı yok.
- Kullanıcı kararı: A ONAYLANDI, boş kalsın. Uygulama sonucu: boş bırakıldı. Almanca ad yazılmadı. Tamamlanmış sayılmadı.
- Gerekçe: Yazılacak doğrulanmış metin yok.
- Açık kalan eksiklik: çeviri yok.
- Etki: Başka kategori kimliği ve başka dil değişmez. Onaylı 20 karar ve 135 eşitleme etkilenmez.

### F-ar — 281 yanlış dil

- Kayıt: 281. Dil: ar.
- Ortak sorun: Arapça yuvada Latin veya Türkçe metin var. Aynı kimlik için Arapça kaynak yok.
- Kullanıcı kararı: B ONAYLANDI, geçerli Arapça sayılmasın. Uygulama sonucu: metin değiştirilmedi, yeni Arapça yazılmadı.
- Gerekçe: Latin veya Türkçe metin Arapça çeviri değildir. Doğru Arapça kaynak yok.
- Açık kalan eksiklik: yanlış dil.
- Etki: en ve tr yuvaları değişmez. Başka kimliklerin Arapça metni değişmez.

### F-en — 188 yanlış dil

- Kayıt: 188. Dil: en.
- Ortak sorun: İngilizce yuvada Türkçe metin var. Aynı kimlik için İngilizce kaynak yok.
- Kullanıcı kararı: C ONAYLANDI, geçerli İngilizce sayılmasın. Uygulama sonucu: metin değiştirilmedi, yeni İngilizce yazılmadı. Açık kalan eksiklik: yanlış dil. Gerekçe: Türkçe metin İngilizce çeviri değildir.
- Neden: Ret kararı 188 kayıtta aynıdır. Doğru İngilizce metin bu grupta seçilmez.
- Uygulanacak dosya: Yok.
- Etki: ar ve tr yuvaları değişmez.

### G-politika — 374 onaysız metin

- Kayıt: 374. Dil: tr 281, en 93.
- Ortak sorun: Metin duruyor. Onay kaydı yok.
- Kullanıcı kararı: D ONAYLANDI, onaysız kalsın. Uygulama sonucu: metin korundu, reviewed yazılmadı. Açık kalan eksiklik: anlam onayı. Gerekçe: metinler farklı anlam taşır.
- Neden: Bu işlem bütün kayıtlarda aynıdır ve bir anlamı doğru ilan etmez. Metnin kendisini onaylamak B grubundadır.
- Uygulanacak dosya: Yok. İleride tek bir metin onaylanırsa yazılacak yer o kimlik ve dilin `catalog-locale.json` kaydıdır. O yazım bu belgede yapılmaz.
- Etki: Başka dillere yayılmaz.

374’ün alt ayrımı, tablodaki gerekçeden:

- 281 Türkçe yuva ve 77 İngilizce yuva: gerekçe “Metin duruyor”. Metinler farklı anlamlar taşır. Toplu anlam onayı yok. Satırlar `C-01-human-decision-table.md` içinde “Mevcut fakat onaysız metin” bölümünde.
- 9 İngilizce ödünç kelime, Almanca adla aynı: `cat-02-04` Parfüm, `cat-14-01` Fitness, `cat-19-05` Puzzle, `cat-27-01` Fitness & Wellness, `cat-36-03` Powerbank, `cat-37-04` Mikrofon, `cat-38-05` Webcam, `cat-40-03` Power Station, `cat-41-05` Outlet.
- 7 İngilizce ortak yazım: `cat-07-09` Barbekü & Mangal, `cat-12-03` Kablo & Adaptör, `cat-27-02` Masaj Ürünleri, `cat-30-04` Kompresörler, `cat-30-05` Jeneratörler, `cat-31-03` Sensörler, `cat-40-04` Aküler.

Bu 16 kayıt da anlam onayı için ayrıdır. Ortak güvenli karar, bu metinleri onaylamamaktır.

## B — Her kategori için ayrı metin kararı

Anlamı farklı olan metinler tek onayda birleştirilmedi.

- 8.466 boş yuva için ayrı çeviri metni gerekmez. Kaynak yoktur. Karar E’dedir.
- 469 yanlış dil kaydı için ayrı doğru metin gerekmez. Kaynak yoktur. Karar F-ar ve F-en’dedir.
- 374 onaysız metnin anlamı onaylanacaksa her kayıt ayrıdır. Liste yukarıdaki tablo bölümündedir. Bu dosyada 374 satır kopyalanmadı.
- C6 ve C7 aşağıdadır.

## C — 113 ifade farkı

Mevcut metin üretilmiş dosyadır. Alternatif katalog metnidir. İkisi de hedef dilde geçerlidir. Taraf seçilmedi.

Hub notu tablodan alındı. “üretilmiş ile aynı”, hub etiketinin üretilmiş metinle aynı olduğunu söyler. Bu, katalog metnini eleyecek kanıt değildir.

Runtime katalog metnini önce kullanır. Üretilmiş dosyayı değiştirmek, katalog doluyken ekrandaki etiketi değiştirmez. Katalogu değiştirmek ekrandaki etiketi değiştirir. Bu belgede ikisi de değiştirilmedi.

Onaylı 20 karardaki `ve` yazımı bu yedi kayda kendiliğinden uygulanmaz. O 20 kayıt bu 113’ün içinde değildir.

### C1 — yalnız `&` ve `ve`, 7 kayıt

Aynı kelimeler. Fark bağlaçtadır. Yedi kayıt için tek tercih yeter. Başka farklara uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni |
|---|---|---|---|
| cat-01-01-05 | tr | Kazak & Triko | Kazak ve Triko |
| cat-01-02-04 | tr | Kazak & Triko | Kazak ve Triko |
| cat-01-01-13 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-02-13 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-03-08 | tr | Mont & Kaban | Mont ve Kaban |
| cat-01-01-14 | tr | Takım & Kombin | Takım ve Kombin |
| cat-01-03-07 | tr | Elbise & Etek | Elbise ve Etek |

- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: iki metin korundu. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Kelimeler aynı, bağlaç farklı. İkisi de Türkçe. Dosyaya yazılmadı.
- Etki: en ve ar değişmez. Onaylı `cat-01-08` ve `cat-01-09` değişmez.

### C2 — `Jean` ve `Jeans`, 3 kayıt

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni |
|---|---|---|---|
| cat-01-01-09 | en | Jean | Jeans |
| cat-01-02-08 | en | Jean | Jeans |
| cat-01-03-05 | en | Jean | Jeans |

- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: iki metin korundu. Açık kalan eksiklik: ifade farkı.
- Etki: Bu kimliklerin Türkçe `Jean` / `Kot Pantolon` satırı C3’tedir ve bu kararla değişmez.

### C3 — `Jean` ve `Kot Pantolon`, 3 kayıt

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni |
|---|---|---|---|
| cat-01-01-09 | tr | Jean | Kot Pantolon |
| cat-01-02-08 | tr | Jean | Kot Pantolon |
| cat-01-03-05 | tr | Jean | Kot Pantolon |

- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: iki metin korundu. Açık kalan eksiklik: ifade farkı.
- Etki: İngilizce C2 değişmez.

### C4 — `Aksesuarlar` ve `Aksesuar`, 4 kayıt

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni |
|---|---|---|---|
| cat-01-06-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-07-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-08-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-09-04 | tr | Aksesuarlar | Aksesuar |

- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: iki metin korundu. Açık kalan eksiklik: ifade farkı. Gerekçe: çoğul ve tekil duruyor.
- Etki: Başka diller ve başka kimlikler değişmez.

### C5 — `Bebek Kazak` ve `Bebek Kazağı`, 2 kayıt

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni |
|---|---|---|---|
| cat-01-04-06 | tr | Bebek Kazak | Bebek Kazağı |
| cat-17-01-06 | tr | Bebek Kazak | Bebek Kazağı |

- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: iki metin korundu. Açık kalan eksiklik: ifade farkı.
- Etki: Almanca ad `Baby Kazak` değişmez. Kimlikler birleştirilmez.

### C6 — tekil üçüncü seviye farklar, 5 kayıt

Her satır ayrı anlam taşır.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-01-02-11 | tr | Takım Elbise | Elbise Takımı | yok |
| cat-01-03-10 | tr | Okul Giyim | Okul Kıyafeti | yok |
| cat-01-04-03 | tr | Zıbın | Kruvaze Body | yok |
| cat-01-04-08 | tr | Bebek Mont | Bebek Montu | yok |
| cat-01-05-05 | tr | Termal İçlik | Termal İç Giyim | yok |

- Kullanıcı kararı: E ONAYLANDI, her satır ayrı, taraf seçilmesin. Uygulama sonucu: metinler korundu. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Beş satırın kelimeleri farklıdır. Dosyaya yazılmadı.
- Etki: Diğer satırlar değişmez.

### C7 — birinci seviye, kategori başına karar

89 satır, 33 kategori kimliği. Kullanıcı kararı E ONAYLANDI: taraf seçilmesin. Uygulama sonucu: satırlar korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı. Bir kimliğin satırları birlikte durur. Başka kimliğe uygulanmaz.

`cat-25` emekli üst kategoridir. Buradaki üç satır onun birinci seviye etiket farkıdır. Altındaki 15 düğüm aktif kuyruğa eklenmez.

### cat-02

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-02 | ar | التجميل والعناية الشخصية | مستحضرات التجميل والعناية الشخصية | üretilmiş ile aynı |

### cat-03

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-03 | en | Cleaning Products | Cleaning & Home Care | üretilmiş ile aynı |
| cat-03 | tr | Temizlik Ürünleri | Temizlik ve Ev Bakımı | üretilmiş ile aynı |
| cat-03 | ar | منتجات التنظيف | التنظيف والعناية بالمنزل | üretilmiş ile aynı |

### cat-04

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-04 | en | School & Office Supplies | Office, School & Stationery | üretilmiş ile aynı |
| cat-04 | tr | Okul ve Ofis Malzemeleri | Ofis, Okul ve Kırtasiye | üretilmiş ile aynı |
| cat-04 | ar | المدرسة والمكتب | المكتب والمدرسة والقرطاسية | üretilmiş ile aynı |

### cat-06

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-06 | en | Pet Supplies | Pet Supplies & Care | üretilmiş ile aynı |
| cat-06 | tr | Evcil Hayvan Ürünleri | Evcil Hayvan ve Bakım | üretilmiş ile aynı |
| cat-06 | ar | مستلزمات الحيوانات | مستلزمات الحيوانات والعناية | üretilmiş ile aynı |

### cat-07

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-07 | en | Garden | Garden & Gardening | üretilmiş ile aynı |
| cat-07 | tr | Bahçe | Bahçe ve Peyzaj | üretilmiş ile aynı |
| cat-07 | ar | الحديقة | الحديقة والبستنة | üretilmiş ile aynı |

### cat-08

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-08 | en | Work Safety & Workwear | Workwear & Safety | üretilmiş ile aynı |
| cat-08 | tr | İş Güvenliği ve İş Kıyafetleri | İş Kıyafeti ve İş Güvenliği | üretilmiş ile aynı |
| cat-08 | ar | معدات السلامة والملابس المهنية | ملابس العمل والسلامة المهنية | üretilmiş ile aynı |

### cat-09

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-09 | en | Tools & Hardware | Tools & Workshop | üretilmiş ile aynı |
| cat-09 | tr | Aletler ve Hırdavat | Aletler ve Atölye | üretilmiş ile aynı |
| cat-09 | ar | الأدوات والعدد | الأدوات والورشة | üretilmiş ile aynı |

### cat-10

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-10 | en | Home & Living | Home & Household | üretilmiş ile aynı |
| cat-10 | tr | Ev ve Yaşam | Ev ve Ev Eşyası | üretilmiş ile aynı |
| cat-10 | ar | المنزل والمعيشة | المنزل والأدوات المنزلية | üretilmiş ile aynı |

### cat-11

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-11 | en | Furniture | Furniture & Living | üretilmiş ile aynı |
| cat-11 | tr | Mobilya | Mobilya ve Yaşam | üretilmiş ile aynı |
| cat-11 | ar | الأثاث | الأثاث والمعيشة | üretilmiş ile aynı |

### cat-12

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-12 | en | Electronics | Electronics & Consumer Electronics | üretilmiş ile aynı |
| cat-12 | tr | Elektronik | Elektronik ve Tüketici Elektroniği | üretilmiş ile aynı |
| cat-12 | ar | الإلكترونيات | الإلكترونيات وأجهزة الترفيه | üretilmiş ile aynı |

### cat-16

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-16 | en | Bags & Accessories | Bags, Luggage & Accessories | üretilmiş ile aynı |
| cat-16 | tr | Çanta ve Aksesuar | Çanta, Valiz ve Aksesuar | üretilmiş ile aynı |
| cat-16 | ar | الحقائب والإكسسوارات | الحقائب والحقائب السفر والإكسسوارات | üretilmiş ile aynı |

### cat-17

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-17 | en | Mother & Baby | Baby & Nursery | üretilmiş ile aynı |
| cat-17 | tr | Anne ve Bebek | Bebek ve Çocuk Odası | üretilmiş ile aynı |
| cat-17 | ar | الأم والطفل | الرضيع وغرفة الطفل | üretilmiş ile aynı |

### cat-18

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-18 | en | Toys & Kids | Toys & Games | üretilmiş ile aynı |
| cat-18 | tr | Oyuncak ve Çocuk | Oyuncak ve Oyun | üretilmiş ile aynı |
| cat-18 | ar | الألعاب والأطفال | الألعاب | üretilmiş ile aynı |

### cat-19

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-19 | ar | الهوايات والترفيه | الهوايات وأوقات الفراغ | üretilmiş ile aynı |

### cat-20

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-20 | en | Livestock & Farm Equipment | Agriculture & Farming | üretilmiş ile aynı |
| cat-20 | tr | Hayvancılık ve Çiftlik Ekipmanı | Tarım ve Çiftçilik | üretilmiş ile aynı |
| cat-20 | ar | معدات تربية الحيوانات | الزراعة | üretilmiş ile aynı |

### cat-21

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-21 | en | Construction | DIY, Building & Construction | üretilmiş ile aynı |
| cat-21 | tr | İnşaat | Kendin Yap, İnşaat ve Yapı | üretilmiş ile aynı |
| cat-21 | ar | البناء والتشييد | الأشغال والبناء | üretilmiş ile aynı |

### cat-22

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-22 | en | Electrical & Lighting | Lighting & Lamps | üretilmiş ile aynı |
| cat-22 | tr | Elektrik ve Aydınlatma | Aydınlatma ve Lambalar | üretilmiş ile aynı |
| cat-22 | ar | الكهرباء والإضاءة | الإضاءة والمصابيح | üretilmiş ile aynı |

### cat-24

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-24 | en | Kitchen & Dining | Kitchen & Cooking | üretilmiş ile aynı |
| cat-24 | tr | Mutfak ve Yemek | Mutfak ve Pişirme | üretilmiş ile aynı |
| cat-24 | ar | المطبخ والطعام | المطبخ والطبخ | üretilmiş ile aynı |

### cat-25

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-25 | en | Food & Beverages | Food & Supermarket | yok |
| cat-25 | tr | Gıda ve İçecek | Gıda ve Süpermarket | yok |
| cat-25 | ar | الأغذية والمشروبات | الأغذية والسوبرماركت | yok |

### cat-28

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-28 | en | Office & Business | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-28 | tr | Ofis ve Ticaret | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-28 | ar | المكتب والتجارة | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

### cat-30

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-30 | en | Industrial & Commercial Equipment | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-30 | tr | Endüstriyel ve Ticari Ekipman | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-30 | ar | معدات صناعية وتجارية | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

### cat-31

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-31 | en | Security & Surveillance | Smart Home & Security | üretilmiş ile aynı |
| cat-31 | tr | Güvenlik ve Gözetim | Akıllı Ev ve Güvenlik | üretilmiş ile aynı |
| cat-31 | ar | الأمن والمراقبة | المنزل الذكي والأمان | üretilmiş ile aynı |

### cat-32

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-32 | en | Travel & Luggage | Travel & Mobility | üretilmiş ile aynı |
| cat-32 | tr | Seyahat ve Valiz | Seyahat ve Mobilite | üretilmiş ile aynı |
| cat-32 | ar | السفر والحقائب | السفر والتنقل | üretilmiş ile aynı |

### cat-33

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-33 | en | Garden Hobby & Camping | Outdoor, Camping & Adventure | üretilmiş ile aynı |
| cat-33 | tr | Bahçe Hobi ve Kamp | Outdoor, Kamp ve Macera | üretilmiş ile aynı |
| cat-33 | ar | الحديقة والتخييم | الهواء الطلق والتخييم والمغامرة | üretilmiş ile aynı |

### cat-34

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-34 | en | Seasonal & Celebrations | Seasonal & Holiday Items | üretilmiş ile aynı |
| cat-34 | tr | Sezonluk ve Kutlama | Sezonluk ve Bayram Ürünleri | üretilmiş ile aynı |
| cat-34 | ar | موسمي واحتفالات | موسمي ومناسبات | üretilmiş ile aynı |

### cat-35

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-35 | en | Decoration | Home Decor | üretilmiş ile aynı |
| cat-35 | tr | Dekorasyon | Ev Dekorasyonu | üretilmiş ile aynı |
| cat-35 | ar | الديكور | ديكور المنزل | üretilmiş ile aynı |

### cat-36

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-36 | en | Personal Electronics & Mobile | Mobile & Telecommunications | üretilmiş ile aynı |
| cat-36 | tr | Kişisel Elektronik ve Mobil | Mobil ve Telekomünikasyon | üretilmiş ile aynı |
| cat-36 | ar | الإلكترونيات الشخصية والجوال | الجوال والاتصالات | üretilmiş ile aynı |

### cat-37

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-37 | ar | التصوير والفيديو | الصورة والفيديو | üretilmiş ile aynı |

### cat-38

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-38 | en | Computer & Gaming | Computer & IT | üretilmiş ile aynı |
| cat-38 | tr | Bilgisayar ve Oyun | Bilgisayar ve BT | üretilmiş ile aynı |
| cat-38 | ar | الكمبيوتر والألعاب | الكمبيوتر وتقنية المعلومات | üretilmiş ile aynı |

### cat-40

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-40 | en | Energy & Solar | Heating, Climate & Energy | üretilmiş ile aynı |
| cat-40 | tr | Enerji ve Solar | Isıtma, İklim ve Enerji | üretilmiş ile aynı |
| cat-40 | ar | الطاقة والطاقة الشمسية | التدفئة والمناخ والطاقة | üretilmiş ile aynı |

### cat-41

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-41 | en | Offers & Special Collections | General Products & Marketplace | üretilmiş ile aynı |
| cat-41 | tr | Fırsatlar ve Özel Koleksiyonlar | Genel Ürünler ve Pazar Yeri | üretilmiş ile aynı |
| cat-41 | ar | العروض والمجموعات الخاصة | منتجات عامة والسوق | üretilmiş ile aynı |

### cat-44

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-44 | tr | Kişisel Bakım | Vücut Bakımı | üretilmiş ile aynı |

### cat-45

Bu kimliğin dil satırları birlikte değerlendirilir. Başka kategoriye uygulanmaz.

| Kategori kimliği | Dil | Üretilmiş metin | Katalog metni | Hub |
|---|---|---|---|---|
| cat-45 | tr | Eczane ve Medikal Ürünler | Eczane ve Tıbbi Ürünler | üretilmiş ile aynı |

## D — 12 tekrarlanan Almanca ad

Her çift ayrı karardır. Aynı ad, aynı ürün anlamına gelmez. Otomatik birleştirme yok.

| Ad | Kimlikler | Kullanıcı kararı |
|---|---|---|
| Arbeit Schuhe | cat-08-01, cat-15-06 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Babybekleidung | cat-01-04, cat-17-01 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Büro Möbel | cat-11-03, cat-28-01 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Filter | cat-05-02, cat-23-05 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Garten Möbel | cat-07-08, cat-11-04 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Haarpflege | cat-02-02, cat-44-01 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Koffer | cat-16-05, cat-32-01 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Puzzle | cat-18-04, cat-19-05 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Reise Taschen | cat-16-03, cat-32-02 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Sicherheit Kameras | cat-12-07, cat-31-01 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Spielzeug | cat-06-08, cat-17-05 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |
| Werkstatt Ausrüstung | cat-09-08, cat-30-03 | F ONAYLANDI: kimlik ve ad korundu. Tekrar açık. |

- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: ad dosyasına yazılmadı. Açık kalan eksiklik: tekrar.
- Gerekçe: Hangi kimliğin adının değişeceği ayrıca seçilmeden yazılmaz.
- Etki: Çeviri yuvaları ve diğer çiftler kendiliğinden değişmez.

## Korunanlar

- Onaylı 20 çelişki kararı.
- Önceki 135 kaynak eşitlemesi.
- 9.309 kuyruk kapsamı.
- `reviewed` sayısı sıfır.
- Emekli kategorilerin 15 düğümü aktif kuyrukta değil.
- Satış kilidi, egress engeli ve canlı motor bayrakları bu dosyayla değişmez.
