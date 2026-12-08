# C-01 — insan onayı bekleyen işler

6 Aralık 2026, 11:44 Europe/Berlin. Bu liste yeni çeviri metni içermez. 9.434 satır yeniden taranmadı. Aynı kimlik ve dil için yeni bir kaynak bulunup yazılmadı. Katalog ve `reviewed` değişmedi. 20 onaylı karar ve 135 eşitleme duruyor.

Öneri metni üretilmedi. Üretilecek metnin hedef dilde olduğu, mevcut bir kaynakla kontrol edilemiyor. Almanca ad, öneri olarak yazılmadı.

| ID | Sayı | Statü | Kayıtlı öneri | Neden şimdi kapanmaz |
|---|---:|---|---|---|
| C-01-A | 8.466 | BLOCKED_HUMAN_APPROVAL | Yuva boş kalsın. | Aynı kimlikte kaynak yok. |
| C-01-B | 281 | BLOCKED_HUMAN_APPROVAL | Latin metin Arapça sayılmasın. Yeni Arapça yazılmasın. | Doğru Arapça kaynak yok. |
| C-01-C | 188 | BLOCKED_HUMAN_APPROVAL | Türkçe kopya İngilizce sayılmasın. Yeni İngilizce yazılmasın. | Doğru İngilizce kaynak yok. |
| C-01-D | 374 | BLOCKED_HUMAN_APPROVAL | Metin onaysız kalsın. | Anlamlar farklı. Toplu onay yok. |
| C-01-E | 113 | BLOCKED_HUMAN_APPROVAL | Taraf seçilmesin. Satırlar `C-01-final-human-approval.md` içindedir. | İki taraf da hedef dilde. |
| C-01-F | 12 | BLOCKED_HUMAN_APPROVAL | Her çift ayrı. Kimlik ve ad durur. Çiftler aynı dosyadadır. | Birleştirmek kimlik değiştirir. |

Gösterim kodu, B ve C satırlarının yanlış dilde menüde görünmesini kesti. Veri kayıtları açık kaldı. Kapanış için insan metni veya, 113 ve 12 için, insan tarafı gerekir.


## cat-02-01 uygulaması, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-01` / `Hautpflege` için 25 dil metnini onayladı. Metinler `lib/categories/translations/catalog-locale.json` içinde `textile.cat-02-01` altına yazıldı. Bu modelde ayrı bir `reviewed` alanı yoktur. Katalogda boş olmayan metin, reviewed kaydıdır. `en`, `tr`, `ar` ve `ga` yuvalarına yazılmadı. Başka kategori değişmedi. `reviewed` kuyruk alanının 25 kaydı `true` oldu. Açık kuyruk 9.409 kaldı. Satış kilidi ve egress değişmedi.


## cat-02-01 kalan dört dil, 7 Aralık 2026, Europe/Berlin

Kullanıcı `en`, `tr`, `ar` ve `ga` metinlerini onayladı. Katalog yuvaları boştu. Metinler `textile.cat-02-01` altına yazıldı. Önceki 25 dil aynı kaldı. `cat-02-01` için 29 hedef dil dolu. `reviewed` bu dört kayıtta `true`. Üretilmiş dosyalar değiştirilmedi. Ekran katalog metnini önce okur. Satış kilidi ve egress değişmedi.


## cat-02-02 yirmi beş dil, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-02` / `Haarpflege` için 25 dil metnini onayladı. Katalog yuvaları boştu. Metinler `textile.cat-02-02` altına yazıldı. `en`, `tr`, `ar` ve `ga` yazılmadı. `cat-02-01` değişmedi. `reviewed` bu 25 kayıtta `true`. Satış kilidi ve egress değişmedi.


## Grup 3, 7 Aralık 2026, Europe/Berlin

Kullanıcı `cat-02-02` / `ga` ve `cat-02-03` için 24 dili onayladı. Boş yuvalara yazıldı. Toplam 25 kayıt. `cat-02-01` ve `cat-02-02` önceki 25 dili değişmedi. `reviewed` bu 25 kayıtta `true`. Satış kilidi ve egress değişmedi.


## Paket 1, 7 Aralık 2026, Europe/Berlin

Kullanıcı ilk 250 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. `cat-02-01` 29, `cat-02-02` 26 ve `cat-02-03` önceki 24 dil değişmedi. Bu 250 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. Satış kilidi ve egress değişmedi.


## Paket 2, 7 Aralık 2026, Europe/Berlin

Kullanıcı ikinci paketten 227 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. Önceki 329 onay ve paket 1 değişmedi. Bu 227 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. `cat-04-06` için 23 dil kataloğa yazılmadı ve `BEKLEMEDE` kaldı. Satış kilidi ve egress değişmedi.


## Paket 3, 7 Aralık 2026, Europe/Berlin

Kullanıcı üçüncü paketten 248 kaydı onayladı. Metinler `catalog-locale.json` içinde `textile` altına yazıldı. İkinci seviye etiketleri `getCategoryLabel` bu bölümden okur. Önceki 556 onay değişmedi. Bu 248 kayıtta `reviewed` true ve `insanKarari` ONAYLANDI oldu. 247 kayıt kalite denetimi PASS dayanağıyla yazıldı. `cat-05-09` / `bg` kalite PASS değildir. Dayanağı insan kararı ONAY ve metin `Аксесоари за интериора на автомобила`. `cat-05-04` / `mt` RED kaldı. `cat-05-05` / `ga` uzman incelemesinde kaldı. `cat-04-06` için 23 dil kataloğa yazılmadı ve `BEKLEMEDE` kaldı. Satış kilidi ve egress değişmedi.
