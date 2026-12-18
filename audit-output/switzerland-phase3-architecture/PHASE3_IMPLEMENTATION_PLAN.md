# Kontrollü uygulama planı

Bu sıra işe başlamaz. Her adım ayrı kullanıcı onayı ister. Onay, bir adımı kod yazmaya çevirmeden önce o adımın açık soruları kapanmış olmalıdır. Kapanmayan soru varsa adım belge olarak kalır.

Satış anahtarı bütün sırada `"0"` kalır. `data/standard-vat.json` değişmez. Faz 1 ve Faz 2 klasörleri değişmez. Veri tabanı göçü, canlı tedarikçi, canlı taşıyıcı ve dağıtım bu sırada yoktur.

## Adım 1. Kaynak seçimi

Üç kargo hesabından hangisinin vitrin, hangisinin kasa olduğunu yaz. Vergi için vitrin kaydı ile `taxProvider` ayrımını koru. Kur kaynağını seç veya CHF fiyatın kurdan türetilemeyeceğini yaz. Bu adım dosya seçer, tutar yazmaz.

Bağımlılık: yok.

Kullanıcı kaydı, 18 Aralık 2026: T1-b ve T2-a onaylandı. Dört yolun görevi belgelenir. Birleştirme ve Adım 7 bağlantısı yapılmaz. `getExchangeRate` CHF fiyat üretmez. Sabit kur ve kur sağlayıcısı yoktur. T5-a ayrıca onaylandı: 0.081 ile `tax_rate_unknown` ayrı kalır, sunucu `BLOCKED` kalır. Kod ve tutar yazılmaz. Adım 2 ve Adım 3 bu kayıtla açılmaz.

## Adım 2. CH vergi dosyasının yeri

Ayrı bir dosya yolu öner. Dosyayı oluşturma. İçine oran yazma. `chargeable` alanının yanlış kalacağını ve `standard-vat.json` dosyasına CH konmayacağını sabitle. Oranları ancak vergi uzmanı kapattıktan sonraki bir onay yazar.

Bağımlılık: Adım 1. Hukuk: Faz 2’deki iki eşik ve temsilci soruları. Bu plandaki soru 6, oran tutarını değiştirmez. Oran yine de uzman işidir.

Kullanıcı kaydı, 18 Aralık 2026: mimari tercih onaylandı. İsviçre yapılandırması AB tablosundan ayrı ve bağımsız durur. Dosya adı, dosya, Tax Provider bağlantısı ve oran yoktur. `standard-vat.json` değişmez. T5-a durur. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. Bu kayıt hukuk onayının yerine geçmez. Adım 3 bu kayıtla açılmaz.

## Adım 3. Onay kaydı

İsviçre kararları için mevcut `core_approvals` ve `commerce_go_live` kayıtlarının yetip yetmeyeceğini insan seçer. Yeni tablo bu adımda açılmaz. Seçim, yapay aktörün onaylayamayacağı kuralı korur.

Bağımlılık: Adım 1.

## Adım 4. Ürün alanları

SKU, katalog kimliği, taşınır veya hizmet, ürün sınıfı ve ithalatçı sıfatı için alan listesini yaz. Alanları şemaya ekleme. Sınıf boş kalır. Liste, soru 3 ve 4 cevaplanmadan doldurulmaz.

Bağımlılık: Adım 3. Hukuk: soru 1–5 ve 7.

## Adım 5. Fiyat geçmişi

Karşılaştırma fiyatı için saklanacak alanların listesini yaz. Geçmişi toplamaya başlama. Soru 8 cevaplanmadan CH ilanı bu geçmişe bağlanmaz. Soru 9, 10 ve 11 kapanmadan temel fiyat, indirim ve bertaraf katkısı hesaplanmaz.

Bağımlılık: Adım 1 ve 4.

## Adım 6. Kapı taslakları

Kozmetik, cihaz, madde, pil ve ambalaj için ayrı kapı adları ve “bilinmiyor” sonucu yaz. Kapı, bilinmiyor sonucunu uygunluk diye geçirmez. Madde listesi, UVEK listesi, tarife ve ambalaj bendi kopyalanmaz. Soru 12–31 bu adımın girişidir.

Bağımlılık: Adım 4. Her kapı kendi soru grubu kapanmadan kod olmaz.

## Adım 7. Gümrük ve kargo

`customsAi.js` tahmininin siparişe yazılmayacağını sabitle. İnsan incelemesi durur. Checkout kargosu ile vitrin kargosu, Adım 1’deki seçimden sonra tek yazılır. Canlı taşıyıcı çağrısı yok.

Bağımlılık: Adım 1 ve 3. Hukuk: gümrük kodu zaten insan incelemesi ister.

## Adım 8. Veri koruma

Mevcut dışa aktarma ve silme isteği durur. DSG temsilcisi ve dil için karar kaydı aç. Karar yokken gizlilik metni veya temsilci alanı üretilmez.

Bağımlılık: Adım 3.

## Adım 9. Satış kilidinin yerinde durması

Her adım sonunda `render.yaml` satır 118 ve 233, `salesMode.js` ve `standard-vat.json` kontrol edilir. CH anahtarı ve `"1"` değeri bu sıranın başarı ölçüsü değildir. Başarı, kapıların kapalı ve soruların izli kalmasıdır.

## Sıranın dışı

Kod değişikliği, göç, işçi, canlı API, dağıtım, birleştirme ve Faz 2 dosyalarına yazmak bu sırada yoktur. Sıra, kullanıcı bir adımı ayrıca onaylamadan ilerlemez.
