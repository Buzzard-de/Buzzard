# Faz 2 — İsviçre hukuk ve düzenleme araştırması

Okuma tarihi: 18 Aralık 2026, Europe/Berlin.

Dal `cursor/approval-gate-tests-c293`, HEAD `bcdeeabaa65f158c14d51bb01479191131082b55`. Bu dosya araştırma notudur. Hüküm vermez. Vergi oranı, çeviri ve ticari kural üretime yazılmadı. `BUZZARD_SALES_ENABLED` 0 olarak kaldı. AB-27 dosyası `data/standard-vat.json` açılmadı ve değiştirilmedi.

Buzzard etkisi, Faz 1’de okunan dosyalara dayanır. Tahsilat motoru `server/lib/commerce/taxProvider.js` CH için oran bulamaz ve kasayı durdurur. Vitrin `data/buzzard_europe_countries.json` içinde CH için kaynaksız `0.081` gösterir. Bu iki yol birbirine bağlanmadı.

## 1. Federal Vergi İdaresi

Kurum: Eidgenössische Steuerverwaltung, ESTV. Adres künyesi: Schwarztorstrasse 50, 3003 Bern.

### Üç oran

ESTV’nin İngilizce oran sayfası bugün şunu yazar:

- Normal oran %8,1.
- İndirimli oran %2,6. Sayfa kapsamı: alkollü içecekler hariç gıda, hayvan, tohum, kesme çiçek, tahıl, yem ve gübre, ilaç, reklamsız basılı ve elektronik yayın, ticari nitelikte olmayan radyo ve televizyon, 1 Ocak 2025’ten ay hali hijyen ürünleri. Restoran hizmetinin içindeki gıdaya normal oran uygulanır.
- Konaklama özel oranı %3,8. Geceleme ve kahvaltı.

Tarihçe sayfası bu üç oranı 1 Ocak 2024’ten beri gösterir. Sayfa, MWSTG için SR 641.20 ve MWSTV için SR 641.201 künyesini verir. Kanunun tam metni bu turda madde madde okunmadı. Oran sayfası idare açıklamasıdır.

Buzzard etkisi: vitrindeki tek sayı, normal oranla aynıdır ve indirimli oranı taşımaz. Tahsilat tablosunda CH yoktur. Konaklama oranı Buzzard’ın mal kataloğuna uymaz. Yine de üç oran tek satıra indirgenemez.

Yazılım işi, bu fazda yapılmadı. İleride ayrı bir İsviçre dosyası, hukuk onayı ve ürün sınıfı olmadan tahsilata bağlanamaz.

Uzman onayı: gerekir. Hangi SKU’nun %2,6 kapsamında olduğu mali müşavir ve gerekirse hukukçu işidir.

### Yabancı e-ticaret ve CHF 100.000

ESTV posta siparişi sayfası ve yabancı işletme bilgi notu birlikte okundu.

Küçük gönderi, ithalat vergi tutarı CHF 5’e kadar olduğu için ithalat vergisinden muaf olan gönderidir. Bir posta siparişi işletmesi bu gönderilerden yılda en az CHF 100.000 ciro yaparsa, teslimler yurt içi teslim sayılır. İşletme KDV siciline girer.

Art. 4a MWSTV özeti, sayfanın kendi anlatımıdır: eşik aşılan ayın sonuna kadar teslim yeri yurt dışıdır. Sonraki aydan itibaren yurt dışından İsviçre’ye tüm teslimlerin yeri yurt içidir. İşletme malları kendi adına ithal eder. Eşik sonra altına düşer ve bu ESTV’ye bildirilmezse, işletmenin gönüllü olarak vergiye girdiği kabul edilir.

Kayıttan sonra hem küçük gönderiler hem ithalat vergisi CHF 5’i aşan gönderiler yurt içi vergiye girer. Küçük gönderide ithalat vergisi alınmamaya devam eder. Kayıtlı işletme, indirim şartları varsa ithalat vergisini girdi vergisi olarak düşebilir ve ithalatçı sayılır.

Eşikten önce `Unterstellungserklärung Ausland` ile gönüllü tabi olma mümkündür. Bu ayrı bir ESTV iznidir.

