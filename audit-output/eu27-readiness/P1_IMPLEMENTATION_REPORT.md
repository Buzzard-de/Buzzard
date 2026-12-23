# AB-27 P1 uygulama raporu

Tarih: 19 Aralık 2026, 18:36 (Europe/Berlin)  
Dal: `cursor/germany-catalog-cart-c293`  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"` (`render.yaml` satır 117 ve 232)

Bu dosya P1 birinci ve ikinci uygulama turunu kaydeder. İkinci tur yeni denetim veya yeni plan başlatmadı. P0 durumları ve kabul kriterleri değiştirilmedi. P1-02 ve P1-03 birinci tur değişiklikleri korundu. P2 başlatılmadı. İsviçre Phase 1, Phase 2 ve Phase 3 dosyalarına dokunulmadı. Commit, push, merge veya deploy yapılmadı. Tedarikçiye yazılmadı. NAP e-postası gönderilmedi. Satış kilidi değiştirilmedi.

Bir P1 maddesi yalnızca kod yazıldığı için kapatılmadı. CLOSED yalnızca yazılı kabul kriteri test ve kanıtla karşılandığında kullanıldı.

## Satış güvenliği

| Kural | Durum |
| --- | --- |
| `BUZZARD_SALES_ENABLED` | `"0"` |
| Ödeme | Kapalı |
| Gerçek sipariş oluşturma | Kapalı |
| Gerçek müşteri tahsilatı | Kapalı |
| Demo ve test ürünleri | Satışa ve sipariş sepetine kapalı |
| Vergi tahsilatı | Kapalı (`chargeable: false`, `legalApproval: false`) |

AB-27 satışa hazır ülke sayısı: **0/27**.

## İkinci tur sayıları

| Ölçüt | Sayı |
| --- | --- |
| Toplam P1 madde | 10 |
| Tamamlanan yerel yazılım kriterleri | 41 |
| CLOSED P1 | 2 (`P1-02`, `P1-03`) |
| PARTIAL P1 | 3 (`P1-04`, `P1-08`, `P1-10`) |
| BLOCKED P1 | 5 (`P1-01`, `P1-05`, `P1-06`, `P1-07`, `P1-09`) |
| NOT STARTED P1 | 0 |
| Kalan yerel yazılım eksiği | 0 |
| AB-27 satışa hazır ülke | 0/27 |
| Satış kilidi | `"0"` |

Yerel yazılım kriterleri bu turda kod ve testle kapatıldı. Kabul kriteri dış kanıt, insan kaydı veya canlı tahsilat istediği için ilgili P1 CLOSED yapılmadı.

## İkinci turda tamamlanan yerel yazılım kriterleri

Birinci turdaki 24 yerel kriter korundu. İkinci tur bunlara şunları ekledi:

25. 27 ülke tüketici kaydı AB 14 gün / 2 yıl tabanını ülke yapılandırmasına bağlar.
26. Ulusal ek cayma ve garanti alanları her ülkede `UNKNOWN` kalır; hukuki onay olmadan doğrulanmış gösterilmez.
27. Widerruf sayfası ulusal kuralı teyit edilmiş gibi yayımlamaz.
28. 27 ülke kargo şeması tamamdır; eksik fiyat, yöntem ve teslimat `UNKNOWN` kalır.
29. PL şema para birimi `PLN`; diğer ülke para birimleri pazar kaydıyla aynıdır.
30. DEFAULT ülke tarifesi veya teslimat taahhüdü üretmez.
31. Canlı taşıyıcı yokken teslimat hesabı engellenir; tahmini süre `UNKNOWN` kalır.
32. Eski `shippingEngine` ve `dbShipping` eksik ülkede 5.99 / 9.99 uydurmaz.
33. Ürün sayfası sabit 5.99 kargo ücreti göstermez.
34. 27 ülke destek yönlendirmesi dil ve ülkeyi kaydeder; saat, sorumlu, kadro, adres ve SLA `UNKNOWN` kalır.
35. Yardım sayfası 1–2 iş günü SLA uydurmaz.
36. Tahmini maliyet gerçek maliyet sayılmaz; eksik kâr kalemleri ayrı listelenir; maliyet yoksa önerilen fiyat üretilmez.
37. 27 ülke ödeme yapılandırması yöntem ve ücreti `UNKNOWN` tutar; P0-07 bağımlılığı durur; `paid` oluşmaz.
38. Impressum eksik sokak, vergi kimliği ve kayıt numarasını `UNKNOWN` yayımlar; kimlik uydurulmaz.
39. Euro dışı teklif para birimi pazar kaydıyla aynı kalır; tahsilat tamamlandı durumu oluşmaz.
40. Tedarikçi iade koşulu yapılandırılabilir; yazılı onay yokken iade kabulü ve tedarikçi kredisi oluşmaz; müşteri iadesi ile tedarikçi kredisi ayrı izlenir.
41. Vitrin dil katalogları 30 gün iade, site geneli 79 € ücretsiz kargo, 1–3 gün teslimat, hızlı teslimat ve güvenli ödeme vaadi yayımlamaz; eksik değer `UNKNOWN` kalır.

