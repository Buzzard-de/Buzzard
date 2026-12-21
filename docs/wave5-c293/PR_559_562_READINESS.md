# PR #559–#562 hazırlık

Tarih: 21 Aralık 2026, Europe/Berlin  
Birleştirme: yapılmadı  
Push: yapılmadı

GitHub durumu, salt okunur:

| PR | Baş | Durum | Mergeable | CI |
| --- | --- | --- | --- | --- |
| #559 G08 | `905451d7` | open | true | yok |
| #560 G05 | `f840786b` | open | true | yok |
| #561 G09 | `7f7a0c38` | open | true | yok |
| #562 koordinatör | `514726c4` | open | true | yok |

Mergeable güvenlik anlamına gelmez.

## Ayrı inceleme

### #559

Uzak baş Wave 3 G08 kodudur. Wave 5 neden ezilmesi düzeltmesi yerel koordinatördedir, uzak PR'de yoktur. Tek başına birleştirme için Wave 5 düzeltmesi henüz PR'ye işlenmedi.

### #560

Uzak baş Wave 3 birleşik depodur. Wave 5 fixture dışı kimlik ve eski para birimi düzeltmeleri yerel koordinatördedir, uzak PR'de yoktur.

### #561

Uzak baş hâlâ G08 `sessionStore` olmadan denetleyiciyi yükleyemez. Wave 5 kuralı: bu hata çözülmeden PR güvenli kabul edilemez. Yerel G09 worktree düzeltildi; uzak #561 düzeltilmedi. #561, #559 olmadan birleştirilmemelidir.

### #562

Uzak baş `514726c4`. Yerel Wave 4 raporları `535ed205` ve Wave 5 düzeltmeleri push edilmedi. Uzak koordinatör Wave 5 kodunu içermez.

## Sonuç

Hiçbir PR birleştirmeye hazır değildir. İnsan incelemesi, CI ve Wave 5 düzeltmelerinin ilgili dallara alınması gerekir. Bu turda push yasaktır.