Yurt içi, sayfanın dipnotunda İsviçre, Lihtenştayn ve Büsingen’dir. Bilgi notu buna EuroAirport’un İsviçre sektörünü ekler. Bu turda havaalanı sektörünün sınırları ölçülmedi.

Buzzard’ın bugünkü cirosu bu eşikle karşılaştırılmadı. Eşik aşılmış veya aşılmamış diye bir sonuç yoktur.

Yazılım işi: ciro sayacı, küçük gönderi ayrımı ve sicil durumu ancak mali müşavir tanımından sonra tasarlanır. Bu fazda sayaç yazılmadı.

Uzman onayı: gerekir.

### Vergi temsilcisi

ESTV yabancı işletme sayfası ve MWST-0620 formu:

İsviçre’de yerleşimi, merkezi veya daimi işletmesi olmayan mükellef, usul yükümlülükleri için İsviçre’de mukim bir temsilci atar. Temsilci gerçek kişi veya tüzel kişi olabilir. Avukat veya fiduciaire olmak zorunda değildir. Temsilci olmadan çevrimiçi kayıt tamamlanmaz.

Form, temsilcinin yazışmayı kabul ettiğini, ESTV’nin muhatabı olduğunu ve denetimde belgeye erişim verdiğini yazar. Vergi borcundan müşterek sorumluluk doğmaz. Temsil, daimi işletme oluşturmaz. Görev biterse ESTV’ye hemen haber verilir ve yeni temsilci atanır.

Bu temsilci, veri koruma temsilcisi değildir. FADP’de yabancı özel kişi için aynı görev bu turda bir madde olarak bulunmadı. Bu eksik, görev yoktur anlamına gelmez. Açık sorudur.

Uzman onayı: gerekir. Buzzard’ın yerleşim yeri ve mükellef olup olmadığı bu notla karara bağlanmadı.

## 2. Federal Gümrük ve Sınır Güvenliği Ofisi

Kurum: Bundesamt für Zoll und Grenzsicherheit, BAZG.

### İthalat vergisi ve küçük tutar

BAZG kurye sayfası bugün şunu yazar:

- Her yurt dışı gönderi beyan edilir. Posta ve koli beyanını taşıyıcı, gönderenin verisiyle yapar. CN 23 koli, CN 22 mektup içindeki mal için anılır.
- İthalat KDV’si matrahın %8,1’idir. Belirli mallarda %2,6. Ayrıntı için MWSTG madde 25 anılır.
- Vergi tutarı CHF 5’e kadar alınmaz. Sayfa bunu %8,1’de yaklaşık CHF 62, %2,6’da yaklaşık CHF 193 matraha bağlar.
- Gümrük vergisi de idari nedenle CHF 5’in altındaysa alınmaz. Bu, KDV eşiğiyle aynı eşik değildir.
- Matrah, çevrimiçi alışverişte fatura veya satış sözleşmesidir. İsviçre’deki varışa kadar olan masraflar ve ithalat vergileri matraha eklenir. Ayrı gösterilen yabancı KDV matraha girmez.
- Yabancı para, ithalat vergisi doğmadan önceki son işlem gününün satış kuruyla CHF’ye çevrilir. Genelde önceki gündür. Kur tablosu açılmadı. Sayı yazılmadı.
- Hediye istisnası bu sayfanın genel çevrimiçi alışveriş cümlesinin dışındadır. Çevrimiçi satın alınan mal genel hükümlere tabidir.
- Yolcu beraberindeki CHF 150, 1 Ocak 2025’ten ayrı bir sayfadadır ve posta siparişine uygulanmaz.

Taşıyıcının gümrükleme ücreti BAZG tarafından belirlenmez. Sayfa, ücretin firmadan firmaya değiştiğini ve sorunun taşıyıcıya sorulacağını yazar. Tutar uydurulmadı.

### Tares

BAZG, başlık başına güncel oranı Elektronik Gümrük Tarifesi `https://www.tares.ch` adresine bırakır. Ücretsiz veri dosyalarının bağlayıcı olmadığını, bağlayıcı olanın mevzuat olduğunu yazar. Bu turda hiçbir SKU için tarife numarası sorgulanmadı. `server/lib/customsAi.js` içindeki `8708` ve TARIC benzeri sonek bir Tares sonucu değildir.