## İkinci tur sınıflandırması

| No | Önceki | Yerel yazılım | Dış / operasyon | İkinci tur kararı |
| --- | --- | --- | --- | --- |
| P1-01 | BLOCKED | Maliyet yoksa hesap yok; tahmini maliyet red; eksik kalem ayrı | Gerçek maliyet belgeleri | BLOCKED |
| P1-02 | CLOSED | Vitrin ve sunucu aynı ücreti üretir | Canlı taşıyıcı P0-08’de ayrı | CLOSED |
| P1-03 | CLOSED | İki katman bilinmeyen ülkede aynı engeli uygular | Tahsilat P0-05’te ayrı | CLOSED |
| P1-04 | PARTIAL | 27 ülke alanı bağlı; ulusal ek `UNKNOWN`; yanlış hukuki gösterim kapalı | 27 ülke resmî ulusal teyit | PARTIAL |
| P1-05 | BLOCKED | Ülke ödeme yapılandırması `UNKNOWN`; mock `paid` yok | Sağlayıcı ülke listesi; P0-07 | BLOCKED |
| P1-06 | BLOCKED | Sokak, vergi kimliği, kayıt no `UNKNOWN`; uydurma yok | İnsan / şirket kaydı | BLOCKED |
| P1-07 | BLOCKED | Teklif para birimi hizalı; tahsilat kapalı | Canlı tahsilat ve kur kaydı | BLOCKED |
| P1-08 | PARTIAL | 27 ülke şeması tamam; 23 ülkede kaynaklı tarife yok; DEFAULT tarife değil | Kaynaklı 23 ülke tarifesi | PARTIAL |
| P1-09 | BLOCKED | Koşul yapılandırılabilir; kabul ve kredi kapalı; ayrı iz | Yazılı tedarikçi teyidi | BLOCKED |
| P1-10 | PARTIAL | 27 ülke yönlendirmesi tamam; saat/kadro/SLA `UNKNOWN` | Ülke hizmet işletim kaydı | PARTIAL |

## P1 kayıtları

### P1-01 Net kâr hesabı

- Önceki durum: BLOCKED
- Açık kabul: Gerçek maliyetle net kâr; €0,50 altı red
- Bu tur: Alış yoksa hesap yapılmaz. Eksik kalemler ayrı listelenir. Tahmini maliyet `cost_unknown` üretir. Önerilen fiyat maliyet tamamlanmadan çıkmaz.
- Kanıt: Gerçek alış, kargo, komisyon, vergi ve iade belgesi yok
- Dış işlem: P0-03, P0-05, P0-07, P0-08, P0-09
- Yeni durum: BLOCKED

### P1-02 Vitrin ve sunucu kargo kuralı uyumu

- Önceki durum: CLOSED
- Açık kabul: Vitrin ve sunucu aynı ülkeye aynı ücreti üretir
- Bu tur: Birinci tur eşitliği korundu. DE, FR, NL, PL aynı ağırlık ve ara toplamda aynı ücreti üretir.
- Kanıt: `eu27P1LocalSoftware.test.mjs`
- Yeni durum: CLOSED

### P1-03 Vitrin vergi fallback

- Önceki durum: CLOSED
- Açık kabul: Vitrin bilinmeyen ülkede %19 uydurmaz; iki katman aynı engeli uygular
- Bu tur: Birinci tur fail-closed vergi kapısı korundu.
- Yeni durum: CLOSED

### P1-04 Ulusal tüketici hukuku teyidi

- Önceki durum: PARTIAL
- Açık kabul: 27 ülke dosyasında ulusal ek kural A veya UNKNOWN olmaktan çıkar
- Bu tur: AB tabanı 27 ülke kaydına bağlandı. Ulusal ek alanlar `UNKNOWN`. Widerruf sayfası ulusal kuralı doğrulanmış göstermez. Yeni araştırma turu açılmadı.
- Kanıt: ülke kaydı ve vitrin metni; resmî ulusal teyit yok
- Yeni durum: PARTIAL

### P1-05 Ülke ödeme yöntemi matrisi

