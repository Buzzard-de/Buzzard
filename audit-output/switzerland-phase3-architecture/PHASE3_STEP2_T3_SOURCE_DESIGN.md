# Adım 2. T3 kaynak tasarımı

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu rapor İsviçre vergi yapılandırmasının durabileceği yerleri inceler. Dosya yolu bu turda seçilmez. Dosya oluşturulmaz. Oran yazılmaz. Sonraki kayıt, ayrımı mimari tercih olarak onaylar ve hukuk oranını açık bırakır.

Adım 1 belge olarak tamamlanmıştır. Bu inceleme o adıma dayanır. T1-b, T2-a ve T5-a durur. T5-a değiştirilmez. Soru 1–31 cevaplanmaz.

## Sınırlar

Planın Adım 2 cümlesi ayrı bir dosya yolu önerir, dosyayı oluşturmaz ve içine oran yazmaz. `chargeable` tahsil edilebilir olmaz. `data/standard-vat.json` içine `CH` konmaz. Oranı ancak vergi uzmanından sonraki bir onay yazar.

Bu tur o yolu adlandırmaz. Kullanıcı seçmeden dosya adı yazılmaz. Vitrindeki 0.081 tahsilat oranı değildir. Soru 6 ile Faz 2’deki iki eşik ve temsilci soruları açıktır. Bu sorular dosya yoluyla kapanmaz ve oran tutarını seçtirmez.

`BUZZARD_SALES_ENABLED` `"0"` kalır. Veri tabanı, göç, API ve Faz 2 dosyaları bu turda değişmez.

## Bugünkü okuma

Tahsilat tablosu `data/standard-vat.json` dosyasıdır. İçinde 27 AB kodu vardır. `CH` yoktur. `server/lib/commerce/taxProvider.js` dosyayı `VAT_BY_COUNTRY` içine kopyalar. `GR`, `EL` takma adıdır. Kaynak kimliği `local-standard-vat` olur. `verified` ve `chargeable` ikisi de `false` sabitlenmiştir.

`getTaxRate` ülkede anahtar yoksa `null` döner. `calculateTax` bu durumda `ok: false`, `code: "tax_rate_unknown"`, `blocked: true` döner. Bu dönüşte oran, vergi tutarı, para birimi ve `chargeable` alanı yoktur.

Anahtar varsa fonksiyon `ok: true` döner. Oranı tablodaki sayının yüzde ölçeğinde kullanır. Para birimi `EUR` yazılır. `chargeable: false`, `vatRateVerified: false`, `dryRun: true`, `estimateOnly: true` ve `rateStatus: "UNVERIFIED_SNAPSHOT"` kalır. Bilinen AB ülkesi de tahsil edilebilir değildir.

Bu turda `calculateTax({ country: "CH" })` sonucu okundu: `ok: false`, `code: "tax_rate_unknown"`, `blocked: true`. Anahtar sayısı 27’dir. `CH` yoktur.

## Checkout bağı

`server/lib/commerce/checkoutService.js` adres ülkesini `data/buzzard_europe_countries.json` listesinden geçirir. `CH` bu listede olduğu için adres kontrolü ülkeyi bilinmeyen saymaz. Ardından `taxProvider.calculateTax` çağrılır.

`tax.ok` değilse kasa `CHECKOUT_STATE.BLOCKED` olur ve `tax.code` ile 400 döner. `CH` bugün bu daldadır. `READY` durumuna vergi yüzünden geçmez.

`tax.ok` ise fonksiyon `computeOrderTotals` çağırır. Toplam, `taxChargeable`, `vatRateVerified` ve `rateStatus: "VERIFIED"` birlikte doğru olmadan `chargeable: false` ve `code: "RATE_WAITING"` kalır. Kasa bu toplamın `ok` alanına bakmaz. Vergi `ok` ise, tahsil edilemez olsa da `READY` yazabilir. Kayıtta vergi tutarı yalnız `totals.chargeable` doğruysa saklanır. Yanıttaki `tax.tax` alanı ise sağlayıcının hesapladığı sayıyı taşır.