### Sanayi vergisi ve menşe

1 Ocak 2024’te sanayi gümrük vergisi kalkmıştır. Kapsam, fasıl 25–97, fasıl 35 ve 38’deki tarım sayılan bazı ürünler hariç. Malın İsviçre’de kalacağı ithalatta ön menşe belgesi aranmaz. Serbest ticaret ortağına yeniden ihraçta aranır.

Aynı gün açılan kurye sayfası, tercihli menşe için geçerli menşe ispatının zorunlu olduğunu da yazar. İki cümle birlikte duruyor. Tercih talep edilmeden vergisi zaten sıfır olan sanayi malı ile tercih ispatı arasındaki sınır, bu notta çözülmedi. Gümrük müşaviri sorusudur. Ürün vergisi sıfır diye kodlanamaz. Tarım ve balık bu kaldırmanın dışındadır. Alkol, tütün, gıda, tekstil ve mücevher için sayfa daha yüksek vergilerden söz eder.

### İthalatçı, DDP ve DAP

BAZG Yayın 52.25, baskı 2025, 1 Ocak 2025’ten geçerli. R-69-01 aynı tarihi taşır ve kanunun ötesinde hak doğmayacağını yazar.

Teslim bir ithalata yol açıyorsa, kural olarak gümrük beyanındaki ithalatçı teslimi alandır. Teslimi alan, ithalat vergisi borcunun doğduğu anda malın taşındığı kişidir. Borç, düzgün beyan BAZG tarafından kabul edilince doğar. MWSTG madde 56 anılır.

Taşımayı bağımsız bir üçüncü yapıyorsa, belirleyici olan Incoterm değil, taşıma emrini kimin verdiğidir. Tedarikçi emri verirse sevkiyat teslimidir. Alıcı emri verirse alış teslimidir. Metin açıkça der: navlun ödeyen koşulları, yani Incoterms, bu ayrım için belirleyici değildir. Yalnızca ipucu olabilir.

İstisna, tedarikçinin ESTV veya Lihtenştayn vergi idaresinden `Unterstellungserklärung` izni olması ya da posta siparişi kuralıyla sicile girmesidir. O zaman tedarikçi kendi adına ithal eder.

DDP ve DAP, bu iki belgede İsviçre kanununun tanımladığı teslim şekilleri olarak geçmez. ICC’nin ticari terimleridir. Bir mağazanın “gümrük ödendi” cümlesi, BAZG’ye göre tek başına ithalatçıyı değiştirmez. Buzzard’ın DDP vaadi vermesi bu turda hukuken onaylanmadı. DAP için de aynı şey geçerlidir.

Yazılım işi: teslim şekli alanı, taşıma emrini kim verdiğini ve sicil durumunu ayrı tutmalıdır. DDP kutusu ithalatçı kimliğini doğru kabul etmemelidir. Bu alan bu fazda açılmadı.

Uzman onayı: gerekir.

## 3. Federal Veri Koruma ve Bilgi Komiseri

FADP, SR 235.1, yürürlüktedir. Karar 24 Eylül 2020, yürürlük 31 Ağustos 2023, son değişiklik 7 Temmuz 2025. Denetim FDPIC’dedir. Kanun gerçek kişilerin verisini korur.

FDPIC’nin internet bildirimi sayfası, sitenin birden fazla dilde sunulması halinde gizlilik bildirimini de bu dillerde ister. Bildirimde sorumlu, amaç, süre, yurt dışı aktarım, üçüncü kişiler ve hakların kullanılacağı adres bulunur. Genel ve kaypak cümleler önerilmez.

Bilgilendirme sayfası, GDPR’den farklı olarak varış ülkesi ve o ülkedeki koruma düzeyi hakkında da bilgi ister. Sınır ötesi sayfa, aktarımı uygun koruması olan ülkeye, uygun güvenceye veya Art. 17 istisnalarına bağlar. Uygun ülke listesi, veri koruma tüzüğünün Ek 1’indedir. Ek bu turda ülke ülke okunmadı. Almanya’nın listede olup olmadığı bu notta hüküm değildir.

Buzzard etkisi: İsviçre müşterisinin verisi yurt dışındaki bir sisteme gidiyorsa, bildirim ve aktarım gerekçesi onaylanmadan mağaza metni yazılmaz. Mevcut katalog çevirileri bu iş için kullanılmadı.

