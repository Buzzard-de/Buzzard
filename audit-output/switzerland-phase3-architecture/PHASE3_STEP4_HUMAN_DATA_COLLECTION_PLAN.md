# Adım 4 insan veri toplama planı

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu belge soru 3 ve 4 için eksik ürün bilgisinin nasıl toplanacağını ve nasıl doğrulanacağını yazar. Yalnızca plandır. SKU eşlemesi yazılmaz. Ürün sınıfı seçilmez. Hukuk hükmü verilmez. İki soru `Açık` kalır. Adım 4 tamamlanmış sayılmaz. Adım 5 açılmaz.

Dayanak, aynı klasördeki `PHASE3_STEP4_DATA_AVAILABILITY_REVIEW.md` okumasıdır. Bu tur katalog, ürün dosyası ve veri tabanı yeniden yazılmadı. Fedlex bu turda açılmadı. Faz 1 ve Faz 2 dosyalarına yazılmadı.

T1-b, T2-a, T3 ve T5-a durur. T4 ön yönü ve beş teknik doğrulama durur.

## Mevcut kayıt ve eksik kayıt

Mevcut kayıt, veri varlık incelemesinde okunan satırdır. Eksik kayıt, aynı incelemede bulunmayan veya doğrulanamayan bilgidir. Eksik satır bu planda doldurulmaz.

| Konu | Mevcut kayıt | Eksik kayıt |
| --- | --- | --- |
| JSON üst SKU | 15 adet. Kimlikler `BUZ-AUTO-000001` ile `BUZ-AUTO-000015` arasındadır. | Bu listenin dışında, ürün sahibinin henüz vermediği SKU. |
| JSON kategori bağlantısı | 15 üst SKU yalnız `cat-05` ailesindedir. | `cat-32`, `cat-40`, `cat-41`, `cat-42` ve `cat-49` altında SKU satırı. |
| Varyant SKU | JSON’da üst ürüne bağlı varyant kimlikleri vardır. Ayrı `category_id` taşımazlar. | Varyantın kendi katalog kimliği ve gerekçesi. |
| Veri tabanı ürün satırı | `products` 26 satırdır. `category_id` 1–6 sayısal kategoridir. | Sayısal kategori ile `cat-*` kimliği arasındaki kayıt. `pim_core_category_mappings` boştur. |
| Katalog kimliği | `cat-32`, `cat-40`, `cat-42` ve `cat-49` `YES` üst kimliktir. `cat-41` canlıdır ve `PARTIAL`dir. | Bir SKU’nun İsviçre dosyasında hangi kimliğe bağlanacağı. `cat-41`in `YES` kimlik olması. |
| Eşleme gerekçesi ve onay | Yok. | Ürün sahibinin gerekçesi, doğrulayan belge ve insan onayı. |
| Ürün niteliği | Açıklama metinleri vardır. Bir PDF adresi vardır ve dosya çalışma ağacında bulunmamıştır. `product_type` değeri `simple`dir. | Taşınır eşya, elektrik, hizmet, dijital edim veya karma yapı için ürün sahibinin belgesi. Metnin kanıt olup olmadığı doğrulanmamıştır. |

`data/taxonomy/master_shop_l1_mapping.json` içindeki `cat-40`, `cat-41` ve `cat-42` satırları mağaza kimliği ile ana taksonomi kodunu yazar. SKU eşlemesi değildir. Bu plan onları eşleme gerekçesi saymaz.

## Soru 3. Katalog kimliği

Her SKU için aşağıdaki paket istenir. Paket bir şema alanı değildir. İnsanların getireceği kayıttır.

