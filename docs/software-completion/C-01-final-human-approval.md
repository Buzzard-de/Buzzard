# C-01 — son insan onayı

Durum kaynağı `docs/software-completion/C-01-closeout.md`. Bu dosya onay satırlarının dökümüdür.

Hazırlandı 6 Aralık 2026, Europe/Berlin. Dal `cursor/phases-33-50-completion-c293`. HEAD `474bf7a4a9f5fd4d4c26a7afc8979f9f20e890e8`. PR #519 açık ve birleştirilmemiş.

Kaynak: `docs/software-completion/C-01-bulk-human-decisions.md`. Satırlar o dosyadan alındı.

Uygulama 6 Aralık 2026, Europe/Berlin. Kullanıcı A–H kararlarını onayladı. Uygulama yazmamaktır. Çeviri üretilmedi. Kategori metni değiştirilmedi. `reviewed` yazılmadı. Onaylı 20 karar (G) ve önceki 135 eşitleme (H) korundu. C-01 `VERIFIED_COMPLETE` değildir. Eksikler açıktır.

Mevcut metin üretilmiş dosyadaki metindir. Alternatif metin katalogdaki metindir.

## Uygulama kaydı — genel kararlar

Kullanıcı aşağıdaki kararları onayladı. Onay, metin yazımı veya `reviewed` değildir. Her madde kaydedildi. Etiket dosyasına yazılmadı.

Kaydedilen onay cümleleri:

1. `E onaylıyorum. 8.466 eksik çeviri boş kalsın. Almanca kategori adı çeviri yazılmasın.`
2. `F-ar onaylıyorum. 281 Arapça yuvadaki Latin veya Türkçe metin geçerli Arapça çeviri sayılmasın. Yerine metin yazılmasın.`
3. `F-en onaylıyorum. 188 İngilizce yuvadaki Türkçe metin geçerli İngilizce çeviri sayılmasın. Yerine metin yazılmasın.`
4. `G onaylıyorum. 374 onaysız metin onaysız kalsın. Anlam onayı kayıt kayıt verilsin.`
5. `D-koru onaylıyorum. 12 tekrarlanan Almanca ad ve kimlikleri şimdilik değişmesin.`

| Kod | Kayıt | Kullanıcı kararı | Kapsam | Uygulama sonucu | Açık kalan eksiklik | Gerekçe |
|---|---|---|---|---|---|---|
| A, önceki E | 8.466 | ONAYLANDI: boş kalsın | Eksik çeviri | Boş bırakıldı. Almanca ad yazılmadı. Tamamlanmış sayılmadı. | Çeviri yok | Aynı kimlik ve dilde kaynak yok. Almanca fallback çeviri değildir. |
| B, önceki F-ar | 281 | ONAYLANDI: geçerli Arapça sayılmasın | Yanlış dil, ar | Metin değiştirilmedi. Yeni Arapça yazılmadı. | Yanlış dil açık | Latin veya Türkçe metin Arapça çeviri değildir. |
| C, önceki F-en | 188 | ONAYLANDI: geçerli İngilizce sayılmasın | Yanlış dil, en | Metin değiştirilmedi. Yeni İngilizce yazılmadı. | Yanlış dil açık | Türkçe metin İngilizce çeviri değildir. |
| D, önceki G | 374 | ONAYLANDI: onaysız kalsın | Mevcut metin | Metin korundu. reviewed yazılmadı. | Anlam onayı açık | Metin duruyor. Anlamlar farklıdır. |
| E, C1–C7 | 113 | ONAYLANDI: taraf seçilmesin | İfade farkı | İki metin korundu. Eşitleme yapılmadı. | İfade farkı açık | İki metin de hedef dilde geçerlidir. |
| F, önceki D-koru | 12 | ONAYLANDI: kimlik ve ad korunsun | Tekrarlanan Almanca ad | İki kimlik korundu. Ad değiştirilmedi. | Tekrar açık | Aynı ad iki kimliği birleştirmez. |
| G | 20 | KORUNDU | Önceden onaylı çelişki | Metinler aynı bırakıldı. | Yok | Kullanıcı bu 20 kararı yeniden açmadı. |
| H | 135 | KORUNDU | Önceki kaynak eşitlemesi | Eşitlenmiş satırlar aynı bırakıldı. | Yok | Bu işlem o satırları geri almaz. |