- Önceki durum: BLOCKED
- Açık kabul: 27 ülke için yöntem ve para birimi yazılı
- Bu tur: 27 ülke ödeme yapılandırması tamam. Yöntem ve ücret `UNKNOWN`. P0-07 duruyor. Mock ödeme `paid` üretmez.
- Dış işlem: P0-07 sağlayıcı belgesi
- Yeni durum: BLOCKED

### P1-06 Impressum ve satıcı kimliği

- Önceki durum: BLOCKED
- Açık kabul: Yayımlanan satıcı kimliği eksiksiz
- Bu tur: Sokak, vergi kimliği ve kayıt numarası boşsa `UNKNOWN`. Impressum eksikliği yayımlar. Kimlik uydurulmadı.
- Dış işlem: İnsan / şirket kaydı
- Yeni durum: BLOCKED

### P1-07 Euro dışı tahsilat ve vergi para birimi

- Önceki durum: BLOCKED
- Açık kabul: Altı ülkede tahsilat para birimi pazar kaydıyla aynı
- Bu tur: PL, CZ, HU, RO, DK, SE teklif para birimi pazar kaydıyla aynı. `UNKNOWN` para biriminde ödeme `failed`. Tahsilat kapalı.
- Dış işlem: P0-07, canlı tahsilat kanıtı
- Yeni durum: BLOCKED

### P1-08 23 ülke kargo tablosu

- Önceki durum: PARTIAL
- Açık kabul: 23 ülkede DEFAULT yerine kaynaklı tablo; para birimi yazılı
- Bu tur: 27 ülke şeması yazılımda tamamlandı. Tarife uydurulmadı. 23 ülkede kaynaklı tablo yok. Fiyat, yöntem ve teslimat `UNKNOWN`. DEFAULT tarife sayılmaz. Canlı taşıyıcı yokken teslimat hesabı kapalı.
- Dış işlem: P0-08 kaynaklı tarife
- Yeni durum: PARTIAL

### P1-09 Tedarikçi garanti ve iade çelişkisi

- Önceki durum: BLOCKED
- Açık kabul: Tüketici yükümlülüğü ile tedarikçi koşulu yazılı olarak bağlanır
- Bu tur: Tedarikçi koşulu yapılandırılabilir. Yazılı onay yoksa değer `UNKNOWN` kalır. İade kabulü ve tedarikçi kredisi oluşmaz. Müşteri iadesi ile tedarikçi kredisi ayrı izlenir.
- Dış işlem: P0-01, P0-04, tedarikçi yazısı
- Yeni durum: BLOCKED

### P1-10 Ülke müşteri hizmeti işletimi

- Önceki durum: PARTIAL
- Açık kabul: Satış açılacak ülkede hizmet kaydı var
- Bu tur: 27 ülke dil ve ülke yönlendirmesi saat, sorumlu, kadro, adres ve SLA alanlarıyla tamamlandı. Değerler `UNKNOWN`. Sahte personel yok. İnsan onayı otomatik yanıttan ayrı. Destek kapalıysa `503`.
- Dış işlem: P0-14 işletim kaydı
- Yeni durum: PARTIAL

## Kalan yerel yazılım işleri

P1 kabulünü kapatacak yerel yazılım kapıları bu turda yazıldı. Kalan iş dış kanıt veya insan kaydıdır.

Açık tutulan yerel sınırlar:

- Eksik kategori çevirisi kaynak ada düşer; dil durumu `UNKNOWN` kaydı vardır. P2 locale işi başlatılmadı.
- Ürün çevirisi yoksa vitrin SKU gösterir; çeviri uydurulmaz.
- 23 ülke kargo tarifesi yazılmadı.

## Dış bağımlılıklar

- Gerçek maliyet belgeleri (P1-01)
- 27 ülke ulusal tüketici teyidi (P1-04)
- Ödeme sağlayıcısı ülke yöntem listesi (P1-05, P0-07)
- Satıcı sokak, vergi kimliği ve kayıt numarası (P1-06)
- Euro dışı canlı tahsilat ve kur kaydı (P1-07)
- 23 ülke kaynaklı kargo tarifesi (P1-08, P0-08)
- Tedarikçi iade ve garanti yazısı (P1-09)
- Ülke hizmet saat, dil ve sorumlu kaydı (P1-10, P0-14)

Bu turda tedarikçi iletişimi, B2B başvurusu, gerçek sipariş, ödeme veya taşıyıcı sözleşmesi, OSS kaydı ve ücretli API açılmadı.

## P0 ve P1 genel durumu

P0 durumları değişmedi:

