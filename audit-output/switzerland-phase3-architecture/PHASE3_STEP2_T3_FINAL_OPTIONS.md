# Adım 2. T3 son seçenekler

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor T3 için teknik seçenekleri karşılaştırır. Tek öneri sunar. T3 kapanmaz. Dosya adı yazılmaz. Dosya oluşturulmaz. Oran yazılmaz. `data/standard-vat.json` ve T5-a durur.

Kaynaklar: `PHASE3_STEP2_T3_SOURCE_DESIGN.md`, `PHASE3_IMPLEMENTATION_PLAN.md` Adım 2, `PHASE3_OPEN_DECISIONS.md`, `server/lib/commerce/taxProvider.js`, `server/lib/commerce/checkoutService.js`, `server/lib/commercialIntegrations.js`.

## Öneri

Öneri, ayrı bir İsviçre yapılandırmasıdır. Dosya `data/standard-vat.json` değildir. Bu turda oluşturulmaz, adlandırılmaz ve `taxProvider` tarafından okunmaz. İçinde oran yoktur.

Gerekçe: bugünkü `getTaxRate` yalnız AB tablosuna bakar. `CH` anahtarı yokken `calculateTax` `ok: false` ve `tax_rate_unknown` döner. Checkout bu sonuçta `BLOCKED` kalır. Ayrı ve okunmayan dosya bu dalı bozmaz. AB tablosuna `CH` eklemek aynı fonksiyonu `ok: true` dalına sokar. `chargeable: false` o dalı tutmaz. T5-a, sunucunun `BLOCKED` davranışının korunmasını ister.

18 Aralık 2026 kaydı: kullanıcı bu mimari tercihi onayladı. Dosya adı, dosya, Tax Provider bağlantısı ve oran yoktur. T5-a durur. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. Onay hukuk oranını kapatmaz. T3 hukuken açıktır. T4 açıktır.

## İki ana seçenek

### Ayrı CH yapılandırması

Tax Provider. `VAT_BY_COUNTRY` bugün `data/standard-vat.json` kopyasıdır. Ayrı dosya bu kopyaya girmezse `getTaxRate("CH")` `null` kalır. Kaynak kimliği `local-standard-vat` AB tablosuna ait kalır. Sağlayıcıya yeni bir `require` eklenmez.

Checkout. `tax.ok` yanlış kaldığı için `validateCheckout` `CHECKOUT_STATE.BLOCKED` ve 400 döner. `READY` yazılmaz. `computeOrderTotals` bu ülke için çalışmaz.

AB tablosu. 27 kod ve dosya okuyucuları durur. `sanctionsAdapter` kendi `CH` üyesini vergi dosyasından almaz. `getProviderHealth` ülke sayısı 27 kalır.

T5-a. Vitrindeki 0.081 ile sunucudaki `tax_rate_unknown` ayrı kalır. 0.081 bu dosyaya kopyalanmaz. Sunucu blokesi sürer.

Güvenlik ve bakım. Risk, dosyanın varlığının canlı oran sanılmasıdır. Bakım yükü, dosya ile AB tablosunun iki yerde durmasıdır. İleride bağ kurulursa sayı, `getTaxRate` içine yüzde olarak verilmeden ve checkout’un `ok` dalı ayrıca korunmadan yazılır. Bu bağ bu önerinin parçası değildir.

Test. Kod değişmediği için bu turda test koşulmaz. İleride dosya hâlâ okunmuyorsa `calculateTax({ country: "CH" })` `tax_rate_unknown` döner. `standard-vat.json` 27 kod kalır. `internalCompletionLocks`, `teamLocalIntegration` ve `phases33to50Local` ancak bağ veya AB dosyası değişirse yeniden koşulur.

Genişletme. Düz AB haritası ülke başına tek sayı tutar. Para birimi, bloke, eşik ve temsilci sorusu bu haritaya sığmaz. Ayrı dosya, uzman onayından sonra bu alanları AB sözleşmesini değiştirmeden taşıyabilir. Soru 6 ile eşik ve temsilci soruları bu turda cevaplanmaz. Oran yine uzman işidir.