| İstenen bilgi | Kim sağlar | Nasıl doğrulanır |
| --- | --- | --- |
| Mevcut SKU kimliği | Ürün sahibi, sattığı stok kimliğini yazar. | Katalog ve veri sorumlusu, kimliği `data/buzzard_products.json` ve `server/data/buzzard.db` içindeki mevcut satırlarla karşılaştırır. Kayıtta yoksa yeni kimlik yazılmaz. SKU `BEKLEMEDE` kalır. |
| Mevcut kategori bağlantısı | Katalog ve veri sorumlusu, okunan bağlantıyı olduğu gibi çıkarır. | JSON’da 15 üst SKU için bağlantı `cat-05` ailesidir. Veri tabanında bağlantı sayısal kategoridir. İkisi aynı kimlik diye birleştirilmez. |
| İsviçre katalog kimliği | Ürün sahibi, İsviçre dosyasında kullanılmasını istediği mevcut `cat-*` kimliğini yazar. | Katalog ve veri sorumlusu, kimliğin canlı ağaçta durduğunu `data/buzzard_categories.json` ile kontrol eder. `PARTIAL` `cat-41` `YES` kimlik yapılmaz. Resmî mevzuat bu eşlemeyi taşımaz. |
| Eşleştirme gerekçesi | Ürün sahibi, neden bu SKU’nun bu kimliğe bağlandığını kendi cümlesiyle yazar. | Gerekçe, kategori adından üretilmez. Gerekçe yoksa eşleme yazılmaz. |
| Doğrulayan kayıt veya belge | Ürün sahibi, gerekçeyi taşıyan iç kaydı veya belgeyi verir. | Katalog ve veri sorumlusu, belgenin SKU’yu ve istenen kimliği birlikte gösterip göstermediğine bakar. Gösterim yoksa paket eksiktir. |
| İnsan onayı | İnsan onay sorumlusu, paketi kabul veya bekletme diye işaretler. | Onay, ürün sahibi, katalog ve veri sorumlusu ve hukuk uzmanı aynı SKU için ayrı kayıt bırakmadan yazılmaz. AI bu onayı veremez. |

`cat-05` altındaki mevcut bağlantı, İsviçre katalog kimliği diye kabul edilmiş bir karar değildir. O bağlantı yalnız bugünkü dosyada duran değerdir. Ürün sahibi aynı kimliği İsviçre dosyası için de isterse bunu ayrı gerekçe ve onayla yazmalıdır.

`cat-32`, `cat-40`, `cat-42` ve `cat-49` canlı üst kimliktir. Altlarında okunan SKU yoktur. Ürün sahibi bu kimliklere stok bağlamak isterse önce SKU kimliğini ve gerekçeyi getirir. Bu plan o bağı yazmaz.

`cat-41` canlı `PARTIAL` kayıttır. Düzey 2 adları satış yuvalarıdır. Bir SKU bu yuvaya bağlanmak istenirse ürün sahibi gerekçeyi ayrıca yazar. Katalog ve veri sorumlusu `PARTIAL` işaretini silmez. Hukuk uzmanı, bu yuvanın ürün kimliği sayılıp sayılamayacağını ayrıca değerlendirir.

## Soru 4. Ürün niteliği

Her SKU için ürün sahibinden kanıt istenir. Aşağıdaki türler örnektir. Bir türün istenmesi, SKU’nun o türe girdiğine karar vermek değildir.

| İstenen kanıt | Ürün sahibinden beklenen | Bu planda yapılmayan |
| --- | --- | --- |
| Ürün teknik dokümanı | SKU’yu açıkça taşıyan teknik belge. | Belgeden sınıf seçmek. |
| Üretici açıklaması | Üreticinin SKU veya ürün adı için yazdığı açıklama. | Açıklamayı hukukî nitelik saymak. |
| Ürün kullanım kılavuzu | Kullanımın eşya, edim veya ikisi birlikte olduğunu gösteren kılavuz. | Kılavuzdan hüküm çıkarmak. |
| Elektrik ve teknik özellikler | Gerilim, akü, güç veya benzeri teknik değeri taşıyan belge. Değer yoksa ürün sahibi yokluğu yazar. | Değer yokluğunu elektriksiz eşya kararına çevirmek. |
| Hizmet sözleşmesi veya hizmet açıklaması | Satılan şey edim ise sözleşme veya hizmet metni. | Metni olmayan SKU’yu hizmet saymak. |
| Dijital ürün teslimat açıklaması | Teslimin dosya, erişim veya benzeri dijital edim olduğunu anlatan kayıt. | Kategori adından dijital edim çıkarmak. |
| Birlikte sunulan ürün ve hizmet belgeleri | Eşya ile edimin aynı satışta durduğu durumu anlatan belge. | Birlikte sunumu varsaymak. |