## C1–C7

113 satırın tamamı aşağıdadır. Kullanıcı kararı E: taraf seçilmesin. Uygulama sonucu: mevcut metin ve alternatif metin korundu. Katalog ile üretilmiş dosya eşitlenmedi. Açık kalan eksiklik: ifade farkı. Hub etiketinin üretilmiş metinle aynı olması katalog metnini elemez. Runtime katalogu önce okur.

Onaylı 20 karardaki `ve` yazımı C1’e kendiliğinden uygulanmaz.

### C1 — yalnız `&` ve `ve`

- Kayıt sayısı: 7
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Yedi kayıtta kelimeler aynıdır. Fark yalnız `&` ve `ve` bağlacındadır. İkisi de Türkçedir. Önceki 20 onay bu kimlikleri kapsamaz.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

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
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Üç kimlikte mevcut metin `Jean`, alternatif `Jeans`. Almanca düğüm adı da `Jean`. İkisi de etiket olarak duruyor. Türkçe satırlar C3’tedir ve bu tercihle değişmez.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-01-09 | en | Jean | Jeans |
| cat-01-02-08 | en | Jean | Jeans |
| cat-01-03-05 | en | Jean | Jeans |

### C3 — Türkçe Jean / Kot Pantolon

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Üç kimlikte mevcut metin `Jean`, alternatif `Kot Pantolon`. İkisi de Türkçedir ve farklı kelimelerdir. İngilizce C2 bu tercihle değişmez.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-01-09 | tr | Jean | Kot Pantolon |
| cat-01-02-08 | tr | Jean | Kot Pantolon |
| cat-01-03-05 | tr | Jean | Kot Pantolon |

### C4 — Aksesuarlar / Aksesuar

- Kayıt sayısı: 4
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Dört kimlikte aynı çift vardır. Mevcut metin çoğul, alternatif tekildir. Anlam farkı bu tercihin içindedir. Başka dile uygulanmaz.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-06-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-07-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-08-04 | tr | Aksesuarlar | Aksesuar |
| cat-01-09-04 | tr | Aksesuarlar | Aksesuar |

### C5 — Bebek Kazak / Bebek Kazağı

- Kayıt sayısı: 2
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: İki kimlikte aynı çifttir. Fark çekim ekidir. Kimlikler birleştirilmez. Almanca ad değişmez.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin |
| --- | --- | --- | --- |
| cat-01-04-06 | tr | Bebek Kazak | Bebek Kazağı |
| cat-17-01-06 | tr | Bebek Kazak | Bebek Kazağı |

### C6 — tekil üçüncü seviye farklar

- Kayıt sayısı: 5
- Kullanıcı kararı: E ONAYLANDI, her satır ayrı kalsın, taraf seçilmesin. Uygulama sonucu: metinler korundu. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Beş satırın kelimeleri birbirinden farklıdır. Bir satırın tercihi diğerine uygulanmaz.
- Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-01-02-11 | tr | Takım Elbise | Elbise Takımı | yok |
| cat-01-03-10 | tr | Okul Giyim | Okul Kıyafeti | yok |
| cat-01-04-03 | tr | Zıbın | Kruvaze Body | yok |
| cat-01-04-08 | tr | Bebek Mont | Bebek Montu | yok |
| cat-01-05-05 | tr | Termal İçlik | Termal İç Giyim | yok |

### C7 — birinci seviye, 33 kategori, 89 satır