Yazılım işi: boş dil yuvalarına onaylı bildirim metni konması ayrı bir fazdır. Bu faz metin yazmadı.

Uzman onayı: gerekir. Özellikle yabancı işletmenin FADP’de ayrıca bir İsviçre veri temsilcisi atayıp atamayacağı açık sorudur.

## 4. Tüketici ve ürün güvenliği

### Cayma

kmu.admin.ch: İsviçre hukuku, çevrimiçi alışverişten sonra genel bir cayma hakkı tanımaz. Satıcı kendi şartında tanırsa, hakkın varlığı, süresi ve koşulları açık yazılır. AB’deki 14 gün aynı sayfada ayrı bir Avrupa kuralı olarak durur.

konsum.admin.ch, 24 Ocak 2025: genel cayma yoktur. Art. 40a vd. OR kapı önü, işyeri, telefon ve benzeri anlık sözlü iletişim ile belirli gezi satışları içindir. Tutar CHF 100’ü aşmalıdır. Süre 14 gündür. İnternetten veya dükkândan kurulan satış bu madde değildir. Fuar ve pazar tezgâhı da kapı önü değildir.

Buzzard’ın iade motoru `server/lib/returnsRma.js` ülkeye bağlı bir süre tutmaz. AB 14 günü İsviçre çevrimiçi satışı için varsayılan yapılmamalıdır. Satıcının kendi sözü de bu fazda yazılmadı.

Uzman onayı: gerekir. Söz verilip verilmeyeceği ticari ve hukuki karardır.

### Ayıp ve garanti

Aynı tüketici sayfası: ayıp Art. 197 vd. OR. Muhatap satıcıdır, üretici bu sözleşmenin tarafı olarak anılmaz. Alıcı ayıbı mümkün olan en kısa sürede, tercihen yazılı bildirir. Seçenekler dönme, bedel indirimi veya ayıpsız mal ile değiştirmedir. Bu kurallar emredici değildir. Genel şartlar açıkça yalnız onarım hakkı bırakabilir.

Dava süresi Art. 210 OR ile teslimden itibaren iki yıldır. Tüketiciye satılan yeni malda satıcı bu süreyi kısaltamaz. İkinci elde en az bir yıla indirebilir. Garantiyi tümüyle kaldırmak, haksız rekabet kanunu madde 8 riski doğurur.

### Ürün sorumluluğu

PrHG, SR 221.112.944, metin durumu 1 Temmuz 2010. Art. 1: hatalı ürün ölüm, yaralanma veya özel kullanımdaki başka bir mala zarar verirse üretici sorumludur. Ürünün kendisindeki zarar bu maddeye girmez. Art. 2: nihai ürünü, hammaddesi veya parçasını üreten, kendini üretici gibi gösteren ve işi çerçevesinde ürünü dağıtmak için ithal eden kişi üreticidir. Uluslararası sözleşme ayrık hüküm bırakabilir.

Ayıp sözleşmesi ile PrHG aynı kayıt değildir. Buzzard iade kaydı bu ayrımı yapmaz.

### Ürün güvenliği ve kozmetik

SECO, PrSG SR 930.11 için 1 Temmuz 2010 tarihini verir. Kanun, sektör düzeni yoksa uygulanır. AB kurallarına yaklaştırma, AB beyanının İsviçre kararı olduğu anlamına gelmez.

VKos, SR 817.023.31, metin durumu 1 Ocak 2026. Kozmetik için etiket, dosya ve ithalatçı yükümlülüğü vardır. Buzzard’da kozmetik sınıfı yoktur.

Lastik etiketi ve tarım makinesi tip onayı bu turda bir İsviçre maddesine bağlanamadı. Açık sorudur. AB yönetmeliği onların yerine yazılmadı.

Uzman onayı: ürün sınıfı olan her başlık için gerekir.

### Fiyatın gösterilmesi

