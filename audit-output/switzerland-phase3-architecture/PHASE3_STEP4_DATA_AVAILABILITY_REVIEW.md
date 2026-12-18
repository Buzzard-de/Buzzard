# Adım 4 veri varlık incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor soru 3 ve 4 için mevcut kayıtları okur. Eşleme oluşturulmaz. Ürün sınıfı seçilmez. İki soru `Açık` kalır. Adım 4 tamamlanmış sayılmaz. Adım 5 açılmaz.

Okunanlar: `docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.md` başlığı ve `cat-32`, `cat-40`, `cat-41`, `cat-42`, `cat-49` satırları. `data/buzzard_categories.json`. `data/buzzard_products.json`. `data/taxonomy/master_shop_l1_mapping.json` içinde `cat-40`, `cat-41` ve `cat-42` satırları. `server/data/buzzard.db` salt okunur sorgulandı. Fedlex bu turda açılmadı. Faz 1 ve Faz 2 dosyalarına yazılmadı.

T1-b, T2-a, T3 ve T5-a durur. T4 ön yönü ve beş teknik doğrulama durur.

## Durum özeti

| Veri alanı | Durum |
| --- | --- |
| Üst katalog kimlikleri `cat-32`, `cat-40`, `cat-42`, `cat-49` | MEVCUT |
| `cat-41` canlı kimliği | MEVCUT |
| `cat-41`in `YES` kimlik olması | EKSİK |
| `cat-41` `PARTIAL` gerekçesi | MEVCUT |
| Üst kategori ile alt kategori ağacı | MEVCUT |
| JSON ürünlerde SKU | MEVCUT |
| JSON SKU ile `cat-*` bağlantısı, yalnız `cat-05` altı | KISMEN MEVCUT |
| `cat-32`, `cat-40`, `cat-41`, `cat-42`, `cat-49` altında SKU | EKSİK |
| Veri tabanındaki sayısal kategori ile `cat-*` kimliği | EKSİK |
| Taşınır eşya, elektrik, hizmet, dijital edim veya karma nitelik alanı | EKSİK |
| Nitelik kanıtı olarak açıklama veya belge | DOĞRULANAMADI |

## Mevcut veri kaynakları

Katalog anlatısı `docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.md` içindedir. Başlık, `YES` için canlı ve yer tutucu olmayan düğümü, `PARTIAL` için canlı kimliği olup genel yer tutucu, kopya şablon, satış yuvası veya ürün çocukları eksik ebeveyni, `NO` için önerilip canlı ağaçta durmayan düğümü yazar. Aynı başlık her düğümün `integrationReadiness: NOT_READY` olduğunu yazar. Düzey 1 sayımı 58 düğüm, 52 `YES`, 1 `PARTIAL` ve 5 `NO`dur. Bu turda düzey 1 `PARTIAL` satırı yalnız `cat-41`dir.

Canlı ağaç `data/buzzard_categories.json` içindedir. `main_category_count` 53’tür. `cat-32`, `cat-40`, `cat-41`, `cat-42` ve `cat-49` düzey 1 kaydı olarak durur. Her birinin düzey 2 ve düzey 3 çocukları vardır. Düzey 3 düğümlerin çocuk dizisi boştur.

JSON ürün dosyası `data/buzzard_products.json` 15 üst SKU tutar. Hepsinin `category_id` ve `category_ids` alanı doludur. Değerler yalnız `cat-05` ve onun alt kimlikleridir: `cat-05-01`, `cat-05-02`, `cat-05-03`, `cat-05-04`, `cat-05-05`, `cat-05-07`, `cat-05-11`. Varyant SKU’ları ayrı `category_id` taşımaz.

`server/data/buzzard.db` içinde `products` 26 satırdır. `category_id` sayısal kategoridir: 21 satır `1`, birer satır `2`, `3`, `4`, `5` ve `6`. `categories` tablosu 8 addır: Automotive, Garden, Home, Pet, Sports, Cleaning, Textile, Electronics. Bu sayı `cat-*` kimliği değildir. `pim_core_products` bir satırdır ve `taxonomy_category_id` değeri `cat-05`dir. `pim_core_category_mappings` boştur. `pim30_products` bir satırdır, `product_type` değeri `simple`dir. `srch_products` 4 satırdır ve kategori adı yazar, `cat-*` yazmaz.

`data/taxonomy/master_shop_l1_mapping.json` `cat-40` için `bz.44`, `cat-41` için `bz.48`, `cat-42` için `bz.08` yazar. Bu satırlar SKU eşlemesi değildir.

## Soru 3. SKU ve katalog kimliği

### cat-40, cat-41, cat-42

`YES` `cat-40` `Heizung, Klima & Energie`dir. Canlı ağaçta 7 düzey 2 ve 28 düzey 3 çocuk vardır. `YES` `cat-42` `Heimtextilien`dir. Canlı ağaçta 4 düzey 2 ve 12 düzey 3 çocuk vardır. İki kimliğin altında bu turda okunan JSON ve veri tabanı SKU’ları yoktur.