Her kategori kimliği ayrı karardır. Aynı kimliğin dil satırları birlikte gösterilir. Bir kimliğin tercihi başka kimliğe uygulanmaz.

Kullanıcı kararı, 33 kimliğin hepsinde E ONAYLANDI: taraf seçilmesin. Gerekçe: üretilmiş metin ve katalog metni hedef dilde geçerlidir ve farklı anlam veya kapsam taşır. Uygulama sonucu: 89 satır korundu. Açık kalan eksiklik: ifade farkı.

`cat-25` emekli üst kategoridir. Aşağıdaki üç satır onun birinci seviye etiket farkıdır. Altındaki 15 düğüm aktif kuyruğa eklenmez.

Durum: karar kaydedildi. Metin yazılmadı. Eksiklik açık. Tamamlanmış veya çevrilmiş değildir.

#### cat-02

- Kayıt sayısı: 1
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-02 | ar | التجميل والعناية الشخصية | مستحضرات التجميل والعناية الشخصية | üretilmiş ile aynı |

#### cat-03

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-03 | en | Cleaning Products | Cleaning & Home Care | üretilmiş ile aynı |
| cat-03 | tr | Temizlik Ürünleri | Temizlik ve Ev Bakımı | üretilmiş ile aynı |
| cat-03 | ar | منتجات التنظيف | التنظيف والعناية بالمنزل | üretilmiş ile aynı |

#### cat-04

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-04 | en | School & Office Supplies | Office, School & Stationery | üretilmiş ile aynı |
| cat-04 | tr | Okul ve Ofis Malzemeleri | Ofis, Okul ve Kırtasiye | üretilmiş ile aynı |
| cat-04 | ar | المدرسة والمكتب | المكتب والمدرسة والقرطاسية | üretilmiş ile aynı |

#### cat-06

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-06 | en | Pet Supplies | Pet Supplies & Care | üretilmiş ile aynı |
| cat-06 | tr | Evcil Hayvan Ürünleri | Evcil Hayvan ve Bakım | üretilmiş ile aynı |
| cat-06 | ar | مستلزمات الحيوانات | مستلزمات الحيوانات والعناية | üretilmiş ile aynı |

#### cat-07

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-07 | en | Garden | Garden & Gardening | üretilmiş ile aynı |
| cat-07 | tr | Bahçe | Bahçe ve Peyzaj | üretilmiş ile aynı |
| cat-07 | ar | الحديقة | الحديقة والبستنة | üretilmiş ile aynı |

#### cat-08

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-08 | en | Work Safety & Workwear | Workwear & Safety | üretilmiş ile aynı |
| cat-08 | tr | İş Güvenliği ve İş Kıyafetleri | İş Kıyafeti ve İş Güvenliği | üretilmiş ile aynı |
| cat-08 | ar | معدات السلامة والملابس المهنية | ملابس العمل والسلامة المهنية | üretilmiş ile aynı |

#### cat-09

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-09 | en | Tools & Hardware | Tools & Workshop | üretilmiş ile aynı |
| cat-09 | tr | Aletler ve Hırdavat | Aletler ve Atölye | üretilmiş ile aynı |
| cat-09 | ar | الأدوات والعدد | الأدوات والورشة | üretilmiş ile aynı |

#### cat-10

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-10 | en | Home & Living | Home & Household | üretilmiş ile aynı |
| cat-10 | tr | Ev ve Yaşam | Ev ve Ev Eşyası | üretilmiş ile aynı |
| cat-10 | ar | المنزل والمعيشة | المنزل والأدوات المنزلية | üretilmiş ile aynı |

#### cat-11

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-11 | en | Furniture | Furniture & Living | üretilmiş ile aynı |
| cat-11 | tr | Mobilya | Mobilya ve Yaşam | üretilmiş ile aynı |
| cat-11 | ar | الأثاث | الأثاث والمعيشة | üretilmiş ile aynı |

