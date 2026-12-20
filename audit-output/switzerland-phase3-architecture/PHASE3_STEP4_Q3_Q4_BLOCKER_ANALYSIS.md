# Adım 4. Soru 3 ve 4 engel analizi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor soru 3 ve 4’ün neden açık kaldığını ve cevap için hangi kaynağın gerektiğini yazar. Hukuki sonuç üretmez. İki soru `Açık` kalır. Alan listesi yazılmaz. Adım 4 tamamlanmış sayılmaz. Adım 5 açılmaz.

Okunanlar: `PHASE3_OPEN_DECISIONS.md`, `PHASE3_STEP4_SCOPE_REVIEW.md`, `PHASE3_SWITZERLAND_REQUIREMENTS.md`, `PHASE3_GAP_ANALYSIS.md`, `PHASE3_FINAL_REPORT.md`, `audit-output/switzerland-phase2-final-source-audit/SWITZERLAND_PHASE2_FINAL_OPEN_QUESTIONS.md`, aynı klasördeki `SWITZERLAND_PHASE2_FINAL_AUDIT_REPORT.md` ve `SWITZERLAND_PHASE2_PRHG_AUDIT.md`. Katalogda `cat-41`, `cat-32` ve `cat-49` başlıkları `docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.md` içinde bu turda görüldü. Fedlex bu turda yeniden açılmadı. Faz 2 dosyalarına yazılmadı.

T1-b, T2-a, T3 ve T5-a durur. T4 `PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING` olarak durur. Beş teknik doğrulama açıktır.

## Soru 3

### Soru metni

Faz 2 kaydı: Mega katalogda 52 üst düzey `YES` kimliği vardır. `cat-41` yoktur. Hangi SKU hangi kimliğin altındadır?

Faz 3 kaydı: Açık. Hangi SKU hangi katalog kimliğindedir? `cat-41` yoktur. Ürün ve veri sahibi.

### Neden açık

Faz 2 denetimi kimlik listesini saymıştır. SKU ile kimlik eşlemesini yazmamıştır. `PHASE3_GAP_ANALYSIS.md`, katalog kimliği ile SKU eşlemesinin `productValidation.js` içinde zorunlu olmadığını yazar. Eşleme ürün ve veri sahibinin kararıdır. Bu karar dosyalarda yoktur.

Bu tur katalog dosyasında şunu gördü. Üst düzey `YES` `cat-40` satırından sonra gelen üst düzey `YES` satırı `cat-42`dir. `cat-41` ayrı bir satırdadır ve işareti `PARTIAL`dir. Başlığı `Allgemeine Produkte & Marktplatz`dır. Faz 2’nin “`YES` kümesinde `cat-41` yoktur” cümlesi bu `PARTIAL` satırıyla çelişen bir iddia olarak bu turda yeniden sayılmadı. 52 sayısı bu turda yeniden sayılmadı. `PARTIAL` satırın bir SKU’yu taşıyıp taşımadığı da yazılmadı.

### Açıklığa kavuşacak konu

Her SKU’nun hangi katalog kimliğinin altında durduğu. `cat-41`in `YES` kimlik mi, `PARTIAL` başlık mı, yoksa kullanılmayan bir taslak mı olduğu. Bu, İsviçre hukukunun bir hükmü olarak bu kayıtlarda cevaplanmamıştır.

### Kaynak

İç kaynak `docs/catalog-expansion/BUZZARD_MEGA_CATEGORY_CATALOG.md`dir. Faz 2 bu dosyadaki üst düzey `YES` satırlarını ölçü almıştır. Bu tur aynı dosyada `PARTIAL` `cat-41` satırını görmüştür.

Resmî İsviçre mevzuatı bu soruya SKU eşlemesi vermez. Faz 2’nin açtığı beş Fedlex metni, bir Buzzard SKU’sunu bir `cat-` kimliğine bağlayan bir cetvel içermez. Bu tur Fedlex’i yeniden açmadı. Eksik olan, ürün sahibinin SKU listesi ile katalog kimliği arasındaki kayıttır.

### Uzmanlık

Ürün sahibi ve veri sahibi. Faz 3 kaydı soruyu böyle işaretler. Hukukçu, kimlik eşlemesinin kendisini bu kayıtlardan üretemez.

### İnsan kararı

Ürün ve veri sahibi, her SKU için bir kimlik seçer ve `cat-41`in durumunu `YES`, `PARTIAL` veya kapsam dışı diye kendisi yazar. Bu rapor o seçimi yapmaz.

### Cevaptan önce güvenli hazırlık

Soru metnini `Açık` tutmak. `YES` `cat-40` ile `YES` `cat-42` arasındaki boşluğu ve `PARTIAL` `cat-41` satırını not etmek. Eşlemeyi ürün sahibine bırakmak.

### Cevaptan önce yasak

Alan listesini doldurmak. SKU veya katalog şeması tasarlamak. Bir SKU’yu bir kimliğe yazmak. `cat-41`i yok saymak veya üst kimlik yapmak. Ürün kaydına yazmak.

## Soru 4

### Soru metni

