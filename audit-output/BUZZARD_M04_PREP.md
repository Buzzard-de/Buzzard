# M04 hazırlık — bilinen ülke kodu

13 Aralık 2026, 21:41 Europe/Berlin. Kod yazılmadı. Denetim ve güvenlik günlüklerine yazılmadı. Satış kilidi `render.yaml` satır 118 ve 233’te `"0"`. Yeni pazar motoru ve yeni sipariş motoru yok. M01, M02, A01–A03, M03 ve M07 duruyor. Commit, push, merge ve deploy yok.

Dal `cursor/internal-software-completion-c293`. HEAD `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194`. PR #529 açık. Taban `cursor/b2b-supplier-discovery-c293`.

## 1. Mevcut durum

Teslimat ülkesi sipariş kolonuna yazılmaz. `commerce_orders` satırında ülke alanı yoktur. `createOrderFromCheckout` ülkeyi metadata’ya da koymaz. Ülke, `validateCheckout` sırasında `commerce_checkouts.shipping_json` içine `address` olarak yazılır. Bu yazım, adres kontrolünden ve tutar hesabından sonra olur.

Sunucu adres kontrolü `commerceValidation.validateAddress` içindedir. `validateCheckout` bunu `requireFields: true` ile çağırır. Zorunlu alanlar `line1`, `city`, `postalCode`, `country`. Ülke boşsa veya kırpılmış hali iki karakterden kısaysa kod `address_field_required` olur. Ülke dolu ve uzunluğu iki değilse kod `address_country_invalid` olur. İki harfli her kod bu kontrolden geçer. Listeye bakılmaz.

Aynı istekte kullanılan nesne `shippingAddress`, yoksa `shipping`, o da yoksa `billing` adresidir. Fatura ülkesi, teslimat adresi ayrı duruyorsa bu fonksiyonda ayrıca kontrol edilmez.

Üç satır boş ülkeyi Almanya yapar. `checkoutService.js` satır 146, 152 ve 166: `shippingAddr.country || "DE"`. Bu satırlar kargo, vergi ve toplam hesabına gider. `requireFields: true` boş ülkeyi onlardan önce 400 ile keser. Bu yüzden bu yolda boş ülke bugün başarılı Almanya siparişi üretmez. Satırlar yine de durur. Onları silmek M09’dur. M04 onları değiştirmez.

Pazar listesi `data/buzzard_europe_countries.json` içindedir. `lib/market/source.ts` bu dosyayı okur. Kayıt 42 koddur. `AR` dil kaydıdır, teslimat ülkesi değildir. `getDeliverableMarketCountry` onu `undefined` döner. Teslim edilebilir kod 41’dir. `DE` buradadır. `AT`, `FR`, `TR`, `GB`, `CH` ve `XK` de buradadır. `EL` bu listede yoktur. Yunanistan kaydı `GR`dir.

`getDeliverableMarketCountry` çağrıları vitrin tarafındadır: `lib/market/context.tsx`, `lib/market/delivery.ts`, `lib/market/tax.ts`. Sunucu `checkoutService.js` bu fonksiyonu çağırmaz. Dosya TypeScript’tir ve `@/` kısayolu kullanır. Çalışan sunucu onu `require` ile yükleyemez.

Vitrin checkout’u `lib/checkout/validation.ts` içinde `getCountry` ile listeye bakar. Bilinmeyen kod `checkout.errorCountry` olur. `emptyAddress` varsayılan ülkesi `DE`dir. Bu, sunucu kontrolünün yerini tutmaz.

Vergi tablosu `data/standard-vat.json` içindedir. 27 AB kodu vardır. Yunanistan orada `EL`dir. `taxProvider.canonicalCountry` boş ülkeyi `DE` yapar ve `GR` kodunu `EL` yapar. Tabloda olmayan açık ülke `tax_rate_unknown` ile kesilir. `calculateTax` argümanı verilmezse ülke `DE`dir.

`shippingProvider.calculateShipping` ülke `DE` değilse fiyata 5 ekler ve teslimata 2 gün ekler. Bu, AB üyeliği değildir. Bilinen `AT` ile listede olmayan iki harf aynı kargo koluna girer. Varsayılan ülke argümanı `DE`dir.

`lib/market/tax.ts` içinde `getMarketTaxRate`, listede olmayan kodda 0,19 döner. `getDeliveryEstimate` listede olmayan kodda `3–8 Werktage` döner. `getMarketShippingRules` listede olmayan kodda `DEFAULT` kuralını kullanır. Bu üçü checkout tutarını hesaplamaz. `validateCheckout` kargoyu `shippingProvider` ile, vergiyi `taxProvider` ile hesaplar.

