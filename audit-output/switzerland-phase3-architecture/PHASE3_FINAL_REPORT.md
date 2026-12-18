# Faz 3 mimari hazırlık raporu

Tarih: 18 Aralık 2026, Europe/Berlin.

Bu çalışma inceleme ve plandır. Kod, veri tabanı, satış kilidi ve Faz 2 dosyaları değiştirilmedi. Uygulama başlamadı.

## Tamamlananlar

Yedi belge `audit-output/switzerland-phase3-architecture/` içindedir.

- `PHASE3_CURRENT_ARCHITECTURE.md` market, vergi, fiyat, ürün, tedarikçi, sipariş, stok, üç kargo yolu, gizlilik, denetim kaydı, onay ve satış kilidinin kod yerini yazar.
- `PHASE3_GAP_ANALYSIS.md` vitrin ile tahsilat, üç kargo, eksik uygunluk alanları ve eksik hukuk kuyruğunu ayırır.
- `PHASE3_SWITZERLAND_REQUIREMENTS.md` kapıları açık sorulara bağlar. Kapıya hukuki sonuç yazmaz.
- `PHASE3_DEPENDENCY_MAP.md` hangi kodun hangi dosyayı okuduğunu ve hangi sorunun hangi kapıyı tuttuğunu yazar.
- `PHASE3_IMPLEMENTATION_PLAN.md` dokuz adımlık sıra verir. Her adım ayrı onay ister. Bu sıra kod yazmaz.
- `PHASE3_OPEN_DECISIONS.md` 31 Faz 2 sorusunu açık tutar. T1-b, T2-a, T5-a ve T3 mimari tercihi 18 Aralık 2026 teknik onayındadır. T3 hukuk oranını kapatmaz. T4 ön mimari yöndür: PRELIMINARY ARCHITECTURE DIRECTION ACCEPTED – FINAL TECHNICAL VALIDATION PENDING.
- `PHASE3_FINAL_REPORT.md` bu dosyadır.

Kodda görülen duran gerçekler: CH vitrin kaydı `data/buzzard_europe_countries.json` içindedir ve `taxRate` 0.081’dir. `data/standard-vat.json` içinde CH yoktur. `taxProvider.calculateTax` CH için `tax_rate_unknown` döner ve sonucu EUR ile `chargeable: false` işaretler. Checkout bu sonuçta `BLOCKED` olur. `BUZZARD_SALES_ENABLED` `"0"` kalır.

## Eksikler

Ayrı CH vergi dosyası henüz yoktur. Kullanıcı, bu dosyanın AB tablosundan ayrı ve bağımsız durmasını mimari tercih olarak onayladı. Dosya adı, Tax Provider bağlantısı ve oran yoktur. Fiyat geçmişi, ürün sınıfı, ithalatçı alanı, kozmetik, cihaz, madde, pil ve ambalaj kapısı, DSG kararı ve İsviçre onay kuyruğu yoktur. Dört kargo yolu T1-b ile ayrı kalır. `getExchangeRate` T2-a ile CHF fiyat üretmez. 0.081 T5-a ile tahsilat oranı değildir. `CH` için `tax_rate_unknown` ve `BLOCKED` sürer. `customsAi.js` demo tahminidir. 31 hukuk sorusu açıktır. T4 ön mimari yön olarak kabul edilmiştir ve son teknik doğrulama beklemektedir.

## Riskler

Vitrindeki 0.081, sunucu blokesi varken tahsil edilmiş oran gibi okunabilir. Üç kargo tutarı aynı gönderide farklıdır. CHF izinli koddur, kuru yoktur. Demo GTIP, düşük güvenle de bir kod üretir. İnsan incelemesi kuyruğu vardır. O kod siparişe bağlanırsa risk büyür. Bağ bugün kurulmamıştır. Satış kilidi açılırsa CH vergisi yine bloke kalır. Kilit bu planla açılmaz.

Faz 2 notu, sorular dururken uygulamaya geçilmeyeceğini söyler. Bu klasör o uygulamanın yerine geçen plandır. Soru kapanmadan Adım 2’den sonraki yazım işi başlamaz.

## İnsan ve uzman onayı

Soru 1–31 uzman onayı ister. Soru 3 ve 23 ürün sahibiyle birlikte durur. Soru 10 ticari kayıt ister. T1-b, T2-a ve T5-a teknik olarak onaylandı. T3 mimari tercih olarak onaylandı. Hukuk oranı açıktır. T4 ön mimari yön olarak kabul edildi ve kesinleşmedi. Şu işler ayrıca adlandırılmış insan onaycısı ister: tahsil edilebilir vergi, PBV ilanı, ithalatçı sıfatı, ürün kapıları, kesin gümrük kodu, satış anahtarının `"1"` olması, canlı tedarikçi siparişi.

## Durulan yer

T1-b, T2-a, T5-a ve T3 mimari tercihi kayıtlıdır. T4 ön mimari yönü kayıtlıdır ve son teknik doğrulama açıktır. Dosya ve oran yoktur. Adım 4 ve Adım 7 açılmadı. Kod değişikliği yok. Sonraki adım ayrı kullanıcı onayı bekler.