#### cat-12

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-12 | en | Electronics | Electronics & Consumer Electronics | üretilmiş ile aynı |
| cat-12 | tr | Elektronik | Elektronik ve Tüketici Elektroniği | üretilmiş ile aynı |
| cat-12 | ar | الإلكترونيات | الإلكترونيات وأجهزة الترفيه | üretilmiş ile aynı |

#### cat-16

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-16 | en | Bags & Accessories | Bags, Luggage & Accessories | üretilmiş ile aynı |
| cat-16 | tr | Çanta ve Aksesuar | Çanta, Valiz ve Aksesuar | üretilmiş ile aynı |
| cat-16 | ar | الحقائب والإكسسوارات | الحقائب والحقائب السفر والإكسسوارات | üretilmiş ile aynı |

#### cat-17

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-17 | en | Mother & Baby | Baby & Nursery | üretilmiş ile aynı |
| cat-17 | tr | Anne ve Bebek | Bebek ve Çocuk Odası | üretilmiş ile aynı |
| cat-17 | ar | الأم والطفل | الرضيع وغرفة الطفل | üretilmiş ile aynı |

#### cat-18

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-18 | en | Toys & Kids | Toys & Games | üretilmiş ile aynı |
| cat-18 | tr | Oyuncak ve Çocuk | Oyuncak ve Oyun | üretilmiş ile aynı |
| cat-18 | ar | الألعاب والأطفال | الألعاب | üretilmiş ile aynı |

#### cat-19

- Kayıt sayısı: 1
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-19 | ar | الهوايات والترفيه | الهوايات وأوقات الفراغ | üretilmiş ile aynı |

#### cat-20

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-20 | en | Livestock & Farm Equipment | Agriculture & Farming | üretilmiş ile aynı |
| cat-20 | tr | Hayvancılık ve Çiftlik Ekipmanı | Tarım ve Çiftçilik | üretilmiş ile aynı |
| cat-20 | ar | معدات تربية الحيوانات | الزراعة | üretilmiş ile aynı |

#### cat-21

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-21 | en | Construction | DIY, Building & Construction | üretilmiş ile aynı |
| cat-21 | tr | İnşaat | Kendin Yap, İnşaat ve Yapı | üretilmiş ile aynı |
| cat-21 | ar | البناء والتشييد | الأشغال والبناء | üretilmiş ile aynı |

#### cat-22

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-22 | en | Electrical & Lighting | Lighting & Lamps | üretilmiş ile aynı |
| cat-22 | tr | Elektrik ve Aydınlatma | Aydınlatma ve Lambalar | üretilmiş ile aynı |
| cat-22 | ar | الكهرباء والإضاءة | الإضاءة والمصابيح | üretilmiş ile aynı |

#### cat-24

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-24 | en | Kitchen & Dining | Kitchen & Cooking | üretilmiş ile aynı |
| cat-24 | tr | Mutfak ve Yemek | Mutfak ve Pişirme | üretilmiş ile aynı |
| cat-24 | ar | المطبخ والطعام | المطبخ والطبخ | üretilmiş ile aynı |

#### cat-25

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-25 | en | Food & Beverages | Food & Supermarket | yok |
| cat-25 | tr | Gıda ve İçecek | Gıda ve Süpermarket | yok |
| cat-25 | ar | الأغذية والمشروبات | الأغذية والسوبرماركت | yok |

#### cat-28

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-28 | en | Office & Business | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-28 | tr | Ofis ve Ticaret | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-28 | ar | المكتب والتجارة | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

#### cat-30

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-30 | en | Industrial & Commercial Equipment | Industrial & Commercial Supplies | üretilmiş ile aynı |
| cat-30 | tr | Endüstriyel ve Ticari Ekipman | Sanayi ve Ticari Malzeme | üretilmiş ile aynı |
| cat-30 | ar | معدات صناعية وتجارية | مستلزمات الصناعة والتجارة | üretilmiş ile aynı |