41 teslimat kodundan vergi tablosunun kabul ettiği küme, `GR` takma adı ile birlikte 27 koddur. Kalan 14 kod listede teslimattır ve vergi tablosunda yoktur: `AL`, `BA`, `RS`, `ME`, `MK`, `XK`, `TR`, `GB`, `CH`, `NO`, `IS`, `LI`, `MD`, `UA`. Bunlar bugün adres kontrolünden geçer, sonra `tax_rate_unknown` alır.

`cartCheckout.vatRate` boş veya bilinmeyen ülkede 19 kullanır. `customerCheckout.normalizeAddressInput` boş ülkeyi `DE` yazar. Bu iki yol `validateCheckout` değildir. M04 onları açmaz.

Sepet oluşturma `createCart` ülke vermezse `DE` yazar. Bu, teslimat adresi kontrolü değildir.

## 2. Kullanılabilecek mevcut fonksiyonlar

- `getDeliverableMarketCountry`: teslimat listesi ve `AR` ayrımı. Kuralın kaynağı budur.
- `getDeliverableMarketCountries`: aynı listenin tamamı.
- `LANGUAGE_ONLY_COUNTRY_CODES`: yalnızca `AR`.
- `validateAddress`: iki karakter ve zorunlu alan. M02 dosyasındadır. Gövdesi durur.
- `validateCheckout`: yeni red, bu fonksiyonun içinde, `validateAddress` başarılı olduktan sonra ve `calculateShipping` çağrısından önce durur.
- Aynı JSON: `data/buzzard_europe_countries.json`. Pazar modülünün okuduğu dosyadır.

Kullanılmaz: `defaultMarketCountryCode`, `detectMarketCountryCode`, `getMarketCountry` (`AR` burada teslimat sayılır), `getMarketTaxRate`, `calculateMarketShipping`, `taxProvider.calculateTax`, `shippingProvider.calculateShipping`. Bunların formülü bu maddede değişmez. Ülke ile pazar kimliği eşitliği yazılmaz. `de-DE` ülke kodu sayılmaz.

## 3. En küçük güvenli değişiklik

Onaydan sonra tek yer `checkoutService.validateCheckout`. `validateAddress` başarılı olduktan sonra, ülke metni doluysa büyük harfe çevrilmiş iki harf `getDeliverableMarketCountry` kuralıyla aranır. Sunucu TypeScript modülünü yükleyemediği için arama, aynı JSON dosyasından ve `AR` hariç yapılır. Yeni pazar modülü açılmaz. Liste kopyalanıp koda gömülmez.

Eşleşme yoksa checkout `BLOCKED` olur ve mevcut zarf döner:

- `error`: `address_invalid`
- `status`: 400
- `details`: `[{ field: "country", code: "address_country_unknown" }]`

Kargo, vergi ve toplam bu kolda çalışmaz. Denetim ve güvenlik günlüğüne satır yazılmaz.

`DEU` bugünkü uzunluk kuralında `address_country_invalid` kalır. Yeni kod, iki harf olup listede olmayan kod içindir. `ZZ` ve `EU` bu koldadır. `EU`, 27 ülkeye açılmaz.

`DE` ve listede olan başka bir kod, örneğin `AT`, bu yeni kolda reddedilmez. `de` büyük harfe çevrilerek `DE` sayılır. Adres gövdesi bu maddede yeniden yazılmaz.

Boş ülke bu maddede yeni bir Almanya varsayılanı almaz. Satır 146, 152 ve 166 aynı kalır. `requireFields` boş ülkeyi bugünkü `address_field_required` ile kesmeye devam eder.

`GR` listede olduğu için kabul edilir. Vergi takma adı onu `EL` yapmaya devam eder. `EL` listede olmadığı için `address_country_unknown` olur. Bu, açık sorudur.

Listede olup vergi tablosunda olmayan 14 kod bu yeni koldan geçer ve bugünkü `tax_rate_unknown` ile kesilir. Vergi formülü değişmez. Onları başarılı yapmak bu madde değildir.

İki bilinen ülkenin farklı olması bugünkü fiyatta kalır. `AT` teslimatı, `DE` olmadığı için bugünkü kargo ekini alır. Eşitlik yasağı M10’dur ve kapalıdır.

`orderService.js` değişmez. Ülke, sipariş satırına yeni kolon olarak eklenmez. `getOrder`, `mapOrder` ve durum geçişi durur.

## 4. Etkilenecek dosyalar

Onaylanırsa:

- `server/lib/commerce/checkoutService.js`: `validateCheckout` içinde, adres kontrolünden sonra tek liste kontrolü.
- Yeni test: `server/__tests__/m04KnownCountry.test.mjs`