PBV, SR 942.211, metin durumu 1 Ocak 2025. Art. 3: tüketiciye mal arzında gerçekten ödenecek fiyat İsviçre frangı olarak, ayrıntı fiyat diye bildirilir. Bu fıkranın bugünkü hali 1 Temmuz 2022’den beri yürürlüktedir. Art. 4: yansıtılan kamu alacağı, telif, önceden bertaraf katkısı ve seçilemeyen diğer ekler ayrıntı fiyatın içindedir. Gönderim masrafı ayrıca gösterilebilir. KDV oranı değişince fiyat yazısı üç ay içinde güncellenir. Bu sürede tüketicinin göreceği bir uyarı durur. SECO üst denetimi yürütür.

Tüzük, yabancı bir sitenin İsviçre’ye teslim teklifinin bu maddeye girip girmediğini bu turda ayrıca tanımlamaz. Giriyorsa CHF fiyat ve seçilemeyen eklerin fiyata dahil olması gerekir. Gönderim ayrıca yazılabilir. Uygulama alanı hukukçu sorusudur. Buzzard fiyatı bugün EUR varsayar ve CH için bağlayıcı CHF fiyat yazmaz.

## 5. Yaptırım ve mal kontrolü

EmbG, SR 946.231, 22 Mart 2002, metin durumu 1 Temmuz 2023. SECO sayfası, çerçevenin 1 Ocak 2003’ten beri yaptırımların temeli olduğunu yazar. Tedbirler ayrı kararnamelerdedir. Dizin açıldı, kararnamelerin içeriği indirilmedi. AB listesi İsviçre kararnamesi kabul edilmedi.

GüKG, SR 946.202, çift kullanımlık, özel askeri ve stratejik malları kontrol eder. GKV, SR 946.202.1, eklerdeki malların ihracatı için SECO izni arar. Bazı nükleer kalemlerde izin BFE’dedir. Listedeki bir malın parçası esas unsur ise veya değerin yüzde 25’inden fazlaysa da izin aranır. Ekler 1 Ocak 2027’de değişecek bir metinle anılır. Bugünkü ek Buzzard mallarına uygulanmadı.

`server/lib/compliance/sanctionsAdapter.js` CH’yi yapı olarak tanır ve hiçbir tarafı temize çıkarmaz. Bu davranış, listenin bağlı olduğu anlamına gelmez. Liste bağlanmadan karar `UNKNOWN` kalır.

Uzman onayı: her ürün ailesi ve her hedef ülke için gerekir. Bu not onay yerine geçmez.

## 6. Pil ve elektronik atık

VREG, SR 814.620, yürürlük 31 Aralık 2021, metin durumu 1 Eylül 2023. Amacı elektrikli ve elektronik cihazların geri alınması ve bertarafıdır. Tüketici cihazı geri verir. Üretici kendi markasını, satıcı türünü bulundurduğu cihazı tüketiciden ücretsiz geri alır. Yalnızca mesleki kullanıma tasarlanan cihazda geri alma değil, bertaraf ve veri kayıt hükümleri anılır. Hangi cihazın listede olduğu UVEK belirlemesine bırakılmıştır. Liste bu turda açılmadı.

ChemRRV Ek 2.15 pil tanımları, cıva ve kadmiyum sınırları ile geri alma yükümlülüğü taşır. Ek notu 1 Temmuz 2024 değişikliğini anar. INOBAT, ilk kez İsviçre veya Lihtenştayn piyasasına sürenin, yurt dışından son kullanıcıya çevrimiçi satış dahil, bildirim ve önceden bertaraf ücreti borcu olduğunu yazar. Ücret tutarı bu rapora konmadı.

Buzzard’da pil ve cihaz bayrağı yoktur. Ücret hesaplanmadı.

Uzman onayı: gerekir. Hangi SKU’nun pil, cihaz veya ikisi birden olduğu ürün dosyasından çıkmaz.

## 7. Buzzard’da bu fazın bilerek yapmadığı işler

- `data/standard-vat.json` içine CH eklenmedi.
- Vitrindeki 0,081 tahsilata bağlanmadı.
- Dört dil yuvasına metin konmadı.
- Tedarikçi ve pazar yeri çağrısı başlatılmadı.
- Satış anahtarı açılmadı.
- Tares sorgusu ve yaptırım listesi indirilmedi.
- DDP veya DAP ticari vaadi yazılmadı.

Sonraki faz, bu nottaki açık sorular cevaplanmadan kodla başlamaz.