#### cat-31

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-31 | en | Security & Surveillance | Smart Home & Security | üretilmiş ile aynı |
| cat-31 | tr | Güvenlik ve Gözetim | Akıllı Ev ve Güvenlik | üretilmiş ile aynı |
| cat-31 | ar | الأمن والمراقبة | المنزل الذكي والأمان | üretilmiş ile aynı |

#### cat-32

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-32 | en | Travel & Luggage | Travel & Mobility | üretilmiş ile aynı |
| cat-32 | tr | Seyahat ve Valiz | Seyahat ve Mobilite | üretilmiş ile aynı |
| cat-32 | ar | السفر والحقائب | السفر والتنقل | üretilmiş ile aynı |

#### cat-33

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-33 | en | Garden Hobby & Camping | Outdoor, Camping & Adventure | üretilmiş ile aynı |
| cat-33 | tr | Bahçe Hobi ve Kamp | Outdoor, Kamp ve Macera | üretilmiş ile aynı |
| cat-33 | ar | الحديقة والتخييم | الهواء الطلق والتخييم والمغامرة | üretilmiş ile aynı |

#### cat-34

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-34 | en | Seasonal & Celebrations | Seasonal & Holiday Items | üretilmiş ile aynı |
| cat-34 | tr | Sezonluk ve Kutlama | Sezonluk ve Bayram Ürünleri | üretilmiş ile aynı |
| cat-34 | ar | موسمي واحتفالات | موسمي ومناسبات | üretilmiş ile aynı |

#### cat-35

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-35 | en | Decoration | Home Decor | üretilmiş ile aynı |
| cat-35 | tr | Dekorasyon | Ev Dekorasyonu | üretilmiş ile aynı |
| cat-35 | ar | الديكور | ديكور المنزل | üretilmiş ile aynı |

#### cat-36

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-36 | en | Personal Electronics & Mobile | Mobile & Telecommunications | üretilmiş ile aynı |
| cat-36 | tr | Kişisel Elektronik ve Mobil | Mobil ve Telekomünikasyon | üretilmiş ile aynı |
| cat-36 | ar | الإلكترونيات الشخصية والجوال | الجوال والاتصالات | üretilmiş ile aynı |

#### cat-37

- Kayıt sayısı: 1
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-37 | ar | التصوير والفيديو | الصورة والفيديو | üretilmiş ile aynı |

#### cat-38

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-38 | en | Computer & Gaming | Computer & IT | üretilmiş ile aynı |
| cat-38 | tr | Bilgisayar ve Oyun | Bilgisayar ve BT | üretilmiş ile aynı |
| cat-38 | ar | الكمبيوتر والألعاب | الكمبيوتر وتقنية المعلومات | üretilmiş ile aynı |

#### cat-40

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-40 | en | Energy & Solar | Heating, Climate & Energy | üretilmiş ile aynı |
| cat-40 | tr | Enerji ve Solar | Isıtma, İklim ve Enerji | üretilmiş ile aynı |
| cat-40 | ar | الطاقة والطاقة الشمسية | التدفئة والمناخ والطاقة | üretilmiş ile aynı |

#### cat-41

- Kayıt sayısı: 3
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-41 | en | Offers & Special Collections | General Products & Marketplace | üretilmiş ile aynı |
| cat-41 | tr | Fırsatlar ve Özel Koleksiyonlar | Genel Ürünler ve Pazar Yeri | üretilmiş ile aynı |
| cat-41 | ar | العروض والمجموعات الخاصة | منتجات عامة والسوق | üretilmiş ile aynı |

#### cat-44

- Kayıt sayısı: 1
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-44 | tr | Kişisel Bakım | Vücut Bakımı | üretilmiş ile aynı |

#### cat-45

