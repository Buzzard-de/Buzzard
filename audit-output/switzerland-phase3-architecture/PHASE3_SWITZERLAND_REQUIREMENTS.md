# İsviçre için mimari gereksinimler

Bu liste, kodun taşıması gereken kapılardır. Kapının içine hukuki sonuç yazılmaz. Her kapı, ilgili açık soru kapanmadan ve uzman onayından geçmeden üretim kuralı olmaz. Faz 2 kaynakları `audit-output/switzerland-phase2-final-source-audit/` içindedir ve bu planda değiştirilmez.

## Pazar

Ayrı bir CH pazar yapılandırması gerekir. Kullanıcı, 18 Aralık 2026’da bu ayrımı mimari tercih olarak onayladı. Dosya adı, dosya, Tax Provider bağlantısı ve oran yoktur. Vitrindeki `CH` kaydı tahsilat kaynağı değildir. `data/standard-vat.json` AB-27 olarak kalır. CH anahtarı oraya eklenmez. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. Hukuk oranı açıktır.

## Para

CHF, CH vitrin kaydında vardır. Tahsilat, fiyat ve checkout kargosu EUR üretir. Kullanıcı T2-a ile `getExchangeRate` fonksiyonunu CHF fiyat kaynağı olmaktan çıkardı. Sabit kur ve kur sağlayıcısı yoktur. İleride tek kur yeri ancak yeni bir onayla seçilir.

## Vergi

Sunucu, CH için oran bulamadığında kasayı durdurmalıdır. Bugün durdurur. Vitrindeki 0.081, sunucu oranının yerine geçmez. İsviçre oranları ayrı bir dosyada ve `chargeable: false` ile durmalıdır. Oranı tahsil edilebilir yapmak uzman ve insan onayı ister. İki eşik, iki istisna ve temsilci soruları Faz 2 düzeltme paketinde açıktır. Bu plan onları kapatmaz.

## Fiyat gösterimi

PBV kapısı, tüketiciye yönelmiş bir CH arzı kararı verilirse CHF ayrıntı fiyat, seçilemeyen eklerin içeri alınması ve gönderimin ayrı satırı için alan ister. Karşılaştırma ve indirim, önceki fiyatın süresi tutulmadan açılamaz. Yabancı sitenin bu yönetmeliğe girip girmediği açık soru 8’dir. Karar yokken fiyat motoruna İsviçre kuralı yazılmaz.

## Ürün uygunluğu

Her SKU için katalog kimliği, taşınır eşya veya hizmet ayrımı ve ürün sınıfı alanı gerekir. Sınıf boşsa ürün CH vitrinine uygun diye işaretlenemez. Kimlik eşlemesi açık soru 3’tür. Taşınır ayrımı açık soru 4’tür.

## Sorumluluk ve ithalatçı

Sipariş veya ürün, ithalatı kimin yaptığını boş bırakabilmelidir. Boş değer “Buzzard ithalatçıdır” diye doldurulmaz. PrHG, VKos, VREG ve ChemRRV sıfatları ayrı alan ister. Yerleşik ithalatçı ile genel ithal eden aynı alan değildir. Açık soru 1, 2, 5 ve 7.

## Kozmetik

Kapı, ürün kozmetik diye işaretlenmeden dosya, rapor ve etiket durumu isteyemez. İşaret, LGV tanımı açılmadan konulmaz. Açık soru 12–19. `cat-02`, `cat-44` ve `cat-27` aday listedir, hüküm değildir.

## Elektrikli cihaz ve geri alma

Kapı, cihaz diye işaretlenmeden geri alma ve simge durumu isteyemez. UVEK listesi ve satış yeri sorusu kapanmadan süreç üretime yazılmaz. Açık soru 20–25. Aday kimlikler Faz 2 VREG notundadır.

## Kimyasal madde

Kapı, ek ve madde listesi olmadan yasak uygulamaz. Açılmayan ekler yasak sayılmaz. Açık soru 26, 27, 30 ve 31. Metin eşikleri uzman SKU incelemesine kalır.

## Ambalaj ve pil

Pil kapısı, ürün pil içeriyor diye işaretlenmeden ücret ve geri alma istemez. Ücret bandı okundu. Kesin tarife açık soru 28’dir. Ambalaj metali açık soru 29’dur. Bant, fiyatın içine yazılmaz.

## Gümrük ve lojistik

GTIP tahmini insan incelemesi olmadan siparişe bağlanamaz. `customsAi.js` bunu kendi mesajında söyler. Canlı taşıyıcı ve beyan bu planın dışındadır. Üç kargo hesabından hangisinin CH tutarı olacağı seçilmeden yeni tutar yazılmaz.

## Müşteri verisi

Mevcut dışa aktarma ve insan onaylı silme durur. DSG temsilcisi, dil ve aktarım ayrı karar ister. GDPR hazırlık dosyası bu kararın yerine geçmez.

## İnsan onayı

Şu işler, hukuk veya ürün uzmanı ve adlandırılmış bir insan onaycı olmadan üretime geçmez:

- CH vergi dosyasını tahsil edilebilir yapmak
- CHF fiyatı PBV’ye uygun ilan diye işaretlemek
- İthalatçı sıfatını doldurmak
- Kozmetik, cihaz, pil, ambalaj veya madde kapısını açmak
- Gümrük kodunu kesinleştirmek
- Satış kilidini `"1"` yapmak
- Tedarikçi canlı siparişini açmak

Onay kuyruğu bugün `core_approvals` ve `commerce_go_live` üzerindedir. İsviçre soruları bu kuyruğa bağlanmamıştır. Bağlamak ayrı bir iştir ve bu planda yapılmaz.
