# İnsan onayı ve eksik dosya denetimi

13 Aralık 2026, 20:21 Europe/Berlin. Yalnızca denetim. Dosya silinmedi, taşınmadı, yeniden adlandırılmadı. Commit, push, merge, deploy ve canlı veritabanı yok. Satış kilidi `0`.

## Git

| Alan | Değer |
|---|---|
| Dal | `cursor/internal-software-completion-c293` |
| HEAD | `682e3a5c5fb135cc46f33798c0b0d7d9b23ac194` |
| HEAD zamanı | 13 Aralık 2026, 02:31 Europe/Berlin |
| Satış | `render.yaml` içinde `BUZZARD_SALES_ENABLED` = `"0"` (iki servis) |

İzlenen yerel değişiklik, 12 dosya: `app/layout.tsx`, `components/ai/AiChatWidget.tsx`, `e2e/gap-closure.spec.ts`, `playwright.config.ts`, `server/__tests__/csrf.test.mjs`, `server/lib/controlCenter.js`, `server/lib/csrf.js`, `server/lib/globalAuthMiddleware.js`, `server/lib/security/securityAudit.js`, `server/lib/security/securityReadiness.js`, `server/server.js`, `styles/storefront-responsive.css`.

Korunan izlenmeyen kaynak, 3 dosya: `docs/software-completion/BUZZARD_MASTER_FINAL_CHECKLIST.md`, `e2e/account-shell.spec.ts`, `server/__tests__/humanApproval.test.mjs`. Özetleri duruyor.

Ek izlenmeyen rapor yolları, bu 15'in dışında: `BUZZARD_LOST_AND_UNNAMED_FILES_FORENSIC_AUDIT.md` ve `audit-output/`.

Bu dalın açık PR'si: [#529](https://github.com/Buzzard-de/Buzzard/pull/529), taban `cursor/b2b-supplier-discovery-c293`. Depoda en az 100 açık PR var. Bu dalın yanındaki faz PR'leri: #525, #526, #527, #528, #530. Main dalına bu turda yazılmadı.

## Karar eşlemesi

Önceki 1.922 karar değiştirilmedi. Yeni içerik kanıtı üretilmedi. Değişen karar: 0. Hiçbiri otomatik onaylanmadı.

| Önceki karar | Bu rapordaki durum | Dosya |
|---|---|---:|
| ARŞİVDE TUT | ARCHIVE | 1.833 |
| BİRLEŞTİR | MERGE_REVIEW | 62 |
| ENTEGRE ET | INTEGRATION_CANDIDATE | 17 |
| REDDET | REJECT | 10 |
| Toplam | | 1.922 |

INTEGRATION_CANDIDATE onay değildir. Kopya açılmadı. MERGE_REVIEW ikinci motoru yan yana açmaz. REJECT ödeme, iade ve `gizli/` servisidir. ARCHIVE belge, veri, görsel veya kanıtı zayıf dosyadır. Dördü de insan onayı bekler.

1.922 yolun tamamı 6.490 eksik yolun içindedir. 449 UNKNOWN'un 102'si bu 1.922'nin içindedir. 449 ikinci kez eklenmedi.

## 6.490 eksik yol

Kaynak: `BUZZARD_MISSING_WORK_INVENTORY.csv`. Benzersiz yol 6.490. Benzersiz blob 5.103. Aynı blobu paylaşan fazla yol 1.387. 449 UNKNOWN bu 6.490'ın içindedir. Dışarıda unknown yol: 0.

| Grup | Dosya | Anlamı |
|---|---:|---|
| Başka daldaki programlama kodu | 2.638 | Bu dalda yok. Başka branch blob'unda duruyor. |
| Arşiv ve dışa aktarma | 1.580 | Aktif ağaca açılmadı. |
| Belge | 811 | |
| Görsel ve varlık | 627 | |
| Önceki H, amaç uydurulmadı | 472 | |
| Veri veya yapılandırma | 227 | |
| Yeniden adlandırma kaydı | 49 | Git rename. Ayrı içerik sayılmadı. |
| Diğer | 49 | |
| Yalnızca eski commit | 19 | |
| HEAD ile aynı blob | 18 | İçerik eksik değil. Yol bu dalda yok. |
| Toplam | 6.490 | |

Bu dalda gerçekten olmayan yol: 6.490. İçeriği HEAD'de aynı blob olarak zaten duran: 18. İçerik olarak yeni yol: 6.472.

İzole kopyaya daha önce alınmış ve bu dala yazılmamış: 393. Onlar da bu dalda eksik kalır. Bu turda oraya da yazılmadı.

Okuma durumu, önceki tam okumadan: kod sayıldı 3.428, içeriği belirlendi 1.405, ikili incelendi 659, işlevi belirsiz 998, okunamayan 0. Belirsiz 998, 449 UNKNOWN'dan geniştir. 449 onun içindedir, üstüne eklenmez.

## Modüller

İkinci mimari kurulmadı. Aktif karşılık `server/lib/commerce`, `server/lib/logistics`, `server/lib/pim`, `server/lib/supplier` ve mevcut Pusat kopyasıdır.

1.922 içinde içerik kelimesinden çıkan gruplar: Security 496, Logistics/Customs/Machinery 115, Pricing 97, Product/Inventory 96, Voice 69, Supplier/Marketplace 68, Pusat/Orchestrator 60, AI/Human Approval 48, Ticaret 19, Test 13, Storefront 7, Diğer 834.

6.490'ın yol etiketinde en büyük paylar BELİRLENEMEDİ, test, orchestrator, security ve logistics'tir. Eşleşmeyen yola modül uydurulmadı.

Ödeme ve tahsilat, sipariş motorundan ayrı durur. REDDET listesindeki 10 dosya bu sınırdadır. BİRLEŞTİR listesindeki 62 dosya ikinci ticaret yığınıdır. Aktif sipariş servisiyle karşılaştırılır, bu turda birleştirilmez.

## Sonuç

| Soru | Sayı |
|---|---:|
| İncelenen eksik yol | 6.490 |
| İçinde unknown, ikinci kez sayılmayan | 449 |
| Karar bekleyen | 1.922 |
| Bu turda değişen karar | 0 |
| Aynı blob yüzünden içeriği eksik olmayan | 18 |
| İçerik olarak bu dalda olmayan yol | 6.472 |
| Okunamayan | 0 |

Kanıt dosyaları: `HUMAN_APPROVAL_1922_COMPLETE_LIST.csv`, `BUZZARD_MISSING_WORK_INVENTORY.csv`, `BUZZARD_6939_FILE_INVENTORY.csv`.