### AB tablosunun genişletilmesi

Tax Provider. `CH` anahtarı `VAT_BY_COUNTRY` içine girer. `getTaxRate("CH")` `null` olmaktan çıkar. `calculateTax` yüzde ölçeğinde hesap yapar, `ok: true` döner ve para birimini `EUR` yazar. `chargeable` ve `vatRateVerified` bugünkü sabitte `false` kalır. `rateStatus` `UNVERIFIED_SNAPSHOT` olur.

Checkout. `tax.ok` doğru olduğu için `BLOCKED` dalı çalışmaz. Toplam `RATE_WAITING` ve `chargeable: false` olsa da kasa bu alanlara bakmaz ve `READY` yazabilir. Yanıt, sağlayıcının hesapladığı `tax.tax` sayısını taşır. Kayıt, tutarı yalnız `totals.chargeable` doğruysa saklar.

AB tablosu. 27 kodluk dosya değişir. Aynı dosyayı `taxProvider` ve `sanctionsAdapter` okur. Yaptırım kümesinde `CH` zaten ayrıca durur. Yeni anahtar o kümeye ikinci bir `CH` eklemez. Sağlık çıktısındaki ülke sayısı 28 olur. `calculateTaxSync`, `ok` sonuçta `blocked: false` döner. `dbOrders` bu durumda 422 vergi dalından çıkar. Satış kilidi bu kontrolden önce durur. Kilit `"0"` iken sipariş satırı yazılmaz. Kilit bu seçenekle açılmaz.

T5-a. `chargeable: false` korunur. `BLOCKED` korunmaz. Vitrin sayısı sunucu oranına kopyalanırsa T5-a ayrıca bozulur. Ölçekler farklıdır: tablo yüzde, vitrin ondalıktır. Bu rapor çevirme yapmaz.

Güvenlik ve bakım. Tek dosya bakımı kolay görünür. Risk, İsviçre’nin AB ülkesiyle aynı `ok: true` sözleşmesine girmesidir. Geri dönüş, anahtarı silip 27 kodu geri koymaktır. Silinen anahtar, kasa blokesini de geri getirir. Bakım sırasında AB oranlarından birine dokunmak İsviçre işiyle aynı diff içine girer.

Test. `internalCompletionLocks` 27 kodu tek tek sayar ve `XX` için `tax_rate_unknown` bekler. `CH` bu listede yoktur. Anahtar eklemek o listenin `XX` beklentisini bozmaz. `CH` için yeni bir beklenti yazılmazsa test, kasanın `BLOCKED` dalından çıktığını göstermez. `teamLocalIntegration` `ZZ` için `tax_rate_unknown` bekler. `phases33to50Local` `DE` için `ok: true` ve `dryRun: true` bekler. AB davranışı aynı kalır. İsviçre davranışı değişir ve mevcut test bunu yakalamaz.

Genişletme. Yeni ülke aynı yüzde ve `EUR` sözleşmesine girer. Eşik, temsilci, CHF ve bloke alanı için tablo şekli ve `calculateTax` birlikte değişir. Bu değişiklik 27 AB okuyucusuna da gider.

## Diğer konumlar

### Vitrin kaydı

`data/buzzard_europe_countries.json` içindeki `CH.taxRate`. Tax Provider bu dosyayı okumaz. Checkout adres ülkesini bu listeden geçirir, vergiyi `taxProvider` ile sorar. AB tablosu değişmez. T5-a ile uyumsuzdur: 0.081 tahsilat kaynağı olur ve ölçekler karışır. Güvenlik riski, vitrin tahmininin ödenecek vergi sanılmasıdır. Test, sunucu dönüşünde bu sayının olmadığını aramalıdır. Genişletme, gösterim kaydını tahsilat sözleşmesine bağlar. Öneri değildir.