- Kayıt sayısı: 1
- Kullanıcı kararı: E ONAYLANDI, taraf seçilmesin. Uygulama sonucu: metinler korundu, eşitleme yapılmadı. Açık kalan eksiklik: ifade farkı.
- Gerekçe: Bu kimliğin dil satırları aynı adlandırma farkının çevirileridir. Başka kategori kimliğine uygulanmaz.

| Kategori kimliği | Dil | Mevcut metin | Alternatif metin | Hub |
| --- | --- | --- | --- | --- |
| cat-45 | tr | Eczane ve Medikal Ürünler | Eczane ve Tıbbi Ürünler | üretilmiş ile aynı |

## Almanca ad tekrarları — 12

Kullanıcı kararı F, önceki `D-koru`: on iki adın hepsi için kimlik ve ad değişmesin. Bu koruma kaydedildi. Ad dosyasına yazılmadı. Bir çifti ayırmak sonraki insan kararıdır.

Mevcut durum: kimlik ve ad duruyor. Tekrar açık. Tamamlanmış değildir.

### 1. Babybekleidung

- Kategori kimlikleri: cat-01-04, cat-17-01
- Dil: de
- Mevcut ad: Babybekleidung
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 2. Haarpflege

- Kategori kimlikleri: cat-02-02, cat-44-01
- Dil: de
- Mevcut ad: Haarpflege
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 3. Filter

- Kategori kimlikleri: cat-05-02, cat-23-05
- Dil: de
- Mevcut ad: Filter
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 4. Spielzeug

- Kategori kimlikleri: cat-06-08, cat-17-05
- Dil: de
- Mevcut ad: Spielzeug
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 5. Garten Möbel

- Kategori kimlikleri: cat-07-08, cat-11-04
- Dil: de
- Mevcut ad: Garten Möbel
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 6. Arbeit Schuhe

- Kategori kimlikleri: cat-08-01, cat-15-06
- Dil: de
- Mevcut ad: Arbeit Schuhe
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 7. Werkstatt Ausrüstung

- Kategori kimlikleri: cat-09-08, cat-30-03
- Dil: de
- Mevcut ad: Werkstatt Ausrüstung
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 8. Büro Möbel

- Kategori kimlikleri: cat-11-03, cat-28-01
- Dil: de
- Mevcut ad: Büro Möbel
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 9. Sicherheit Kameras

- Kategori kimlikleri: cat-12-07, cat-31-01
- Dil: de
- Mevcut ad: Sicherheit Kameras
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 10. Reise Taschen

- Kategori kimlikleri: cat-16-03, cat-32-02
- Dil: de
- Mevcut ad: Reise Taschen
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 11. Koffer

- Kategori kimlikleri: cat-16-05, cat-32-01
- Dil: de
- Mevcut ad: Koffer
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

### 12. Puzzle

- Kategori kimlikleri: cat-18-04, cat-19-05
- Dil: de
- Mevcut ad: Puzzle
- Alternatif: yok
- Kayıt sayısı: 1 çift, 2 kimlik
- Kullanıcı kararı: F ONAYLANDI, kimlik ve ad korunsun. Uygulama sonucu: iki kimlik ve ad duruyor. Açık kalan eksiklik: tekrar.
- Gerekçe: Aynı ad iki kimliği birleştirmez.
- Gerekçe: Aynı ad, iki kimliğin aynı ürün olduğu anlamına gelmez. Hangi adın değişeceği ayrıca seçilmeden yazılmaz.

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

## C-01 durum ayrımı

- İnsan kararları: onaylandı ve kaydedildi. A–F yazmama kararları ile G ve H korumaları bu dosyadadır.
- Teknik doğruluk: etiket dosyaları bu kayıtla değişmedi. İlgili testler ayrıca çalıştırılır.
- Çeviri eksikleri: açık. 8.466.
- Yanlış dil kayıtları: açık. 469. Bunların 281’i Arapça yuvada, 188’i İngilizce yuvadadır.
- İnsan kararı bekleyen ifade farkları: açık. 113.
- Tekrarlanan Almanca adlar: açık. 12.
- C-01 `VERIFIED_COMPLETE` değildir. Kararların kaydı çeviriyi bitirmez.

