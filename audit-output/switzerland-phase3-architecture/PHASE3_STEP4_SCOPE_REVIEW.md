# Adım 4 kapsam incelemesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor `PHASE3_IMPLEMENTATION_PLAN.md` içindeki Adım 4’ün yazılı kapsamını çıkarır. Alan listesi yazılmaz. Şemaya alan eklenmez. Sınıf doldurulmaz. T1-b, T2-a, T3, T5-a ve T4’ün ön yönü değişmez. Soru 1–31 cevaplanmaz. Adım 5 açılmaz.

Kullanıcı bu tur için kapsam incelemesini onayladı. Bu onay, listenin doldurulması veya kod yazımı değildir.

## Plandaki tanım

Adım 4’ün metni şudur:

SKU, katalog kimliği, taşınır veya hizmet, ürün sınıfı ve ithalatçı sıfatı için alan listesini yaz. Alanları şemaya ekleme. Sınıf boş kalır. Liste, soru 3 ve 4 cevaplanmadan doldurulmaz.

Bağımlılık: Adım 3. Hukuk: soru 1–5 ve 7.

Planın giriş kuralı: açık soru kapanmadan adım belge olarak kalır. Kod, göç, işçi, canlı API, dağıtım ve Faz 2 yazımı bu sırada yoktur. Satış anahtarı `"0"` kalır. `data/standard-vat.json` değişmez.

## Amaç ve sınır

Amaç, beş konunun alan listesini yazmaktır: SKU, katalog kimliği, taşınır veya hizmet, ürün sınıfı, ithalatçı sıfatı.

Sınır, aynı cümlededir. Liste şemaya eklenmez. Ürün sınıfı boş kalır. Soru 3 ve 4 açıkken liste doldurulmaz. Soru 3, hangi SKU’nun hangi katalog kimliğinde olduğunu sorar ve `cat-41` yoktur. Soru 4, stokun taşınır eşya, elektrik, hizmet veya dijital edim olup olmadığını sorar. İkisi de `Açık`tır.

`PHASE3_SWITZERLAND_REQUIREMENTS.md` aynı sınırı bağlar. Sınıf boşsa ürün CH vitrinine uygun diye işaretlenemez. İthalatçı boş kalabilir. Boş değer Buzzard’ı ithalatçı yapmaz. PrHG, VKos, VREG ve ChemRRV sıfatları ayrı durur. Yerleşik ithalatçı ile genel ithal eden aynı alan değildir. Bu inceleme o sıfatları doldurmaz.

Soru 12–31 Adım 6’nın girişidir. Bu rapor onları Adım 4’e taşımaz. Soru 6 Adım 2’nin hukuk notudur. Adım 4 onu aramaz.

## Mevcut dosyalar ve bağımlılıklar

Planın bağımlılığı Adım 3’tür. Adım 3’ün kaydı T4’tür. T4 durumu `PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING` olarak kalır. Beş teknik doğrulama açıktır. Bu inceleme onları cevaplamaz ve bağımlılığı kapanmış saymaz.

Ürün zinciri `PHASE3_DEPENDENCY_MAP.md` içindedir. `server/lib/pim/productValidation.js` kimlik kalitesine bakar. Uygunluk kapısı katalog kimliği ve sınıf alanına bağlıdır. Sınıf, soru 3 ve 4’e bağlıdır. İthalatçı alanı soru 1, 2, 5 ve 7’ye bağlıdır.

`PHASE3_CURRENT_ARCHITECTURE.md` çekirdeği `server/lib/pim/productCore.js` diye adlandırır. `productValidation.js` SKU, EAN, marka, başlık, açıklama, kategori, görsel, fiyat, stok ve tedarikçi alanına bakar. Kozmetik dosyası, elektrikli cihaz, pil, madde ve ithalatçı rolü bu kontrolde yoktur.

`PHASE3_GAP_ANALYSIS.md` ürün sınıfı, ithalatçı ve katalog kimliği ile SKU eşlemesinin bu doğrulamada zorunlu olmadığını yazar. `cat-41` eksiktir. PrHG rolü için kayıt alanı yoktur. Bu boşluklar listelenir. Alan eklenmez.

Adım 5, fiyat geçmişini Adım 1 ve Adım 4’ten sonraya bırakır. Adım 6, kapı taslaklarını Adım 4’ten sonraya bırakır. Bu rapor o iki adıma geçmez.

## T1–T5 ile ilişki

T1-b durur. Dört kargo yolu ayrı kalır. Adım 4 kargo kaynağını birleştirmez.

T2-a durur. `getExchangeRate` CHF fiyat üretmez. Adım 4 fiyat veya kur yazmaz.

