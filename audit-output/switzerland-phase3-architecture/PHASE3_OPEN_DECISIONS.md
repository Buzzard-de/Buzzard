# Açık kararlar

Faz 2 son denetimindeki 31 soru burada ayrı izlenir. Kaynak: `audit-output/switzerland-phase2-final-source-audit/SWITZERLAND_PHASE2_FINAL_OPEN_QUESTIONS.md`. Bu plan hiçbirini cevaplamaz. Durum hepsinde `ACIK`. Uzman onayı hepsinde gerekir. Üretime aktarılmaz.

## Faz 2 soruları

1. Açık. Sınır ötesi kolide ithalatı kim yapar? PrHG, VKos, VREG ve ChemRRV ayrı bağlanır. Uzman.
2. Açık. ChemRRV Ek 2.18 yerleşik ithalatçı ile genel ithal eden aynı sıfat mıdır? Uzman.
3. Açık. Hangi SKU hangi katalog kimliğindedir? `cat-41` yoktur. Ürün ve veri sahibi.
4. Açık. Hangi stok taşınır eşya veya elektriktir, hangisi hizmet veya dijital edimdir? Uzman.
5. Açık. Üretici adı yazılıyken ithalatçı belirlenemezse PrHG Art. 2 fıkra 3 Buzzard’ı üretici sayar mı? Uzman.
6. Açık. CHF 900 muafiyetini değiştiren Federal Konsey kararı var mıdır? Uzman. Bu plan kararı aramaz.
7. Açık. Bir andlaşma ticari ithalatçı tanımını değiştirir mi? Uzman.
8. Açık. Yabancı site, İsviçre’deki tüketiciye yönelmiş arz mıdır? SECO genelgesi açılmadı. Uzman.
9. Açık. Hangi SKU ölçülebilir maldır ve PBV Art. 5 fıkra 3 istisnasına girer? Uzman.
10. Açık. Bir indirim ilanı 30 ardışık gün veya hemen önceki fiyat koşulunu tutar mı? Ticari kayıt ve uzman.
11. Açık. Bertaraf katkısı, uygulanma kararı olmadan ayrıntı fiyata yazılır mı? Uzman.
12. Açık. LGV Art. 53 fıkra 1 kozmetik tanımı nedir? Uzman.
13. Açık. `cat-45` içindeki ürün ilaç mıdır, kozmetik midir? Uzman.
14. Açık. Hayvan bakım ürünü VKos’a girer mi? Uzman.
15. Açık. LGV Art. 47 fıkra 2 bent c hangi dili ister? Uzman.
16. Açık. AB tüzüğü 1223/2009 Art. 4 kişisi İsviçre arzında kimdir? Uzman.
17. Açık. Arzdan önce federal kayıt portalı var mıdır? Uzman.
18. Açık. Hangi bileşen CMR veya ek tabloda sınırlıdır? Uzman.
19. Açık. Ek 5 raporu ve Ek 7 normu hangi şemayı ister? Uzman.
20. Açık. UVEK cihaz listesi 18 Aralık 2026’da yürürlükte midir? Uzman.
21. Açık. BAFU uygulama yardımı hangi tekniğin durumunu tarif eder? Uzman.
22. Açık. Satış yeri olmayan yabancı satıcı VREG Art. 6 fıkra 3 geri almasını nasıl yerine getirir? Uzman.
23. Açık. Hangi SKU yalnız meslekî kullanıma tasarlanmıştır? Uzman ve ürün sahibi.
24. Açık. Branş katkısı mı, Art. 9 fıkra 4 kaydı mı? Uzman.
25. Açık. ChemRRV’deki 1998 VREG atfı 2021 VREG’ine nasıl bağlanır? Uzman.
26. Açık. Ek 1.2 ziffer 3 hangi tekstil ve deride aşılmıştır? Uzman.
27. Açık. Ek 2.9’un okunmayan istisnaları bir SKU’yu çıkarır mı? Uzman.
28. Açık. Pil ücretinin kesin UVEK tarifesi nedir? Bant okundu, tarife açılmadı. Uzman.
29. Açık. Ek 2.16 ziffer 4 plastik ambalajı nasıl sınırlar? Uzman.
30. Açık. Direktif 2011/65/EU Ek I ve Ek III–IV hangi cihaz ve istisnayı kapsar? Uzman.
31. Açık. Açılmayan ChemRRV ekleri bir kategoriye yasak taşır mı? Taşıyorsa doğrulanmış sayılmaz. Uzman.