## Korunanlar

- Onaylı 20 çelişki kararı.
- Önceki 135 kaynak eşitlemesi.
- 9.309 kuyruk kapsamı.
- `reviewed` sayısı sıfır.
- Emekli 15 düğüm aktif kuyrukta değil.
- Satış kilidi, egress engeli ve canlı motor bayrakları bu dosyayla değişmez.


## cat-02-01 uygulaması, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-01` / `Hautpflege` için 25 dil metnini onayladı. Metinler `lib/categories/translations/catalog-locale.json` içinde `textile.cat-02-01` altına yazıldı. Bu modelde ayrı bir `reviewed` alanı yoktur. Katalogda boş olmayan metin, reviewed kaydıdır. `en`, `tr`, `ar` ve `ga` yuvalarına yazılmadı. Başka kategori değişmedi. `reviewed` kuyruk alanının 25 kaydı `true` oldu. Açık kuyruk 9.409 kaldı. Satış kilidi ve egress değişmedi.


## cat-02-01 kalan dört dil, 7 Aralık 2026, Europe/Berlin

Kullanıcı `en`, `tr`, `ar` ve `ga` metinlerini onayladı. Katalog yuvaları boştu. Metinler `textile.cat-02-01` altına yazıldı. Önceki 25 dil aynı kaldı. `cat-02-01` için 29 hedef dil dolu. `reviewed` bu dört kayıtta `true`. Üretilmiş dosyalar değiştirilmedi. Ekran katalog metnini önce okur. Satış kilidi ve egress değişmedi.


## cat-02-02 yirmi beş dil, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-02` / `Haarpflege` için 25 dil metnini onayladı. Katalog yuvaları boştu. Metinler `textile.cat-02-02` altına yazıldı. `en`, `tr`, `ar` ve `ga` yazılmadı. `cat-02-01` değişmedi. `reviewed` bu 25 kayıtta `true`. Satış kilidi ve egress değişmedi.


## Grup 3, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-02` / `ga` ve `cat-02-03` için 24 dili onayladı. Boş yuvalara yazıldı. Toplam 25 kayıt. `cat-02-01` ve `cat-02-02` önceki 25 dili değişmedi. `reviewed` bu 25 kayıtta `true`. Satış kilidi ve egress değişmedi.


## Paket 1, 7 Aralık 2026, Europe/Berlin

Kullanıcı ilk 250 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. `cat-02-01` 29, `cat-02-02` 26 ve `cat-02-03` önceki 24 dil değişmedi. Bu 250 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. Satış kilidi ve egress değişmedi.


## Paket 2, 7 Aralık 2026, Europe/Berlin

Kullanıcı ikinci paketten 227 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. Önceki 329 onay ve paket 1 değişmedi. Bu 227 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. `cat-04-06` için 23 dil kataloğa yazılmadı ve `BEKLEMEDE` kaldı. Satış kilidi ve egress değişmedi.


## Paket 3, 7 Aralık 2026, Europe/Berlin

Kullanıcı üçüncü paketten 248 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. Önceki 556 onay değişmedi. Bu 248 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. 247 kayıt kalite denetimi PASS dayanağıyla yazıldı. `cat-05-09` / `bg` kalite PASS değildir. Dayanağı insan kararı ONAY ve metin `Аксесоари за интериора на автомобила`. `cat-05-04` / `mt` RED kaldı. `cat-05-05` / `ga` uzman incelemesinde kaldı. `cat-04-06` için 23 dil kataloğa yazılmadı ve `BEKLEMEDE` kaldı. Satış kilidi ve egress değişmedi.
