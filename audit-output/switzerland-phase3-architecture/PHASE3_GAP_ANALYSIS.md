# Boşluk analizi

Her boşluk, kodda bulunan ile Faz 2’nin açık bıraktığı iş arasındadır. Boşluk bir hukuki hüküm değildir.

## Pazar ve para

CH vitrin kaydı vardır. Tahsilat tablosunda CH yoktur. Vergi sonucu EUR yazar. Fiyat motorunun varsayılanı EUR’dur. CHF, fiyat güvenliğinde izinli bir koddur, kuru yoktur. Üç kargo hesabı aynı CH gönderisi için aynı tutarı ve aynı para birimini üretmez. Checkout, vitrin kargo dosyasını kullanmaz.

## Vergi

Vitrin 0.081 gösterir. Sunucu CH için oran bulamaz ve kasayı durdurur. Bilinen AB ülkesinde de vergi `chargeable: false` kalır. İki oran yolu, tek İsviçre kararına bağlanmamıştır. `data/standard-vat.json` AB-27 dosyasıdır. CH’yi bu dosyaya eklemek, önceki Faz 1 notunun da ayırdığı karıştırmadır. Ayrı dosya henüz yoktur ve bu planda oluşturulmaz.

## Fiyat gösterimi

PBV’nin CHF ayrıntı fiyatı, seçilemeyen eklerin içeri alınması, gönderimin ayrı yazılması, temel fiyat ve 1 Ocak 2025 karşılaştırma koşulları için bir fiyat geçmişi deposu yoktur. `server/lib/pricing.js` önceki fiyatı saklamaz. İndirim ilanı bu yüzden 30 gün koşuluna bağlanamaz.

## Ürün uygunluğu

`productValidation.js` kimlik ve içerik kalitesini ölçer. Ürün sınıfı, ithalatçı, kozmetik dosyası, elektrikli cihaz, pil, madde ve ambalaj için alan yoktur. Katalog kimliği ile SKU eşlemesi de bu doğrulamada zorunlu değildir. `cat-41` eksiktir. Hangi SKU’nun hangi kimlikte olduğu açık soru 3’tür.

## Sorumluluk ve ithalatçı

PrHG rolü için bir kayıt alanı yoktur. Sipariş, koliyi kimin ithal ettiğini yazmaz. ChemRRV Ek 2.18’in yerleşik ithalatçısı ile genel ithal eden tanımı kodda ayrı durmaz. Açık soru 1, 2 ve 5 bu boşluğu kapatır.

## Kozmetik, cihaz, kimyasal, pil, ambalaj

Bu beş başlık için sunucuda bir kapı dosyası bulunmadı. `customsAi.js` kozmetik veya cihaz ayırmaz. Pil ücreti, geri alma yeri ve branş katkısı stok veya lojistik modülünde yoktur. Depo varsayılanı `DE`’dir.

## Gümrük ve lojistik

Biçim doğrulaması ve demo tahmin vardır. Tahmin `review_required: true` taşır ve yasal kesinlik cümlesi yazar. Canlı beyan, taşıyıcı çağrısı ve gümrük oranı yoktur. Checkout kargosu kuru bir EUR ekidir. Vitrindeki CH kademeleri ödeme tutarına girmez.

## Veri koruma

Dışa aktarma ve silme isteği vardır. Silme otomatik değildir. DSG temsilcisi, dil ve yurt dışı aktarım bu akışa bağlı değildir. Modülün kendi adı GDPR hazırlığıdır. İsviçre rejimi ayrıca karar ister.

## Onay ve kayıt

İnsan onayı yapay görev ve canlıya geçiş içindir. Hukuk sorusu, ürün sınıfı veya fiyat ilanı için ayrı kuyruk yoktur. Denetim kaydı genel işlem tutar. İsviçre uyum olayı için zorunlu alan listesi yoktur.

## Satış

Kilit kapalıdır ve çok koşulludur. İsviçre kararı bu koşulların arasında durmaz. Kilit açılsa bile CH vergisi bugünkü sağlayıcıda bloke kalır. Bu, satışın açılacağı anlamına gelmez.

## Yapılmamış iş

Ayrı CH vergi dosyası yazılmamıştır. Kullanıcı, dosyanın AB tablosundan ayrı durmasını mimari tercih olarak onayladı. Dosya adı ve oran yoktur. CHF kur kaynağı, fiyat geçmişi, ürün uygunluk alanları, ithalatçı kaydı, geri alma süreci, madde listesi ve hukuk onay kuyruğu yazılmamıştır. Bu belgeler onları oluşturmaz.