| No | Durum |
| --- | --- |
| P0-01 … P0-10, P0-15 | BLOCKED |
| P0-11, P0-12, P0-14 | PARTIAL |
| P0-13 | CLOSED |

P0 CLOSED sayısı: 1.  
P1 CLOSED sayısı: 2.  
AB-27 satışa hazır ülke: **0/27**.  
Satış kilidi: `"0"`.

## Test sonuçları

| Komut | Sonuç |
| --- | --- |
| `npx vitest run server/__tests__/eu27P1LocalSoftware.test.mjs` | 22 test geçti |
| AB-27 ülke / ilgili entegrasyon | `m04CountryValidation`, `m09CountryCodeStatus`, `m10CountryEquality`, `internalCompletionLocks`, `teamLocalIntegration`, P0 dosyaları, `phases33to50Local`: 8 dosya, 72 test geçti |
| `npm run test:unit` | 78 dosya, 724 test geçti, 0 başarısız |
| `node --test` Part 24, 27–35 | 221 test geçti, 0 başarısız |
| `npm run typecheck` | Geçti |
| `npm run security:check` | Çıkış 0. Önceden var olan npm audit uyarıları duruyor. |

`eu27P1LocalSoftware.test.mjs` 12 testten 22 teste çıktı. Test silinmedi. Başarısız sonuç gizlenmedi. `phases33to50Local.test.mjs` eksik maliyetle fiyat önerisi beklediği için yeni fail-closed kurala göre güncellendi; tam maliyetle öneri hâlâ yazılmaz.

Tarayıcı: çalışma kopyası `http://127.0.0.1:3210` üzerinde Impressum, Widerruf, Versand, Hilfe, ana sayfa ve checkout masaüstü / mobil açıldı. Impressum sokak, vergi kimliği ve kayıt numarası uydurmaz. Widerruf AB 14 gün / 2 yıl tabanını yazar; ulusal kural `UNKNOWN` kalır. Versand teslimat süresi `UNKNOWN`. Hilfe SLA `UNKNOWN`. Ana sayfa katalog modundadır; 30 gün iade veya 79 € kargo vaadi yoktur. Checkout satış kapalıyken ürün talebi gösterir; ödeme yoktur.

## İkinci tur dosyaları

- `server/lib/commerce/eu27P1LocalGates.js`
- `server/lib/commerce/eu27CountryShippingSchema.js`
- `server/lib/commerce/countryShippingQuote.js`
- `server/lib/commerce/pricingIntegration.js`
- `server/lib/commerce/supplierReturnTerms.js`
- `server/lib/pricing.js`
- `server/lib/shippingEngine.js`
- `server/lib/dbShipping.js`
- `server/lib/dbOrders.js`
- `server/lib/db.js`
- `server/lib/returnsRma.js`
- `server/lib/customerSupport.js`
- `server/lib/aiChatService.js`
- `server/plugins/ordersPlugin.js`
- `lib/market/shipping.ts`
- `lib/market/shippingSchema.ts`
- `lib/market/consumerLaw.ts`
- `lib/market/delivery.ts`
- `lib/market/index.ts`
- `lib/checkout/shipping.ts`
- `lib/checkout/types.ts`
- `lib/payments/providers.ts`
- `lib/payments/countryConfig.ts`
- `lib/payments/index.ts`
- `lib/site/company.ts`
- `lib/products/format.ts`
- `data/buzzard_europe_countries.json`
- `app/impressum/page.tsx`
- `app/widerruf/page.tsx`
- `app/versand/page.tsx`
- `components/CheckoutForm.tsx`
- `components/ProductDetailView.tsx`
- `components/help/HelpPage.tsx`
- `components/FeaturedBanner.tsx`
- `lib/categories.ts`
- `lib/i18n/locales/de.ts`
- `lib/i18n/locales/en.ts`
- `lib/i18n/locales/tr.ts`
- `lib/i18n/locales/ar.ts`
- `lib/i18n/locales/messages/*.json`
- `server/__tests__/eu27P1LocalSoftware.test.mjs`
- `server/__tests__/phases33to50Local.test.mjs`

Birinci tur dosyaları ve P1-02 / P1-03 davranışı korundu.

## Sonraki somut işlem

P1-01 için gerçek maliyet belgesi gerekir. P1-05 ve P1-07 P0-07 olmadan kapanmaz. P1-08 kaynaklı tarife ister. P1-06 insan satıcı kaydı ister. P1-04 ve P1-09 resmî / yazılı teyit ister. P1-10 işletim kaydı ister. Satış kilidi `"0"` kalır.

Bu tur burada durur. P2 başlatılmadı.
