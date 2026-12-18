# Faz 2 — hukuk onay listesi

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu liste onay değildir. Her satır bir uzman cevaplayana kadar açıktır. Yazılım bu cevapları üretime yazmaz. Satış kilidi 0 kalır.

## Kayıtlar

| Konu | Bugünkü durum | Onaylayacak kişi | Yazılıma etkisi |
| --- | --- | --- | --- |
| İsviçre KDV sicili | Eşik ve yerleşim bu turda ölçülmedi | Mali müşavir | Sicil yokken `chargeable` true olmaz |
| Posta siparişi eşiği CHF 100.000 | Sayaç yok | Mali müşavir | Küçük gönderi tanımı ESTV metnine bağlanır |
| Gönüllü `Unterstellungserklärung Ausland` | İzin yok | Mali müşavir | İzin belgesi olmadan ithalatçı kimliği değişmez |
| Vergi temsilcisi, Art. 67 MWSTG | Atama yok | Mali müşavir ve temsilci adayı | Form MWST-0620 imzalanmadan kayıt tamamlanmış sayılmaz |
| Şirketin İsviçre’de yerleşimi | Bu depodan tespit edilmedi | Hukukçu | Yerleşim varsa temsilci cümlesi değişir |

## Vergi ve gümrük

| Konu | Bugünkü durum | Onaylayacak kişi | Yazılıma etkisi |
| --- | --- | --- | --- |
| Normal, indirimli ve konaklama oranları | ESTV sayfasında durur. Tahsilat tablosunda CH yoktur | Mali müşavir | Ayrı dosya. AB-27 dosyasına yazılmaz |
| Ürünün hangi orana girdiği | Sınıf yok | Mali müşavir | Sınıfsız ürüne %2,6 yazılmaz |
| İthalat KDV’si ve CHF 5 | BAZG sayfasında durur. Kodda yok | Gümrük müşaviri | Yolcu CHF 150 ile karışmaz |
| Tares başlığı | Sorgulanmadı | Gümrük müşaviri | `customsAi.js` tahmini başlık sayılmaz |
| Sanayi vergisi kaldırma | 1 Ocak 2024, fasıl düzeyinde | Gümrük müşaviri | Ürün vergisi sıfır yazılmaz |
| Menşe ispatı | İki resmî cümle yan yana duruyor | Gümrük müşaviri | Tercih ile ülkede kalan sanayi malı ayrılır |
| Taşıma emrini kim verdiği | Incoterm belirleyici değil | Gümrük müşaviri ve hukukçu | DDP kutusu ithalatçı üretmez |
| Kur | BAZG satış kuru anılır. Tablo açılmadı | Mali müşavir | `null` kur 1 yapılmaz |
| Taşıyıcı gümrükleme ücreti | BAZG tutar koymaz | Taşıyıcı sözleşmesi ve hukukçu | Ücret uydurulmaz |

## Hukuki temsil

| Konu | Bugünkü durum | Onaylayacak kişi |
| --- | --- | --- |
| KDV temsilcisi | Yukarıda. Veri koruma temsilcisi ile aynı kişi olmak zorunda değildir | Mali müşavir |
| FADP kapsamında İsviçre’de bir veri temsilcisi gerekip gerekmediği | Madde bu turda bulunmadı | Veri koruma hukukçusu |
| Tüketici şartnamesinin hangi hukuka tabi olacağı | Karar yok | Sözleşme hukukçusu |
| Yaptırım ve çift kullanım izni | Liste ve ek uygulanmadı | İhracat kontrolü danışmanı |

## Ürün güvenliği ve kategori izni

| Kategori | Resmî dayanak bu turda | Onay |
| --- | --- | --- |
| Genel ürün | PrSG, SECO sayfası | Ürün güvenliği danışmanı. AB beyanı yetmez |
| Kozmetik | VKos, 1 Ocak 2026 metni | Sınıf ve etiket onayı |
| Pil | ChemRRV Ek 2.15 ve INOBAT | Bildirim ve ücret, tutar yazılmadan |
| Elektrikli cihaz | VREG. UVEK listesi açılmadı | Geri alma yükümlülüğü onayı |
| Otomotiv parça, lastik, tarım makinesi | İsviçre ürün maddesi bağlanamadı | Açık soru kapanmadan sınıf açılmaz |
| Çift kullanım ve yaptırım | GüKG, GKV, EmbG | Ek ve kararname uygulanmadan ihraç kararı yok |

## Tüketiciye gösterilecek bilgiler

Aşağıdakiler, ilgili tüzük Buzzard’ın teklifine uygulanıyorsa gösterilir. Uygulama alanı ayrıca onaylanır.

| Bilgi | Dayanak | Durum |
| --- | --- | --- |
| Gerçekten ödenecek fiyat, CHF | PBV Art. 3, 1 Temmuz 2022’den beri | Yabancı siteye uygulanıp uygulanmadığı açık |
| Seçilemeyen kamu alacağı ve önceden bertaraf katkısı fiyatın içinde | PBV Art. 4 | Tutar onaylanmadan yazılmaz |
| Gönderim masrafı ayrıca | PBV Art. 4, ayrıca gösterilebilir | Swiss Post listesi ile vitrin kademesi aynı değil |
| Gizlilik bildirimi, sitenin dillerinde | FDPIC internet bildirimi sayfası | Dört dil yuvası boş. Metin yazılmadı |
| Yurt dışı aktarım ve varış ülkesi | FDPIC, Art. 19 fıkra 4 | Ülke listesi okunmadı |
| Satıcının kendi cayma sözü, varsa süre ve şart | kmu.admin.ch | Söz verilmedi |
| Ayıp ve iki yıllık süre | konsum.admin.ch, Art. 210 OR | Metin onaylanmadı |
| Kim teslimde gümrük ve ithalat vergisini üstlenir | BAZG 52.25 | DDP vaadi onaylanmadı |

## İade, garanti ve teslimat

| Konu | Onaylanmadan yazılmayacak cümle |
| --- | --- |
| Çevrimiçi cayma | “14 gün genel haktır” cümlesi yazılmaz |
| Kapı önü | İnternet siparişi Art. 40a sayılmaz |
| Yeni mal | İki yılın kısaltıldığı şart onaylanmaz |
| İkinci el | Bir yıldan kısa süre onaylanmaz |
| Teslim süresi | Vitrindeki “3–6 Werktage” taşıyıcı sözleşmesi değildir |
| Ücretsiz gönderim eşiği 129 | Kaynaksız vitrin rakamıdır |
| İade rezervi | Cayma sözü onayından sonra fiyat önerisine girer. Para hareketi başlatmaz |

## Bu listenin kapanması

Bir satır ancak yazılı uzman notuyla kapanır. Notun tarihi, sorusu ve sonucu saklanır. Kod, nottan önce oran, çeviri veya satış durumu değiştirmez.
