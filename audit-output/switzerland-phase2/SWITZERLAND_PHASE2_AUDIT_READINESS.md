# Faz 2 paketinin denetime hazırlık kaydı

Kontrol tarihi: 18 Aralık 2026, Europe/Berlin.

Bu kayıt yeni bir hukuk araştırması değildir. Mevcut beş rapor ve `BUZZARD_SWITZERLAND_PHASE2_LEGAL_PACK.zip` okundu. O arşivin baytları değiştirilmedi. Üretim kodu, AB-27 tablosu ve satış kilidi değiştirilmedi. Commit, push, merge ve deploy yapılmadı.

## 1. Bu kontrolün doğruladığı gerçekler

Çalışma klasörü: `audit-output/switzerland-phase2/`.

Dal `cursor/approval-gate-tests-c293`. `git diff --stat` boştur. İzlenen üretim dosyasında fark yoktur. `git status --short` yalnız izlenmeyen rapor klasörlerini gösterir: `audit-output/switzerland-phase1/` ve `audit-output/switzerland-phase2/`. Faz 1 klasörü bu kontrolden önce de commit edilmemişti.

`data/standard-vat.json` 27 kod içerir. `CH` anahtarı yoktur. Kodlar: AT, BE, BG, CY, CZ, DE, DK, EE, EL, ES, FI, FR, HR, HU, IE, IT, LT, LU, LV, MT, NL, PL, PT, RO, SE, SI, SK.

`render.yaml` satır 118 ve satır 233, `BUZZARD_SALES_ENABLED` değerini `"0"` olarak tutar.

### Arşiv

`BUZZARD_SWITZERLAND_PHASE2_LEGAL_PACK.zip`

- Boyut: 17.517 bayt.
- SHA-256: `1e7466430239f586778b1ba9659fcc3eb8cbfd4d5f2e94efc6f292dad01c9f90`.
- Önceden bildirilen özetle aynıdır. Fark yoktur. Dosya bu yüzden yeniden yazılmadı.
- `zipfile.testzip()` sonucu: bozuk üye yok.

Beş üye, çalışma klasöründeki aynı adlı dosyalarla bayt bayt aynıdır. Eksik üye yoktur. Fazla üye yoktur.

| Dosya | Bayt | SHA-256 |
| --- | ---: | --- |
| `SWITZERLAND_PHASE2_LEGAL_RESEARCH.md` | 16.539 | `8cf572c342bed5f15f84642afab941726329f5ee9eccc3040677bc5ac9113f09` |
| `SWITZERLAND_PHASE2_OFFICIAL_SOURCES.md` | 7.402 | `677a78824dc1b3e82b5b9c4b7259e48eac3102e64f31cbfce0ddc63c0044a153` |
| `SWITZERLAND_PHASE2_TAX_CUSTOMS_MATRIX.csv` | 6.459 | `784d2341262679bfa02445f497acece2f3ffe6d5524479bc8a6d70755a00ee41` |
| `SWITZERLAND_PHASE2_LEGAL_APPROVAL_CHECKLIST.md` | 5.208 | `a1d5dfbca678b7a1c7e89d540a143a25824b8169c7ea6a7020a03e9ffa865bdd` |
| `SWITZERLAND_PHASE2_OPEN_QUESTIONS.md` | 4.230 | `9a8bcddb3a15d4d54e920db9f08b369ce515816af932803e819d00c689ea9f2c` |

CSV: 1 başlık satırı ve 25 veri satırı. Kimlikler `P2-01` ile `P2-25` arasındadır ve tektir. On sütunun hiçbiri boş değildir. 25 bağlantının her biri `https` şemalı ve hostludur.

Kesinlik sütunu: 22 satır `RESMI_REHBER`, 3 satır `ACIK_SORU` (`P2-18`, `P2-23`, `P2-25`). `RESMI_METIN` etiketi matriste yoktur.

Uzman sütunu 25 satırda doludur. Dağılım: mali müşavir, gümrük müşaviri, hukukçu, hukukçu ve gümrük müşaviri, taşıyıcı ve hukukçu. Onay listesi bu satırların onaylanmış olmadığını ayrıca yazar.

## 2. Cursor’un mevcut metin üzerinde kontrol ettikleri

Bu bölüm, dosyaların kendi cümlelerinin tutarlılığıdır. Sayfalar bu turda yeniden indirilmedi.

Kaynak dosyası `RESMI_METIN` ile `RESMI_REHBER` ayrımını tanımlar. Fedlex metinleri `RESMI_METIN` olarak işaretlidir: FADP, PBV, PrHG, VKos, EmbG, GüKG, GKV, VREG, ChemRRV Ek 2.15. ESTV, BAZG, FDPIC, SECO, kmu.admin.ch, konsum.admin.ch ve INOBAT sayfaları `RESMI_REHBER` olarak işaretlidir.

