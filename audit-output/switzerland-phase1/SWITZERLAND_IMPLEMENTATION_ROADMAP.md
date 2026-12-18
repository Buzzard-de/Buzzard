# İsviçre uygulama yol haritası

Denetim tarihi: 18 Aralık 2026, Europe/Berlin.

Bu dosya sırayı yazar. Hiçbir adım bu fazda başlatılmadı. Her adım ayrı insan onayı ister. AB-27 dosyası `data/standard-vat.json` bu sıranın hiçbir adımında değiştirilmez. `BUZZARD_SALES_ENABLED` 0 kalır. Onaysız çeviri üretilmez. Ücretli servis satın alınmaz. Şirkete yazılmaz.

## Şimdi doğru olan

İsviçre bağımsız bir ülke paketidir. Vitrindeki mevcut CH satırı bu paketin yerine geçmez. Tahsilat motoru CH’yi bugün durdurur. Bu duruş, paket yazılana kadar korunur.

## Sıra

### Adım 1. Hukuk paketi

İnsan onaylar:

- üç KDV oranının ürün sınıfları ve yürürlük tarihi
- posta siparişi eşiği ve temsilci gerekip gerekmediği
- çevrimiçi satışta cayma sözünün verilip verilmeyeceği
- garanti metninin Art. 210 OR ile sınırı
- FADP kapsamı ve yurt dışı aktarım
- SECO listesinin hangi kararnamelerden okunacağı

Çıktı bir hukuk notudur. Kod oranı değildir.

### Adım 2. Ayrı yapılandırma

Onaylı nottan sonra, AB dosyasının yanında duran yeni bir İsviçre dosyası tasarlanır. İçinde kod, alpha-3, CHF, +41, dört dil yuvası ve oranların kaynak adresi olur. Vitrin satırı bu dosyayı işaret edene kadar görüntü oranı tahsilata bağlanmaz.

Lihtenştayn bu adımın içinde değildir. Kendi hukuk notunu bekler.

### Adım 3. Vergi motoru

Ayrı dosya, `taxProvider` yanında ikinci bir okuyucuya bağlanır. CH için EUR sabitini kaldırır. Oran yoksa kasa durmaya devam eder. %2,6 ve %3,8 ürün sınıfı olmadan tek oran yazılmaz. `chargeable` hukuk onayı ve satış kapısı birlikte açılmadan `true` olmaz.

Test, CH’nin AB dosyasında hâlâ olmadığını ve kasanın onaysız oranda durduğunu gösterir.

### Adım 4. Kur

EUR/CHF için kaynak seçilir. Adaylar SNB ve BAZG satış kurudur. Kaynak seçilmeden fonksiyon `null` döner. Kur, fiyata kendiliğinden yazılmaz. Fiyat motorundaki %12 taban ve %38 öneri aynı kalır. İsviçre maliyeti kur, ithalat KDV’si, gümrükleme ve taşıma eklenerek ayrıca hesaplanır. Hesap öneridir, fiyat kaydı değildir.

### Adım 5. Tarife

Her SKU için Tares numarası insan onaylı bir tabloda durur. `customsAi.js` tahmini bu tablonun yerine geçmez. Sanayi vergisi kaldırması fasıl notu olarak durur, ürün vergisi sıfır diye kodlanmaz. Kısıt, pil, kozmetik ve makine sınıfları ayrı bayrak alır. Bayrak yokken ilan ve ihracat kararı `UNKNOWN` kalır.

### Adım 6. Taşıma

Swiss Post işletme listesi ile vitrin kademesi karşılaştırılır. İkisi eşitlenmeden vitrin rakamı sözleşme fiyatı sayılmaz. AB çıkışlı gönderi için ayrı tarif gerekir. DHL, DPD ve UPS ancak yayınlanmış İsviçre tarifesi ve sözleşme onayıyla kayda girer. Taşıyıcı API anahtarı bu yol haritasının parçası değildir.

### Adım 7. Ödeme ve pazar yeri

TWINT, QR-bill veya kart, sözleşme ve deneme anahtarı olmadan bağlanmaz. Galaxus satıcı şartı resmî satıcı sayfasından okunur. Komisyon üçüncü taraf blogdan alınmaz. Mevcut sandbox ülke listesine CH eklemek ilan yayını açmaz. Satış anahtarı bu adımda da 0 kalır.

### Adım 8. Dil

Dört yuva açılır: `de-CH`, `fr-CH`, `it-CH`, `rm`. Her yuva boş başlar. Almanca, Fransızca veya İtalyanca dosyasından kopya konmaz. Kategori, menü, hukuk, SEO ve müşteri hizmeti metinleri ayrı onay alır. Romanşça için onaylı kaynak yoksa yuva boş kalır ve arayüz başka dil göstermez.

### Adım 9. İade ve rapor

Cayma süresi, hukuk notundaki söz kadar olur. AB 14 gün kendiliğinden yazılmaz. İade rezervi fiyat önerisine girer, para hareketi başlatmaz. Finans raporu CH’yi CHF ve kur farkıyla ayırır. Almanya dışı %25 rezerv kovası İsviçre vergisi diye etiketlenmez.

### Adım 10. Tatil ve analitik

Resmî takvim satırı onaylandıktan sonra ulusal gün modülü yazılır. Kanton günleri uydurulmaz. Analitik, para birimi boş olan CH satırını ciroya katmaz.

## Bu sırada yapılmayacaklar

- `standard-vat.json` içine CH eklemek
- vitrindeki 0,081 değerini tahsilata bağlamak
- LI satırındaki 0,19 değerini bu işin içinde düzeltmek
- satış anahtarını açmak
- Guardian veya Render verisini kopyalamak
- tedarikçiye veya pazar yerine yazmak
- onaysız Romanşça veya hukuk metni üretmek

## Bitiş

Paket ancak hukuk notu, ayrı dosya, duran kasa testi, boş kur testi ve boş dil yuvası testi birlikte durunca bir sonraki onaya gelir. Canlı satış o onayın dışında, ayrı bir kapıdır.