`cat-41` canlı kayıttır. Adı `Allgemeine Produkte & Marktplatz`dır. Katalog işareti `PARTIAL`dir. `YES` kümesinde düzey 1 satırı yoktur. Faz 2’nin “`YES` kümesinde `cat-41` yoktur” cümlesi bu okumayla uyumludur. Canlı ağaçta kimlik vardır. 7 düzey 2 adı şunlardır: Neuheiten, Bestseller, Angebotsprodukte, Saisonprodukte, Outlet, Markenkollektionen, Geschäftskunden-Sonderprodukte. Her birinin 4 düzey 3 çocuğu vardır ve bu çocukların altı boştur.

`PARTIAL` gerekçesi katalog başlığının kendi tanımıdır: canlı kimlik vardır, düğüm genel yer tutucu, kopya şablon, satış yuvası veya ürün odaklı çocuğu eksik ebeveyndir. `cat-41` düzey 2 adları satış yuvalarıdır. Bu tur ürün sınıfı çıkarmaz.

### Bağlantılar

JSON’daki 15 SKU, `cat-05` ailesine bağlıdır. Bu, bütün katalog için bir eşleme değildir. `cat-32`, `cat-40`, `cat-41`, `cat-42` ve `cat-49` için SKU satırı bulunmadı. Veri tabanındaki 26 ürün satırı sayısal kategori kullanır. `cat-*` ile bu sayı arasındaki eşleme tablosu okunan kayıtlarda yoktur. `pim_core_category_mappings` sıfır satırdır.

Eksik SKU kaydı, bu beş kimliğin altındaki stoktur. Okunan dosyalar ve tablolar başka bir ticari SKU deposu göstermedi. Başka bir depoda ek SKU olup olmadığı bu turda doğrulanamadı.

## Soru 4. Ürün niteliği

JSON ürün anahtarlarında taşınır eşya, elektrik, hizmet, dijital edim veya karma ürün için bir alan yoktur. Veri tabanı kolon adlarında da bu beş nitelik yoktur. `pim30_products.product_type` değeri `simple`dir. Bu değer hukukî nitelik değildir.

Açıklama metni JSON’da 15 üründe vardır. Veri tabanında da ad ve açıklama kolonları vardır. Metin, nitelik kanıtı diye işaretlenmemiştir. Bu tur metinden sınıf seçmez. Bu yüzden açıklamanın hukukî nitelik kanıtı olup olmadığı `DOĞRULANAMADI`dır.

Belge alanı JSON’da vardır. 15 üründen 1’i `Produktdatenblatt (PDF)` yazar ve adres `/documents/buzzard-test-bremsscheibe.pdf`dir. Bu dosya çalışma ağacında bulunmadı. Diğer 14 JSON ürünün `documents` dizisi boştur. `product_images` sıfır satırdır. `pim_product_media` ve `pim30_product_media` birer satırdır. Bu kayıtlar nitelik belgesi diye doğrulanmadı.

### cat-32 ve cat-49

`YES` `cat-32` `Reisen & Mobilität`dir. Canlı düzey 2 adları: Koffer, Reise Taschen, Reise Zubehör, Nacken Kissen, Reisepass & Dokumente Zubehör, Fahrzeug Innen Reise. Her birinin 4 düzey 3 çocuğu vardır ve altları boştur.

`YES` `cat-49` `Bücher, Medien & Unterhaltung`dir. Canlı düzey 2 adları: Bücher, Filme & Serien, Musik & Games, Zeitschriften & Medien. Her birinin 3 düzey 3 çocuğu vardır ve altları boştur.

İki kimliğin altında okunan SKU yoktur. Kategori adı ürün sınıfı yapılmadı. Taşınır eşya, elektrik, hizmet, dijital edim veya karma yapı için kayıt `EKSİK`tir.

## Eksikler

Eksik SKU kayıtları: `cat-32`, `cat-40`, `cat-41`, `cat-42` ve `cat-49` altında SKU yoktur. JSON’daki 15 SKU ve veri tabanındaki 26 satır bu kimliklere bağlı değildir.

Eksik kategori bağlantıları: mega katalog kimliği ile veri tabanının sayısal kategorisi arasında satır yoktur. `pim_core_category_mappings` boştur. `cat-41` canlıdır ve `PARTIAL`dir. `YES` kimlik değildir.

Eksik ürün belgeleri: nitelik belgesi alanı dolu bir stok kanıtı bulunmadı. Tek PDF adresi dosyaya bağlanamadı.

## Ürün sahibinden istenecekler

Her SKU için tutulacak katalog kimliği. `cat-41`in satış yuvası olarak kalıp kalmayacağı. `cat-32`, `cat-40`, `cat-42` ve `cat-49` altında gerçekten satılacak SKU olup olmadığı. Her stok için taşınır eşya, elektrik, hizmet, dijital edim veya karma yapı olgusunun kendi kaydı. Bu rapor o bilgileri yazmaz.

## Hukukçu değerlendirmesi

PrHG Art. 3’ün bu stoklara uygulanması. Kategori adının veya `simple` tipinin hukukî nitelik sayılıp sayılamayacağı. `PARTIAL` `cat-41` yuvasının bir ürün kimliği sayılıp sayılamayacağı. Açıklama metninin nitelik kanıtı olup olmadığı. Bu tur hüküm üretmez. Soru 3 ve 4 `Açık` kalır.

## Doğrulama

- Soru 1–31 `Açık`tır. Bu rapor karar dosyasını değiştirmedi.
- T4’ün beş teknik doğrulaması açıktır.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına, Faz 1’e ve Faz 2’ye yazılmadı.
- Adım 5 açılmadı.