### `tax_rates` tablosu

Tax Provider bu tabloyu okumaz. `customerCheckout.getTaxRate` satır yoksa sabit varsayılan döner. Bu varsayılan bloke değildir ve İsviçre oranı değildir. Checkout Service’in `BLOCKED` dalı tabloya bağlı değildir. AB JSON dosyası değişmez. T5-a, tabloya 0.081 yazılırsa bozulur. Satır eklemek oran yazımı ve veri tabanı işidir. Bu turda ikisi de yoktur. Test, tablo sayısının ve AB dosyasının değişmediğini arar. Genişletme göç ister. Öneri değildir.

### Ortam değişkenleri

`TAX_PROVIDER_URL` ve `TAX_PROVIDER_API_KEY` birlikte doluysa `calculateTaxSync` her ülke için bloke döner ve dış servis çağırmaz. `taxProvider.calculateTax` ve Checkout Service bu değişkenleri okumaz. AB kasası aynı kalır. `dbOrders` yolu bütün ülkelerde bloke olur. T5-a’nın `CH` blokesi bu değişkenlerle kurulmuş olmaz. Bakım riski, adresin varlığını oran sanmaktır. Test, değişkenlerin `CH` için sayı üretmediğini ve AB checkout sonucunu değiştirmediğini arar. Genişletme, henüz olmayan bir dış sözleşmeye bağlıdır. Öneri değildir.

### Sağlayıcı içindeki sabit

`taxProvider.js` içine yazılmış sayı, AB tablosundan ayrı durabilir. Yine de `getTaxRate` o sayıyı döndürürse `CH` `ok: true` dalına girer. Checkout `BLOCKED` dalından çıkar. AB dosyası durur. T5-a bozulur. Bu, kod değişikliği ve oran yazımıdır. Test, sabit yokken `tax_rate_unknown` bekler. Genişletme, her ülke için yeni bir kod satırı ister. Öneri değildir.

## Karşılaştırma

| | Ayrı CH dosyası, okunmadan | AB tablosuna `CH` |
| --- | --- | --- |
| Tax Provider | `CH` için `null` kalır | `CH` bilinen ülke olur |
| Checkout | `BLOCKED` ve 400 kalır | `READY` yazılabilir |
| AB-27 | Dosya ve 27 kod durur | Aynı dosya değişir |
| T5-a | `tax_rate_unknown` ve `BLOCKED` durur | `BLOCKED` kalkar |
| Bakım riski | Okunmayan dosya canlı sanılabilir | AB diff’i ile İsviçre dalı karışır |
| Test | Mevcut `CH` blokesi aynı kalır | Mevcut 27’lik test bu çıkışı yakalamaz |
| Genişletme | Eşik ve para birimi ayrı kalabilir | Tek sayı ve `EUR` sözleşmesi zorunlu olur |

## Açık kalanlar

T3 mimari tercih olarak kayıtlıdır ve hukuken açıktır. Dosya adı yoktur. Soru 1–31 açıktır. Soru 6, eşik ve temsilci soruları oran seçtirmez. T4 seçilmez. Adım 3 açılmaz. T1-b, T2-a ve T5-a değiştirilmez.

## Doğrulama

- Bu tur T3’ü hukuk oranı olarak kapatmadı. Sonraki kullanıcı kaydı mimari tercihi `PHASE3_OPEN_DECISIONS.md` içine yazdı. Hukuk oranı açık kaldı.
- `data/standard-vat.json` 27 koddur ve `CH` içermez.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim koduna, veri tabanına ve Faz 2 klasörlerine yazılmamıştır.

## Durulan yer

Öneri, bağlanmamış ayrı İsviçre yapılandırması olarak kullanıcı tarafından mimari tercih diye onaylandı. Dosya adı, dosya ve oran yoktur. Hukuk oranı kesinleşmedi. Adım 3 açılmaz. Sonraki adım kullanıcı kararına bağlıdır.