Dokunulmaz: `lib/market/countries.ts`, `lib/market/tax.ts`, `lib/market/shipping.ts`, `lib/market/delivery.ts`, `lib/checkout/validation.ts`, `commerceValidation.js`, `orderService.js`, `taxProvider.js`, `shippingProvider.js`, `cartCheckout.js`, `customerCheckout.js`, `coreAudit.js`, `audit.js`, `seoMarketingPlugin.js`, `part8Foundation.test.mjs`, `m01m02Approval.test.mjs`, `a01a02AuditPath.test.mjs`, `m03CustomerProjection.test.mjs`, `m07OrderAuditEvent.test.mjs`, `render.yaml`.

## 5. Test planı

Vitest kalıbı `server/__tests__/**/*.test.mjs`. Test, `audit-log.json` ve `security-log.json` yazımını keser. İki dosyanın SHA-256 değeri koşudan önce ve sonra aynı kalır. Satış kilidi okunur ve `"0"` kalır.

- `DE` adres kontrolünden ve liste kontrolünden geçer. Bu maddede fiyat formülü ayrıca değiştirilmez.
- `AT` liste kontrolünden geçer. Kargo fonksiyonu değişmediği için `DE` dışı ek bugünkü yerinde kalır.
- `DEU` bugünkü `address_country_invalid` ile 400 olur.
- `ZZ` ve `EU` `address_country_unknown` ile 400 olur. Checkout durumu `BLOCKED` olur. Kargo ve vergi bu çağrıda hesaplanmaz.
- `AR` teslimat ülkesi sayılmaz ve `address_country_unknown` olur.
- Boş ülke `address_field_required` kalır. Yeni Almanya yazımı yoktur.
- `de` liste kontrolünde `DE` sayılır.
- Yakalanan yanıtta pazar kimliği ile ülke eşitliği yoktur.
- M03 `getOrder` yanıtında `metadata` yoktur. M07 durum olayı bu dosyada çağrılmaz.

## 6. Güvenlik riskleri

Liste yerine `getMarketCountry` kullanılırsa `AR` teslimat ülkesi olur. Ayrım, `getDeliverableMarketCountry` kuralıdır.

Bilinmeyen kodu AB saymak, `EU` kodunu 27 ülkeye açmak veya vergi tablosundaki her kodu pazar ülkesi yapmak bu maddede yoktur. `EL` pazar listesinde durmaz.

Boş ülkeye yeni `|| "DE"` eklenmez. Mevcut üç satır da silinmez. Sessiz Almanya fiyatı M09 onayı olmadan değişmez.

`getMarketTaxRate` bilinmeyen kodda 0,19 döndürmeye devam eder. Bu, vitrin tahminidir. Checkout tutarı bu fonksiyondan gelmez. M04 onu vergiye bağlarsa Almanya oranı bilinmeyen ülkeye yazılır. Bağlanmaz.

`shippingProvider` içindeki `DE` dışı 5 birim, AB üyeliği değildir. M04 bu formülü değiştirirse bilinen `AT` fiyatı değişir. Formül durur.

Ülke, pazar yerel ayarıyla eşitlenirse `de-DE` ülke sanılır ve `AT` teslimatı kesilir. Bu kontrol yazılmaz.

JSON ikinci bir liste olarak koda gömülürse pazar dosyası değişince checkout eski kalır. Okuma, pazarın kullandığı dosyadan yapılır.

`customerCheckout` ve `cartCheckout` boş ülkede Almanya veya 19 kullanmaya devam eder. Bu madde o yolları kapatmaz. Aktif ticaret checkout’u `validateCheckout` yoludur.

## 7. Geri alma

`validateCheckout` içindeki liste kontrolü silinir. `validateAddress` uzunluk kuralı durur. Üç `|| "DE"` satırı bu maddede değişmediği için ayrıca geri alınmaz. Yeni test silinir. `orderService.js` ve pazar dosyaları bu maddede değişmediği için geri alınacak gövdeleri yoktur.

## 8. Açık sorular

Sunucu `getDeliverableMarketCountry` dosyasını yükleyemez. Öneri, aynı JSON ve aynı `AR` ayrımıdır. Fonksiyonun kendisini sunucuya taşımak bu maddede yapılmaz. Bu okuma şekli onay ister.

`EL` bugün vergi tablosunda geçerlidir ve pazar listesinde yoktur. Öneri onu reddeder. `GR` kabul edilir. `EL` de kabul edilecekse bu, liste kuralının dışındadır ve onayda söylenmelidir.

14 pazar ülkesi vergi tablosunda yoktur. Öneri onları listede kabul eder ve bugünkü vergi reddini bırakır. Onları bu maddede başarılı yapmak fiyatı değiştirir.

Boş ülkenin başarılı Almanya olmaması bugün `requireFields` ile sağlanır. Üç `|| "DE"` satırının silinmesi M09’dur. M04 onları silmez.

Ülke sipariş satırına yazılmaz. Bunu sipariş kolonuna eklemek M04 değildir.

`customerCheckout` ve `cartCheckout` bu maddenin dışındadır.

İnsan onayı bekleniyor.