Araştırma notu, oran sayfasının idare açıklaması olduğunu ve MWSTG ile MWSTV’nin tam metninin madde madde okunmadığını kendi içinde yazar. R-69-01 için kanunun ötesinde hak doğmayacağı da yazılmıştır.

Tarih ayrımı araştırma ve kaynak dosyasında cümle olarak durur. Örnekler: sayfanın görüldüğü gün 18 Aralık 2026, sayfa üst bilgisi 27 Kasım 2026, oran yürürlüğü 1 Ocak 2024, ay hali hijyeni 1 Ocak 2025, Yayın 52.25 için baskı 2025 ve geçerlilik 1 Ocak 2025, FADP kararı 24 Eylül 2020, yürürlük 31 Ağustos 2023, son değişiklik 7 Temmuz 2025. Matris bunları iki ayrı sütuna bölmez. Tek sütun `validity_or_update` bazen ikisini birden, bazen yalnız birini taşır.

Açık bırakılan konular işaretlidir. Matriste `ACIK_SORU` olanlar menşe ispatının iki resmî cümlesi, DDP ve DAP’ın İsviçre maddesi olarak bulunmaması ve PBV’nin yabancı siteye uygulanıp uygulanmayacağıdır. Açık soru dosyasında 32 soru vardır. Lastik, tarım makinesi, kur tablosu, SECO liste içeriği ve Tares ürün sorgusu kaynak dosyasının kapanışında da açık diye yazılmıştır.

Uzman onayı, araştırma notunda bölüm sonlarında “gerekir” diye durur. Onay listesi her satırın uzman cevabı gelene kadar açık olduğunu söyler. Hiçbir satır bu paket tarafından onaylanmış işaretlenmemiştir. `P2-25` hukukçudadır ve `ACIK_SORU`dur. Kanun metninin varlığı ile yabancı siteye uygulanması ayrı tutulmuştur.

DDP ve DAP için paket, BAZG Yayın 52.25’te Incoterms’un belirleyici olmadığını yazar ve bu iki kısaltmanın o belgede İsviçre teslim şekli olarak geçmediğini söyler. Bu, bir ticari vaadin onaylandığı anlamına gelmez.

## 3. Bağımsız denetimin hâlâ bakacağı noktalar

Bu tur bağlantıları yeniden açmadı. Bağlantıların bugün cevap verip vermediği bağımsız denetimdedir.

Kaynak tablosunda MWSTG SR 641.20 ve MWSTV SR 641.201 için ayrı Fedlex adresi yoktur. Künye, oran sayfasına bırakılmıştır. OR madde 40a, 197 ve 210, konsum.admin.ch üzerinden anılır. Fedlex’teki OR metni bu pakette ayrı satır değildir. PrSG için Fedlex adresi yoktur. Verilen adres SECO ürün güvenliği sayfasıdır.

Matrisin 25 satırı `RESMI_METIN` taşımaz. PBV satırı matriste `ACIK_SORU`, kaynak dosyasında kanun metni `RESMI_METIN`dir. Bağımsız denetçi bu iki etiketin aynı hükme mi yoksa uygulama sorusuna mı gittiğini satır satır okumalıdır.

`validity_or_update` sütununda takvim tarihi olmayan satırlar vardır: `P2-06`, `P2-07`, `P2-08`, `P2-11`, `P2-12`, `P2-13`, `P2-16`, `P2-19`, `P2-20`. Bunlarda yürürlük tarihi ile sayfanın okunduğu tarih iki ayrı alan değildir.

INOBAT satırı idare açıklamasıdır. Ücret tutarı pakette yoktur. GKV eklerinin 1 Ocak 2027 değişikliği pakette yürürlükte olmayan bir metin olarak durur. Buzzard mallarının bugünkü ekte olup olmadığı pakette cevaplanmamıştır.

Paket, Buzzard cirosunu, yerleşimini ve sicil durumunu ölçtü demez. Satışa hazır olduğu sonucu bu dosyadan çıkmaz.

## 4. Denetime hazır kopya

`BUZZARD_SWITZERLAND_PHASE2_AUDIT_READY.zip` bu kayıttan sonra oluşturulur. İçine mevcut beş dosyanın aynı baytları ve bu hazırlık kaydı konur. Eski arşiv yerinde kalır ve özeti değişmez.

Yeni arşivin özeti, hazırlık kaydını da içerdiği için eski arşivin özetinden farklıdır. Bu fark, beş raporun değiştirildiği anlamına gelmez. Beş dosyanın özetleri yukarıdaki tabloyla aynı kalmalıdır.

Faz 3 bu kayıtla açılmaz.