T3 mimari tercihi durur. İsviçre vergi yapılandırması AB tablosundan ayrıdır. Dosya, Tax Provider bağlantısı ve oran yoktur. Adım 4 vergi dosyası açmaz.

T4 ön yönü durur. Ayrı onay türü mevcut `core_approvals` içinde tasarlanır. Yeni tablo ve yeni kuyruk yoktur. Mevcut satırlar değişmez. Vergi, kargo ve satış bu onayı kendiliğinden kullanmaz. Adım 4 onay satırı yazmaz ve beş doğrulamayı kapatmaz.

T5-a durur. Vitrindeki 0.081 ile sunucudaki `tax_rate_unknown` ayrıdır. Sunucu `BLOCKED` kalır. Adım 4 bu sayıyı tahsilat oranı yapmaz.

## Açık konular ve engeller

Soru 1, 2, 3, 4, 5 ve 7 açıktır. Plan, listenin soru 3 ve 4 cevaplanmadan doldurulmayacağını yazar. Bu engel durur.

T4’ün beş doğrulaması açıktır:

1. `task_id` olmadan `core_approvals` kaydı güvenli biçimde işleyebilir mi?
2. Onay sonrası mevcut `ASSIGNED` ve `resumeAfterApproval` davranışları nasıl engellenecek veya ayrıştırılacak?
3. `resource_type` ve `resource_id` mevcut şemayla uyumlu mu?
4. İnsan kimliği, onay kapsamı, tarih ve dayanak eksiksiz denetlenebilir mi?
5. Tek konuya verilen onayın başka ürünlere veya sistemlere yayılması teknik olarak engellenebilir mi?

Plan Adım 4’ü Adım 3’e bağlar. T4 kesinleşmemiştir. Bu inceleme o bağı tamamlanmış saymaz.

Sınıf boş kalır. Şema değişmez. `cat-41` yoktur. Hangi SKU’nun hangi kimlikte olduğu yazılmaz.

## Bu kapsamda yapılabilecek işlem

Planın izin verdiği ürün bir alan listesidir. Liste, soru 3 ve 4 açıkken doldurulmaz. Bu tur yalnız kapsamı yazar. Alan listesinin kendisi yazılmaz.

## Yasak işlemler

- Alanları şemaya eklemek.
- Ürün sınıfını doldurmak.
- Soru 3 ve 4 açıkken listeyi doldurmak.
- Soru 1–31’i cevaplamak veya `KAPALI` işaretlemek.
- T1-b, T2-a, T3, T5-a veya T4 ön yönünü değiştirmek.
- T4’ün beş doğrulamasını varsayımla cevaplamak.
- Onay satırı eklemek, tablo açmak veya göç yazmak.
- Vergi oranı, kur veya kargo tutarı yazmak.
- `data/standard-vat.json` içine `CH` koymak.
- Üretim kodunu, veri tabanını, Faz 1’i veya Faz 2’yi değiştirmek.
- İşçi, entegrasyon, dağıtım, commit, push veya merge.
- `BUZZARD_SALES_ENABLED` değerini `"0"` dışında yapmak.
- Adım 5, Adım 6 veya Adım 7’ye geçmek.

## Tamamlanma koşulları

Koşullar planın kendi cümleleridir.

- Beş konu için alan listesi yazılmış olur: SKU, katalog kimliği, taşınır veya hizmet, ürün sınıfı, ithalatçı sıfatı.
- Alanlar şemada yoktur. Sınıf boştur.
- Soru 3 ve 4 cevaplanmadan liste dolu sayılmaz. İkisi bugün açıktır. Bu koşul sağlanmamıştır.
- Hukuk bağı soru 1–5 ve 7’dir. Altısı da açıktır. Plan, açık soru varken adımı belge olarak tutar.
- Bağımlılık Adım 3’tür. T4 son teknik doğrulamayı bekler. Bağımlılık bu raporda kapanmış işaretlenmez.
- `render.yaml` satır 118 ve 233 `"0"` kalır. `data/standard-vat.json` 27 AB kodu kalır ve `CH` içermez. Satışın `"1"` olması başarı ölçüsü değildir.

Bu tur bu koşulları tamamlamaz.

## Doğrulama

- T4 satırı `PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING` olarak durur.
- Soru 1–31 `Açık`tır.
- `data/standard-vat.json` 27 koddur ve `CH` yoktur.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına, Faz 1’e ve Faz 2’ye yazılmamıştır.

## Durulan yer

Adım 4’ün işi bu turda uygulanmadı. Liste, soru 3 ve 4 açıkken doldurulamaz. Adım 5 açılmaz. Sonraki iş ayrı kullanıcı onayına bağlıdır.
