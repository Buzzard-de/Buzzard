# Tam dosya envanteri

13 Aralık 2026, Europe/Berlin. Ana dal `cursor/internal-software-completion-c293` @ `682e3a5c` değiştirilmedi.

Dosya bazındaki kayıt: `audit-output/BUZZARD_COMPLETE_FILE_INVENTORY.csv`. 6.490 satır. Her satırda kaynak dal, kaynak commit, blob, kaynak yol, boyut, tür, okuma, işlev, modül, karşılık, yineleme, hedef yol, karar ve gerekçe vardır.

## Sayım

| Ölçü | Sayı |
|---|---:|
| Benzersiz yol | 6.490 |
| Benzersiz blob | 5.103 |
| Okunan bayt, blob başına bir kez | 215.419.309 |
| İçeriği tamamen okunan yol | 6.490 |
| Kısmen okunan yol | 0 |
| Okunamayan yol | 0 |

47 yolun envanterinde blob alanı boştu. Bunlar silinmiş yeniden adlandırma kayıtlarıydı. İçerik, silen commitin ebeveyninden okundu. Blob kimliği CSV'ye yazıldı.

## Karar

| Karar | Dosya |
|---|---:|
| A aktif izole kopya | 393 |
| B aynı blob | 18 |
| C arşiv, diske açılmadı | 1.580 |
| D insan kararı | 1.922 |
| E UNKNOWN_REVIEW | 2.575 |
| G güvenlik incelemesi, aktif sisteme alınmadı | 2 |
| Toplam | 6.490 |

E ve G birlikte önceki 2.577 inceleme satırıdır. 2.575 dosya `archive/UNKNOWN_REVIEW/` altındadır. İki güvenlik dosyası da oraya alınmadı. Aktif `server/lib` üzerine yazılmadı.

## 15 yerel dosya

Korunan küme 12 izlenen değişiklik ve 3 izlenmeyen dosyadır. Özetleri duruyor.

`git status` 5 izlenmeyen yol gösterir. İkisi bu 15'in dışındadır:

- `BUZZARD_LOST_AND_UNNAMED_FILES_FORENSIC_AUDIT.md`
- `audit-output/`

Bunlar önceki denetim raporlarıdır. 15 kaynak dosyaya eklenmediler ve bu turda o 15 dosya değişmedi. Önceki "12 + 3" korunan kümeyi, son "12 + 5" ise çalışma ağacındaki bütün izlenmeyen yolları sayıyordu. İkisi de doğrudur. Fark, iki rapor yoludur.

## Satış

`render.yaml` içinde `BUZZARD_SALES_ENABLED` değeri `"0"`.