Faz 2 kaydı: Hangi stok taşınır eşya veya elektriktir, hangisi hizmet veya yalnız dijital edimdir?

Faz 3 kaydı: Açık. Hangi stok taşınır eşya veya elektriktir, hangisi hizmet veya dijital edimdir? Uzman.

### Neden açık

Faz 2 PrHG denetimi Art. 3’ü şöyle yazar: ürün, başka bir taşınıra veya taşınmaza parça olsa bile her taşınır eşya ve elektriktir. Aynı denetim, hangi stokun taşınır eşya, hangisinin hizmet veya yalnız dijital edim olduğunun ürün dosyasından çıkmadığını yazar. Kategori listesi bir SKU’nun hatalı ürün olduğunu söylemez. `cat-32` ve `cat-49` bu yüzden açık bırakılmıştır.

Bu tur o iki başlığı katalogda gördü. `YES` `cat-32` `Reisen & Mobilität`dir. `YES` `cat-49` `Bücher, Medien & Unterhaltung`dır. Bu başlıklar stokun hukukî niteliğini seçmez. Fedlex bu turda yeniden açılmadı. Art. 3 cümlesi, Faz 2’nin 18 Aralık 2026 okumasından aktarılır. Kaynak adresi o denetimde `https://www.fedlex.admin.ch/eli/cc/1993/3122_3122_3122/de` olarak yazılıdır.

### Açıklığa kavuşacak konu

Her stok satırının PrHG Art. 3’teki taşınır eşya veya elektrik tanımına girip girmediği, yoksa hizmet veya yalnız dijital edim mi olduğu. `PHASE3_SWITZERLAND_REQUIREMENTS.md` sınıf boşsa ürünün CH vitrinine uygun işaretlenemeyeceğini yazar. Sınıf bu turda boş bırakılır.

### Kaynak

Faz 2’nin açtığı PrHG metni, SR 221.112.944, Art. 3. Bu tur metni yeniden açmadı. Ürün dosyasında stokun taşınır, elektrik, hizmet veya dijital diye ayrıldığı bir alan Faz 3 boşluk notunda yoktur. Hizmet ve dijital edim için ayrıca açılmış bir Fedlex maddesi bu kayıtlarda gösterilmez. Eksik olan, stok bazında uzman sınıflandırmasıdır.

### Uzmanlık

Faz 2 PrHG notu, hatanın varlığı ve ürün niteliği için hukukçu ile ürün dosyasını birlikte ister. Faz 3 kaydı soruyu uzman diye işaretler. Ürün sahibi, satılan şeyin eşya mı edim mi olduğunu bilir. Hukukçu, o olguyu Art. 3 karşısında değerlendirir. Bu rapor ikisinin yerine geçmez.

### İnsan kararı

Uzman, ürün sahibinin stok olgusuyla birlikte her stok için taşınır eşya, elektrik, hizmet veya yalnız dijital edim der. `cat-32` ve `cat-49` için de ayrı karar gerekir. Kategori adı bu kararı vermez.

### Cevaptan önce güvenli hazırlık

Soru metnini `Açık` tutmak. Art. 3’ün Faz 2’de okunduğunu ve ürün dosyasından sonuç çıkmadığını not etmek. `cat-32` ve `cat-49` başlıklarını örnek olarak bırakmak. Sınıfı boş bırakmak.

### Cevaptan önce yasak

Bir stoku taşınır, elektrik, hizmet veya dijital diye işaretlemek. Ürün sınıfı belirlemek. Kategori adından PrHG kapsamı çıkarmak. İthalatçı sıfatı varsaymak. Şemaya sınıf alanı eklemek.

## Özet

Soru 3 açık kalır. Bekleme gerekçesi, SKU ile katalog kimliği eşlemesinin yazılmamış olmasıdır. `PARTIAL` `cat-41` satırı bu turda görüldü. Faz 2’nin `YES` kümesinde yokluk cümlesi yeniden sayılmadı. Gerekli karar ürün ve veri sahibinindir. Eksik kaynak, SKU’yu kimliğe bağlayan iç kayıttır. Resmî mevzuat bu eşlemeyi taşımaz.

Soru 4 açık kalır. Bekleme gerekçesi, stokun taşınır eşya, elektrik, hizmet veya yalnız dijital edim diye ürün dosyasından ayrılmamasıdır. Faz 2, PrHG Art. 3’ü okumuş ve `cat-32` ile `cat-49`ı açık bırakmıştır. Gerekli karar hukukçu ile ürün sahibinindir. Eksik kaynak, stok bazında bu sınıflandırmadır. Bu tur Fedlex’i yeniden açmadı.

İki soru da `Açık`tır. Alan listesi oluşturulmadı. Adım 4 tamamlanmadı. Adım 5 açılmadı.

## Doğrulama

- Soru 1–31 `PHASE3_OPEN_DECISIONS.md` içinde `Açık`tır. Bu rapor o dosyayı değiştirmedi.
- T4 ön yönü ve beş teknik doğrulama durur.
- Faz 2 klasörlerine yazılmadı.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna ve veri tabanına yazılmadı.