Mevcut açıklama metinleri ve tek PDF adresi bu kanıt paketinin yerine geçmez. PDF dosyası çalışma ağacında bulunmamıştır. `simple` değeri hukukî nitelik değildir. `cat-32` ve `cat-49` adları kanıt değildir.

Hukuk uzmanı, ürün sahibinin getirdiği olguyu İsviçre mevzuatı karşısında değerlendirir. PrHG Art. 3 uygulaması bu değerlendirmeye aittir. Bu plan o uygulamayı yazmaz.

## Onay ve sorumluluk

Dört rol ayrıdır. Bir rol diğerinin kaydını tamamlamaz.

Ürün sahibi gerçek ürün bilgisini ve belgeyi sağlar. SKU kimliğini, İsviçre dosyası için istediği katalog kimliğini, eşleme gerekçesini ve nitelik kanıtını getirir. Bilmediği satırı boş bırakır.

Katalog ve veri sorumlusu mevcut kayıtları kontrol eder. JSON bağlantısını, sayısal kategori satırını, canlı `cat-*` kimliğini ve `PARTIAL` işaretini dosyadaki haliyle karşılaştırır. Yeni eşleme yazmaz. Eksik belgeyi var saymaz.

Hukuk uzmanı İsviçre mevzuatının uygulanmasını değerlendirir. Değerlendirme, ürün sahibinin olgusu ve katalog sorumlusunun kayıt kontrolü durduktan sonra yapılır. Kategori adından veya `simple` değerinden hüküm üretmez.

İnsan onay sorumlusu nihai kararı onaylar. Onay, üç kaydın da aynı SKU için durmasını ister: ürün sahibi paketi, katalog kontrolü, hukuk değerlendirmesi. Eksik pakette onay `BEKLEMEDE` kalır.

AI eksik kaydı işaretleyebilir ve belgeleri düzenleyebilir. Hukuk kararı veremez. Kendisini onaylayamaz. Ürün sahibi, katalog sorumlusu, hukuk uzmanı veya insan onay sorumlusu yerine cümle yazamaz.

## Bekleme

Bir SKU, aşağıdaki satırlardan biri boşsa `BEKLEMEDE` kalır.

- Ürün sahibinin SKU kimliği mevcut kayıtla doğrulanmamıştır.
- Mevcut kategori bağlantısı ile istenen İsviçre katalog kimliği ayrı ayrı yazılmamıştır.
- Eşleme gerekçesi yoktur.
- Gerekçeyi taşıyan kayıt veya belge yoktur.
- Nitelik kanıtı yoktur veya dosyası bulunamamıştır.
- Hukuk uzmanının değerlendirmesi yoktur.
- İnsan onay sorumlusunun onayı yoktur.

Boş satır tahminle doldurulmaz. Kategori adı, ürün adı, `simple` değeri ve mağaza taksonomi kodu eksik belgenin yerine yazılmaz.

Soru 3 ve 4, bu onaylar alınmadan kapatılmaz. Bugün hiçbir SKU için bu paket tamam değildir. İki soru `Açık` kalır. Okunan 15 JSON SKU, 26 veri tabanı satırı ve `cat-32`, `cat-40`, `cat-41`, `cat-42`, `cat-49` kimlikleri bu nedenle `BEKLEMEDE`dir.

## Kısıtlar

Bu plan alan listesi yazmaz. Veri tabanı, şema ve migration açmaz. SKU eşlemesi ve ürün sınıflandırması yapmaz. Faz 1 ve Faz 2 dosyalarına yazmaz. Adım 5’i başlatmaz.

31 hukuk sorusu açık kalır. T4’ün beş teknik doğrulaması açık kalır.

## Doğrulama

- Soru 1–31 `Açık`tır. Bu plan karar dosyasını değiştirmedi.
- T4’ün beş teknik doğrulaması açıktır.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına, Faz 1’e ve Faz 2’ye yazılmadı.
- Adım 5 açılmadı.