Bu ayrım T3’ün riskidir. `CH` tahsilat tablosuna bir sayıyla girerse `tax.ok` doğru olur. Kasa, `tax_rate_unknown` dalından çıkar. T5-a’nın koruduğu `BLOCKED` davranış değişir. `chargeable: false` sabiti tek başına o dalı tutmaz.

## İkinci sunucu yolu

`server/lib/commercialIntegrations.js` içindeki `calculateTaxSync`, `taxProvider.calculateTax` sonucunu okur. Sonuç `ok` değilse `tax_rate_unknown`, `legalStatus: "NEEDS_LEGAL_REVIEW"`, `chargeable: false` ve `tax: null` döner. `server/lib/dbOrders.js` bu sonuç `blocked` ise veya vergi tutarı `null` ise 422 döner. Satış kilidi bu kontrolden önce durur.

`TAX_PROVIDER_URL` ve `TAX_PROVIDER_API_KEY` ikisi birden doluysa `calculateTaxSync` tabloya bakmadan bloke döner. Dış servis çağrılmaz. Bu kısa devre yalnız bu fonksiyondadır. `checkoutService` onu kullanmaz. `taxProvider.calculateTax` bu değişkenleri okumaz.

## AB tablosunun başka okuyucusu

`server/lib/compliance/sanctionsAdapter.js` aynı JSON dosyasının anahtarlarını ülke kümesine alır. Kümeye ayrıca `GR`, `GB`, `US`, `CH`, `NO` ve `TR` eklenir. `CH` bu kümede vergi dosyasından gelmez. Vergi dosyasına `CH` koymak bu kümeye yeni ülke eklemez. Bu rapor o dosyayı ve yaptırım kümesini değiştirmez.

## Vitrin

`lib/market/tax.ts` `getMarketTaxRate` ile ülke kaydındaki `taxRate` alanını okur. Dönüş `chargeable` taşımaz. `CH` kaydı `currency: CHF` ve `taxRate: 0.081` tutar. Kayıt yoksa fonksiyon 0.19 döner. `CH` kaydı olduğu için bu varsayılan `CH` için çalışmaz.

Sunucu tablosu yüzde ölçeğindedir. Vitrin ondalık ölçek kullanır. Aynı sayıyı birinden diğerine kopyalamak aynı oranı üretmez. Bu rapor 0.081 sayısını sunucu oranına çevirmez.

## Veri tabanı tablosu

`server/lib/db.js` `tax_rates` tablosunu kurar. Tohum listesinde `CH` satırı yoktur. `server/lib/customerCheckout.js` `getTaxRate` satır yoksa sabit bir varsayılan döner. Bu varsayılan bloke değildir ve İsviçre oranı değildir. `server/lib/pricing/isolatedMarketPrices.js` bu tabloyu ve iki JSON dosyasını okumaz. Oranı çağıran verir.

Bu tabloya yazmak göç veya veri yazımıdır. İkisi de bu adımda yoktur.

## Konumlar

Hiçbiri seçilmedi.

| Konum | Bu turda | Avantaj | Risk |
| --- | --- | --- | --- |
| `data/` altında, `standard-vat.json` olmayan ve henüz adı konmamış ayrı JSON | Oluşturulmaz, okunmaz | AB-27 dosyası durur. `taxProvider` `CH` için `null` döndürmeye devam eder. Kasa `BLOCKED` kalır | Okunmayan dosya canlı oran sanılabilir. İleride `getTaxRate` bu dosyayı sayı diye okursa `tax.ok` doğru olur ve T5-a’daki `BLOCKED` kalkar |
| `data/standard-vat.json` içine `CH` | Yasak | Ayrı yükleyici gerekmez | 27 AB kodunun bulunduğu dosya değişir. `CH` bilinen ülke dalına girer. Kasa `tax_rate_unknown` dalından çıkar. `calculateTaxSync` 422 dalından çıkabilir. Para birimi bugünkü fonksiyonda `EUR` kalır |
| `data/buzzard_europe_countries.json` içindeki `CH.taxRate` | Tahsilat kaynağı değildir | Vitrin tahmini yerinde kalır | 0.081 tahsilat oranı yapılmış olur. T5-a bozulur. Ölçekler farklıdır |
| `tax_rates` tablosu | Yazılmaz | Tablo bugün vardır | `CH` satırı yoktur. Eksik ülkede müşteri kasası varsayılan döner. Satır eklemek oran yazımı ve veri tabanı işidir |
| `TAX_PROVIDER_URL` ve `TAX_PROVIDER_API_KEY` | Seçilmez | Dolu olsalar da kur veya oran üretmez | İkisi birden doluysa `calculateTaxSync` AB ülkelerini de bloke döndürür. Checkout sağlayıcısı bu değişkenleri okumaz |
| `taxProvider.js` içindeki sabit | Yazılmaz | — | Kod değişikliği ve oran yazımıdır. Adım 2’nin dışındadır |

