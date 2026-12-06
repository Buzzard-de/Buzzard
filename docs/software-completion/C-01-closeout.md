# C-01 — kapanış

Kapanış 6 Aralık 2026, 11:35 Europe/Berlin. Dal `cursor/phases-33-50-completion-c293`. Başlangıç HEAD `aa0dd0f23e4da368ba90399ef5146cc6325a8d80`. PR #519 açık ve birleştirilmemiş.

Bu dosya C-01’in durum kaynağıdır. Satır dökümü `docs/software-completion/C-01-human-decision-table.md` içindedir. Bu kapanış o tabloyu yeniden hesaplamaz.

## Statü

`PARTIAL`. Teknik olarak bitirilebilen kısım kapandı. Açık bağımlılıklar duruyor.

6 Aralık 2026, 11:44 Europe/Berlin: `getCategoryLabel` artık katalogda karşılığı olmayan İngilizce üretilmiş satırı, o satır Türkçe kopyaysa Almanca ada düşürür. Arapça üretilmiş satırda Arap harfi yoksa yine Almanca ada düşer. Katalog metni durur. 8.466, 469, 374, 113 ve 12 veri kaydı değişmedi. Bu gösterim düzeltmesi çeviri tamamlanması değildir.

`VERIFIED_COMPLETE` değildir. Açık bağımlılık varken tamamlandı sayılmaz. Aynı tarama yeniden başlatılmayacak.

Plan karşılığı T-2.1’dir. T-2.1 `PARTIAL` kalır. 321 düğümün incelenmiş Almanca dışı etiketi yoktur. Metin uydurulmadı.

## Tamamlanan teknik iş

| İş | Sonuç |
|---|---|
| 20 onaylı çelişki | Üretilmiş dosyada duruyor. Katalog zaten aynı metni tutuyordu. |
| 135 kaynak eşitlemesi | 117 artı 18. Üretilmiş yuva, aynı kimliğin katalog metnine eşit. |
| 9.309 kuyruk | Kapsam değişmedi. `reviewed` sayısı 0. |
| A–F kararları | Kaydedildi. Uygulama yazmamaktır. |
| G ve H | 20 karar ve 135 eşitleme korundu. |
| Emekli 15 düğüm | Aktif kuyruğa eklenmedi. |

Etiket dosyaları bu kapanışta değiştirilmedi. Kanıtlanmış yeni teknik hata yok.

## Açık bağımlılıklar

Bunlar tamamlanmış iş değildir. Sorumlu, metni veya adı seçecek kişidir. Agent kaynak uyduramaz.

| ID | Sayı | Neden | Neden otomatik kapanmaz | Kapanma koşulu | Sonraki işlem |
|---|---:|---|---|---|---|
| C-01-A | 8.466 | Aynı kimlik ve dilde kaynak yok. | Almanca ad çeviri değildir. Yeni çeviri üretmek yasak. | O kimlik ve dil için insan metni yazılıp ayrıca onaylanır. | Metin gelene kadar yuva boş kalır. |
| C-01-B | 281 | Arapça yuvada Latin veya Türkçe metin var. | Doğru Arapça kaynak yok. | İnsan, o kimlik için Arapça metin verir ve onaylar. | Yeni Arapça yazılmaz. |
| C-01-C | 188 | İngilizce yuvada Türkçe metin var. | Doğru İngilizce kaynak yok. | İnsan, o kimlik için İngilizce metin verir ve onaylar. | Yeni İngilizce yazılmaz. |
| C-01-D | 374 | Metin duruyor, onay yok. | Anlamlar farklı. Toplu `reviewed` yasak. | Her kayıt ayrı onaylanır. Onay, kataloga o kimlik ve dil için yazılınca reviewed olur. | Metinler olduğu gibi kalır. |
| C-01-E | 113 | Katalog ve üretilmiş dosya farklı, ikisi de hedef dilde. | Hangi tarafın doğru olduğu kanıtlanmadı. | İnsan, C1–C7 gruplarında veya kategori kimliğinde taraf seçer. | Eşitleme yapılmaz. Ayrıntı `C-01-final-human-approval.md`. |
| C-01-F | 12 | Aynı Almanca ad iki kimlikte. | Birleştirmek kimlik değiştirir. | İnsan, her çift için adı veya kimliği ayrıca seçer. | İki kimlik ve ad durur. |

469 yanlış dil kaydı, B ve C toplamıdır. 9.434 satır, A–F toplamıdır.

## Sıradaki plan işi

21 fazlık kayıt `docs/software-completion/BUZZARD_PHASE_1_21_TASK_REGISTER.md` ve `BUZZARD_PHASE_1_21_MASTER_STATUS.md` içindedir. A-01–A-07 `VERIFIED`. Hiçbir faz `VERIFIED_COMPLETE` değildir.

T-1.3 kapalıdır. T-2.1 bu kapanıştan sonra da `PARTIAL` kalır. Kayıtta B-01 adında bir görev yoktur.

Sıradaki kayıtlı iş T-1.2’dir.

- Ad: T-1.2. Çalışan API’nin `jwtSecret.js` yükleyip yüklemediğini doğrulamak.
- Durum: `BLOCKED_EXTERNAL`. Port 3000 ve 3001 yeniden başlatılmadan hangi commit’in yüklü olduğu kanıtlanamaz.
- Hedef: Çalışan sürecin beklenen kilidi yüklediğini göstermek.
- İlk uygulanabilir görev: İnsan penceresi açılmadan portlara dokunulmaz. Bu kapanış T-1.2’yi başlatmaz.

T-17.3 aynı pencereye bağlıdır. T-4.2 ve sonraki canlı satırlar dış hesap bekler. Bunlar da başlatılmadı.

## Kilitler

Satış `LOCKED`. Egress `EXTERNAL_AI_EGRESS_DENIED`. `productionReady` false. `anyLive` false. 11 motorun canlı bayrağı kapalı. Bu dosya kilitleri değiştirmez.