## Teknik kararlar

Kayıt tarihi: 18 Aralık 2026, Europe/Berlin. Kullanıcı T1, T2, T3 ve T5’i teknik karar olarak onayladı. T4 için ön mimari yönü kabul etti. Bu kabuller hukuk sorularını kapatmaz. Kod, tutar, kur ve oran yazılmaz.

T1. Kullanıcı onayı: T1-b. Dört kargo yolunun bugünkü görevi belgelenir. Vitrin `lib/market/shipping.ts`. Kural motoru `server/lib/shippingEngine.js`. Sunucu kasası `server/lib/commerce/shippingProvider.js`. Veri tabanı siparişi `server/lib/dbShipping.js`. Yollar şimdi birleştirilmez. Tek kaynak bağlantısı Adım 7’den önce uygulanmaz. Gerekçe: yollar aynı gönderide aynı tutarı üretmez ve Adım 1 tutar yazmaz. Sınır: hiçbir tutar yasal kargo ücreti değildir. Soru 8 ve 11 açıktır.

T2. Kullanıcı onayı: T2-a. `getExchangeRate` CHF fiyat üretmek için kullanılmaz. Sabit kur oluşturulmaz. Kur sağlayıcısı seçilmez. Gerekçe: fonksiyon farklı para biriminde `null` döner ve adres dolu olsa da kur okumaz. Sınır: CHF etiketi kur değildir. Kurdan fiyat ilanı yoktur. Soru 8, 9, 10 ve 11 açıktır.

T3. Kullanıcı onayı: mimari tercih. İsviçre vergi yapılandırması AB vergi yapılandırmasından ayrı ve bağımsız tutulur. Dosya adı yoktur. Dosya oluşturulmaz. Tax Provider bağlantısı yapılmaz. Oran yazılmaz. `data/standard-vat.json` değişmez ve `CH` içermez. T5-a durur. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. Gerekçe: AB tablosuna `CH` eklemek `tax.ok` dalını açar ve kasa blokesini kaldırır. Sınır: bu onay hukuk oranı değildir. Soru 6 ile eşik ve temsilci soruları açıktır. Tahsil edilebilir oran uzman yazısı ve ayrıca insan onayı ister.

T4. PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING. Kullanıcı, 18 Aralık 2026, Europe/Berlin, şu ön mimari yönü kabul etti: ayrı onay türü mevcut `core_approvals` içinde tasarlanır. Yeni tablo yoktur. Yeni kuyruk yoktur. Mevcut `core_approvals` satırları değişmez. Her onay tek bir ürüne veya belirli bir hukuk konusuna bağlanır. İnsan kimliği zorunludur. Yapay aktör kendini onaylayamaz. Bir ürünün onayı diğer ürünlere kendiliğinden uygulanmaz. Vergi, kargo ve satış sistemleri bu onayı kendiliğinden kullanmaz. Bu kayıt ön yöndür. T4 kesinleşmemiştir. Son teknik doğrulama açıktır ve bu dosya o doğrulamayı cevaplamaz. Adım 4 bu kayıtla açılmaz.

T5. Kullanıcı onayı: T5-a. Vitrindeki 0.081 ile sunucudaki `tax_rate_unknown` sonucu ayrı kalır. Sunucu `BLOCKED` davranışını korur. 0.081 tahsilat oranına dönüştürülmez. Gerekçe: vitrin tahmini `chargeable` taşımaz, tahsilat CH için blokelidir. Sınır: sayıyı sunucu oranına kopyalamak veya kasayı bu sayıyla açmak bu kararın dışındadır. Soru 6 ve eşik ile temsilci soruları açıktır.

## Kapanış kuralı

Hukuk sorusu, uzman yazısı ve kullanıcının o yazıyı kabul etmesi olmadan `KAPALI` olmaz. T1, T2, T3 ve T5 teknik onaydır. T3 yalnız mimari tercihtir. T4 ön mimari yöndür ve kesinleşmemiştir. Bu kayıt 31 soruyu kapatmaz.
