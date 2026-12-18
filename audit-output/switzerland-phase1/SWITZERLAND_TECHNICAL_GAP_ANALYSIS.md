# İsviçre teknik boşluk analizi

Denetim tarihi: 18 Aralık 2026, Europe/Berlin. Dal `cursor/approval-gate-tests-c293`, HEAD `bcdeeabaa65f158c14d51bb01479191131082b55`.

Bu analiz uygulama planı değildir. Boşluklar kod değiştirilmeden yazılmıştır.

## İki motor

Buzzard’da ülke için iki ayrı yol vardır.

Vitrin yolu `data/buzzard_europe_countries.json` ve `lib/market/tax.ts` üzerinden tek bir görüntü oranı gösterir. CH için bu oran 0,081’dir. Sunucu yolu `data/standard-vat.json` ve `taxProvider.calculateTax` üzerinden gider. CH bu dosyada yoktur. `checkoutService.validateCheckout` vergi adımında durur.

Görüntü oranı ile tahsilat oranının aynı dosyada olmaması, İsviçre’nin yarım açılmış bir ülke gibi görünmesine yol açar. Seçici CH’yi tanır. Kasa tanımaz. İkisi de hukuk onaylı bir İsviçre motoru değildir.

## AB-27’nin korunacağı yer

`data/standard-vat.json` 27 AB kodunu tutar. İsviçre bu dosyaya eklenirse AB anlık görüntüsü ile İsviçre karışır. Sonraki iş, ayrı bir İsviçre dosyası olmalıdır. Bu faz o dosyayı oluşturmaz, çünkü oranların üretime yazılması yasaktır.

Yunanistan eşlemesi `GR` → `EL` yalnız tahsilat motorundadır. Vitrin `GR` kullanır. Bu mevcut AB ayrıntısıdır. İsviçre işi bu eşlemeyi değiştirmez.

## Vergi boşluğu

ESTV, 1 Ocak 2024’ten beri üç oran yazar: %8,1, %2,6, %3,8. Vitrin yalnız birini, üstelik kaynak alanı olmadan tutar. Tahsilat motoru hiçbirini CH için tutmaz ve para birimini EUR sabitler.

Posta siparişi kuralı ayrı bir durum makinesi ister:

- Küçük gönderi, ithalat vergi tutarı CHF 5’e kadar olan gönderidir.
- Bu gönderilerden yıllık ciro CHF 100.000’e ulaşınca teslim yeri yurt içi sayılır.
- Kayıttan sonraki ay tüm gönderiler yurt içi vergiye girer.
- Yabancı mükellef İsviçre’de mukim temsilci atar.
- Eşik altı gönüllü kayıt ayrı bir beyandır.

Depoda bu durumlar yoktur. Eşik, ciro sayacı ve temsilci kimliği uydurulmadı.

Lihtenştayn, ESTV metninde İsviçre KDV alanındadır. Depodaki LI satırı %19 taşır. Bu, İsviçre oranının LI’ye kopyalanması için yeterli gerekçe değildir. İki satır da hukuk onayına kadar ayrı kalır.

## Gümrük boşluğu

`customsAi.js` TARIC benzeri bir sonek üretir ve görevi boş bırakır. İsviçre tarife kaynağı Tares’tir. BAZG, sanayi fasıllarında gümrük vergisini 1 Ocak 2024’te kaldırmıştır. Bu, şu anlama gelmez:

- Her otomotiv parçası vergisizdir. Tarife satırı ve fasıl istisnaları tek tek bakılır.
- İthalat KDV’si kalkmıştır. Kalkmamıştır.
- Menşe belgesi hiç gerekmez. Mal ülkede kalacaksa ön belge aranmaz. Yeniden ihracat için aranır.
- Taşıyıcı beyan ücreti sıfırdır. BAZG bu ücreti önceden bilinemez diye yazar.

Müşteriye teslimde doğabilecek ek masraf kalemleri, tutar yazılmadan şunlardır: ithalat KDV’si, tarife vergisi varsa o vergi, taşıyıcının gümrükleme ücreti, CHF’ye çevrim, kısıtlı mal için izin veya ret. Tutarlar bu raporda tahmin edilmedi.

## Hukuk boşluğu

AB tüketici direktifi, FADP ve İsviçre OR aynı metin değildir.

- Çevrimiçi satışta genel 14 gün yoktur.
- Kapı önü ve telefon satışında, şartlar varsa, 14 gün vardır. Eşik CHF 100’dür.
- Yeni tüketici malında ayıp süresi iki yıldır ve satıcı bunu kısaltamaz.
- İkinci elde bir yıla kadar kısaltma mümkündür.
- PrHG, ayıp sözleşmesinden ayrıdır. İthalatçı da üretici sayılabilir.
- PrSG, AB teknik kurallarına yaklaşır ve sektör kanunu varsa geri çekilir. Otomatik AB uygunluğu değildir.
- Kozmetik VKos kendi etiket ve dosya yükümlülüğünü taşır.
- Pillerde INOBAT bildirimi, yurt dışından son kullanıcıya satışı da kapsar. Ücret tablosu koda konmadı.
- SECO yaptırım kararnameleri indirilmedi. Mevcut süzgeç temize çıkarmaz.