Planın cümlesi birinci satırın biçimine uyar: ayrı dosya, oluşturulmadan ve oransız. Biçim bir dosya adı değildir. Ad kullanıcı onayına kalır.

## Bağımlılık özeti

Market motoru vitrin sayısını üretir. Ticaret kasası `taxProvider.calculateTax` sonucunun `ok` alanına bağlıdır. Veri tabanı siparişi `calculateTaxSync` sonucunun `blocked` alanına bağlıdır. Fiyat motoru, `getExchangeRate` ve dört kargo yolu bu dosyayı okumaz. T1-b ve T2-a bu bağın dışındadır. T4 bu dosyanın yerini seçmez.

`chargeable: false`, bilinen AB ülkesi ile bilinmeyen ülke için aynı anlama gelmez. Bilinmeyen ülkede kasa blokelenir. Bilinen ülkede kasa, tahsil edilemez toplamla `READY` olabilir. İsviçre dosyası, `CH` anahtarını `getTaxRate` içine sayı olarak vermeden T5-a ile birlikte durabilir.

## İleride doğrulanacaklar

Bu tur test çalıştırmaz. Kod değişmedi. Bir sonraki onay dosyayı bağlamadan önce şu kontroller belgede aranır:

- `data/standard-vat.json` 27 koddur ve `CH` içermez.
- `calculateTax({ country: "CH" })` `ok: false` ve `tax_rate_unknown` döner.
- Checkout `CH` için `BLOCKED` dalında kalır.
- `chargeable` `true` olmaz. `vatRateVerified` `true` olmaz.
- Vitrindeki 0.081 sunucu dönüşüne kopyalanmaz.
- AB ülkelerinin mevcut `ok: true`, `chargeable: false` ve `NEEDS_LEGAL_REVIEW` sonucu değişmez.
- `render.yaml` satır 118 ve 233 `"0"` kalır.
- `server/__tests__/internalCompletionLocks.test.mjs`, `server/__tests__/teamLocalIntegration.test.mjs` ve `server/__tests__/phases33to50Local.test.mjs` ancak kod değişirse yeniden koşulur. Bu turda koşulmadı.

## Doğrulama

- Bu tur T3 satırını kapatmadı. Sonraki kullanıcı kaydı satırı mimari tercih yaptı. Hukuk oranı açık kaldı.
- `data/standard-vat.json` 27 koddur. `CH` yoktur.
- `CH` için sağlayıcı `tax_rate_unknown` ve `blocked: true` döner.
- `render.yaml` satır 118 ve 233 `"0"`dır.
- Üretim dosyasına, veri tabanına ve Faz 2 klasörlerine yazılmamıştır.

## Durulan yer

18 Aralık 2026 kaydı: kullanıcı, İsviçre yapılandırmasının AB tablosundan ayrı ve bağımsız durmasını mimari tercih olarak onayladı. Dosya adı seçilmedi. Dosya oluşturulmadı. Tax Provider bağlantısı ve oran yoktur. Hukuk oranı açıktır. Adım 3 açılmadı. Sonraki adım kullanıcı onayına bağlıdır.