Lastik etiketi, tarım makinesi tip onayı ve otomotiv parça bazlı ithalat yasağı bu turda ürün satırına bağlanamadı. Bu başlıklar `EKSİK_KAYNAK` olarak kalır. AB yönetmeliği onların yerine yazılmaz.

## Ticaret boşluğu

Tedarikçi motoru kimlik ve deneme akışı tutar, canlı ürün almaz. İsviçre otomotiv, lastik ve tarım distribütörü için doğrulanmış API listesi yoktur. Bu turda site açılan ticari taraflar Swiss Post ve Galaxus ödeme sayfasıdır. Galaxus sayfası satıcı komisyonu vermez. Swiss Post Ocak 2026 listesi, faturalı işletme müşterisinin yurt içi fiyatıdır. AB çıkışlı gönderi fiyatı değildir. Buzzard vitrinindeki CH kademeleri bu listenin rakamları değildir.

Pazar yeri kaydı CH ülkesini reddeder, çünkü hiçbir kanalın ülke listesinde CH yoktur. Bu, kasıtlı bir sandbox sınırıdır.

Ödeme tarafında TWINT ve QR-bill yoktur. Stripe ve PayPal kapalıdır ve EUR varsayar.

## Fiyat ve finans boşluğu

Fiyat motoru maliyeti toplar ve %12 tabanı ile %38 markup önerisini korur. CHF, kur, ithalat KDV’si, gümrükleme ücreti ve İsviçre iade rezervi için hazır girdi seti yoktur. Kur fonksiyonu EUR/CHF için `null` döner. Bu, kurun 1 kabul edildiği anlamına gelmez. Fiyat yazılmaz.

Finans rezervi Almanya dışını tek kovaya koyar. CH için ayrı vergi, kur farkı ve resmi beyan satırı yoktur. Analitik ülke kodu gruplar, para birimi defteri tutmaz.

## Dil boşluğu

Dört resmî dil ürün kapsamındadır. Yazılımda üç dil dosyası, tek ülke yuvası vardır.

| Dil | Arayüz dosyası | Ülke varyantı | Durum |
| --- | --- | --- | --- |
| Almanca | `lib/i18n/locales/de.ts` | `de-CH` yalnız ülke kaydında | İsviçre Almancası onaylı değil |
| Fransızca | `lib/i18n/locales/messages/fr.json` | `fr-CH` yok | Fransa Fransızcası, İsviçre metni değil |
| İtalyanca | `lib/i18n/locales/messages/it.json` | `it-CH` yok | İtalya İtalyancası, İsviçre metni değil |
| Romanşça | yok | `rm` yok | Dosya açılmadı |

Hukuk, kategori, SEO ve müşteri hizmeti metinleri bu dört yuvaya başka dilden taşınmadı. Zorunlu hazırlık listesi Romanşçayı ve İsviçre varyantlarını aramaz.

## Guardian, onay, takvim

Guardian CH için ayrı bir veri koruma veya ihracat kuralı taşımaz. Onay kapısı mevcuttur ve İsviçre oranını kendi başına yazamaz. Ülke tatil modülü yoktur. Analitik CH’yi ancak sipariş ülkesi olarak sayabilir. Canlı sipariş bu turda yoktur, çünkü satış kapalıdır.

## Test boşluğu

Mevcut testler AB anlık görüntüsünü, satış kilidini, onay kapısını ve teslim ülke şeklini yoklar. CH için şunları yoklayan bir test yoktur:

- tahsilat tablosunda CH’nin olmadığını ve kasanın durduğunu
- vitrin 0,081 ile tahsilat motorunun aynı kaynak olmadığını
- %2,6 ve %3,8 ürün sınıflarını
- EUR/CHF kurunun boş kaldığını
- Swiss Post fiyatı ile vitrin kademesinin farklı olduğunu
- Romanşça yuvasının boş olduğunu
- yaptırım kararının temize çıkmadığını

Bu testler bu fazda yazılmadı. Mevcut paket de yeniden koşulmadı. Sonuç, dosya okumasından gelir.

## Satışa etkisi

CH’yi `standard-vat.json` içine bugünkü normal oranla eklemek, hukuku atlar ve AB dosyasını değiştirir. Vitrin oranını tahsilata bağlamak aynı kapıyı açar. İkisi de bu fazın dışındadır. Satış anahtarı 0 kalır.
