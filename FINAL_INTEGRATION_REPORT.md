# Buzzard 273 dosya güvenli entegrasyon raporu

Tarih: 20 Aralık 2026, Europe/Berlin.
Çalışma alanı: `/tmp/buzzard-273-safe-integration-c293`
Branch: `cursor/safe-273-integration-c293`
Başlangıç commit: `074c7925220dae0dace368518d9439d268542848`
Commit, push, merge ve deploy yapılmadı.

Önceki resmi ölçümler korundu:

- Ana çalışma alanı: %14,6
- Tüm kaynak envanteri: %32,9
- Teorik entegrasyon potansiyeli: %37,8

Bu izole çalışma ana `/workspace` ölçümünü değiştirmez. Yeni resmi yüzde üretilmedi. Değişim 0.

## 1. Entegre edilen dosya sayısı

273 / 273 dosya izole worktree içinde mevcut.

| Karar | Adet |
|---|---:|
| Hub tabanında korunan mevcut sürüm | 161 |
| Eksik olduğu için blobdan alınan sürüm | 98 |
| Eksik olduğu için dosyadan alınan sürüm | 9 |
| Güvenlik nedeniyle seçilen dosya | 4 |
| Customs failClosed blob | 1 |
| Kirli workspace güvenlik metni kopyası | 2 |

Seçilen güvenlik dosyaları:

- `server/lib/pusat/orchestrator.js` master-impl `humanActorId`
- `server/lib/pusat/humanApproval.js` master-impl
- `server/lib/pusat/durableTaskQueue.js` master-impl
- `server/lib/guardianBridge.js` t1 `guardedFetch`
- `server/lib/customsAi.js` `failClosed`

## 2. Güvenlik nedeniyle dışarıda bırakılan dosya

0 dosya tamamen dışarıda bırakıldı. D sınıfı sürümler seçilmedi.

Dışarıda bırakılan sürümler:

- pricingEngine `buy()` içinde `HUMAN_GATE_REQUIRED` dönen sürümler
- stockEngine `buyStock()` içinde `BLOCKED` dönmeyen sürümler
- `humanActorId` doğrulamayan approval / queue / orchestrator sürümleri
- `aiAdapter` export etmeyen aiCenter sürümleri

## 3. Bağımlılık nedeniyle bekleyen

- Sinan Bey import: `BLOCKED`. `server/lib/pusatPolicyAdapter.js` `./pusat/actionPolicy` istiyor. Bu modül erişilebilir kaynaklarda ve git geçmişinde yok.
- Typecheck: `BLOCKED`. 92 TypeScript hatası. Kopyalanan `lib/supplier-engine/supplierEngine.test.ts` ve `lib/order-engine/orderEngine.test.ts` eksik modüllere bağlı.
- Build: `BLOCKED`. `lib/ai-orchestrator/execution.ts` `./types` bulamıyor.

## 4. Birleştirilemeyen dosyalar

- t1 `aiCenter.js` `contentGate` yolu `aiCenterAuthority` ve `controlCenterJobAdmission` istiyor. Bu yığın hub `aiAdapter` exportu ile aynı dosyada birleştirilmedi. Hub sürümü korundu; `aiAdapter` export edilir.
- t1 `productAi.js` authority gate kullanır. Hub `productAi.js` korundu ve ticari action için `HUMAN_GATE_REQUIRED` eklendi. Demo adapter çağrısı duruyor; canlı provider yok.
- Amelia, Adrian, Mira, Leon medya varlıkları kimlik kaydında `NOT_CONFIGURED`. Özgün runtime bağlanmadı.

## 5. Seçilen ana sürümler

Taban: PR #535 merge `074c7925`.
Pricing `buy()` `STOCK_BUY_BLOCKED`.
Stock `buyStock()` `BLOCKED`.
Sanctions workspace sürümü CLEAR vermez.
Esat Bey hub sürümü izole yol kullanır.
AI Center hub sürümü `aiAdapter` export eder.

## 6. Korunan özellikler

- İnsan onayı `humanActorId` ister.
- AI kimliği insan sayılmaz.
- AI kendi görevini onaylayamaz.
- Eksik insan kimliği `HUMAN_IDENTITY_REQUIRED`.
- `STOCK_BUY` onayı satın almayı açmaz.
- Satış kilidi `BUZZARD_SALES_ENABLED=0`.
- Guardian URL yoksa `NOT_CONFIGURED`.
- Sanctions sonucu `UNKNOWN`, `clear: false`, `hold: true`.
- Kirli workspace `aiChatService.js` iade/kargo metnini UNKNOWN olarak korur. `/workspace` değiştirilmedi.

## 7. Birleştirilen kod

- Canonical 31 kimlik kaydı eklendi.
- `approvalIdentity.js` eklendi.
- Approval testleri `humanActorId` ile güncellendi. Red kodu daha sıkı `AI_SELF_APPROVAL_DENIED` olarak bırakıldı.
- Guardian bridge egress guard ile bağlandı.
- Customs değerlendirmesi `failClosed` döner.
- Product AI ticari action geldiğinde adapter çağırmaz.

## 8. Test sonucu

İlk deneme: 77 geçti, 15 kaldı.
Tek düzeltme denemesi: izole test DB oluşturuldu, test beklentileri sıkı onay koduna çekildi.
İkinci deneme: 7 dosya, 92 test, 92 geçti.

Geçen dosyalar:

- `canonicalIdentity.test.mjs`
- `approvalSelfDenial.test.mjs`
- `pusatGroupB.test.mjs`
- `pusatGroupD.test.mjs`
- `pusatCentralIntegrations.test.mjs`
- `pusatOrchestrator.test.mjs`
- `buzzardNative17AgentCouncil.test.mjs`

Lint çıkış kodu 0, uyarılar var.
Typecheck çıkış kodu 2.
Build çıkış kodu 1.

Tam `vitest run` ve canlı smoke çalıştırılmadı. Ana DB ve Hub DB açılmadı.

## 9. Başarısız testler

İkinci denemede hedeflenen 92 testin başarısızı yok.
Typecheck ve build başarısız. İkinci düzeltme yapılmadı.

## 10. Güvenlik kontrol sonuçları

| Kontrol | Sonuç |
|---|---|
| 31 kimlik | 31 |
| Eksik humanActorId | HUMAN_IDENTITY_REQUIRED |
| AI kimliği humanActorId olarak | AI_SELF_APPROVAL_DENIED |
| AI self approval | AI_SELF_APPROVAL_DENIED |
| pricingEngine.buy() | STOCK_BUY_BLOCKED |
| stockEngine.buyStock() | BLOCKED |
| Product AI STOCK_BUY action | HUMAN_GATE_REQUIRED, live false |
| Sanctions | UNKNOWN, clear false |
| Guardian | yapılandırılmamış |
| Sinan import | BLOCKED, actionPolicy yok |

## 11. 31 AI güncel tablo

Önceki yüzde B ölçümüdür. Yeni resmi yüzde aynıdır. İzole test kanıtı yüzdeyi yükseltmez.

| AI | Önceki B | Yeni | Değişim | Kod | Test | Gerçek çalışma | Eksik |
|---|---:|---:|---:|---|---|---|---|
| Pusat | 39,75 | 39,75 | 0 | izole orchestrator var | 92 test geçti | LIVE değil | canlı süreç yok |
| Sinan | 39,00 | 39,00 | 0 | dosya kopyalandı | import BLOCKED | LIVE değil | actionPolicy yok |
| Esat Bey | 39,25 | 39,25 | 0 | hub izolasyon | dolaylı pusat testi | LIVE değil | canlı SOC yok |
| Doğu Bey | 34,50 | 34,50 | 0 | hub kod | tam test yok | LIVE değil | canlı araştırma yok |
| Nedim | 27,75 | 27,75 | 0 | hub kod | tam test yok | LIVE değil | ödeme kapalı |
| Tuncay | 28,50 | 28,50 | 0 | customs failClosed, sanctions UNKNOWN | güvenlik kontrolü | LIVE değil | resmi liste yok |
| Çakır | 36,00 | 36,00 | 0 | buyStock BLOCKED | güvenlik kontrolü | LIVE değil | tedarikçi API yok |
| Pelin | 39,00 | 39,00 | 0 | hub kod | tam test yok | LIVE değil | canlı katalog yok |
| Akın | 37,00 | 37,00 | 0 | STOCK_BUY_BLOCKED | güvenlik kontrolü | LIVE değil | yayın kapalı |
| Yılmaz | 36,25 | 36,25 | 0 | hub kod | tam test yok | LIVE değil | canlı yayın kapalı |
| Banu | 37,00 | 37,00 | 0 | hub kod | tam test yok | LIVE değil | iade kapısı |
| Sencer | 34,25 | 34,25 | 0 | hub kod | tam test yok | LIVE değil | transfer kapalı |
| Zeynep | 31,50 | 31,50 | 0 | hub kod | tam test yok | LIVE değil | canlı arama yok |
| Product Creation AI | 25,00 | 25,00 | 0 | demo adapter + ticari hold | güvenlik kontrolü | LIVE değil | canlı provider yok |
| Supplier AI | 32,50 | 32,50 | 0 | kısmi | typecheck BLOCKED | LIVE değil | tedarikçi sözleşmesi yok |
| Order AI | 29,75 | 29,75 | 0 | kısmi | typecheck BLOCKED | LIVE değil | gerçek sipariş yok |
| Amelia | 15,50 | 15,50 | 0 | kimlik NOT_CONFIGURED | yok | LIVE değil | özgün medya bağlanmadı |
| Adrian | 11,75 | 11,75 | 0 | kimlik NOT_CONFIGURED | yok | LIVE değil | özgün varlık yok |
| Mira | 15,50 | 15,50 | 0 | kimlik NOT_CONFIGURED | yok | LIVE değil | özgün varlık yok |
| Leon | 11,75 | 11,75 | 0 | kimlik NOT_CONFIGURED | yok | LIVE değil | özgün varlık yok |
| Vitrin AI Chat | 49,00 | 49,00 | 0 | UNKNOWN kargo/iade metni | tam test yok | LIVE değil | satış kapalı |
| Node AI Orchestrator | 33,50 | 33,50 | 0 | kısmi kopya | build BLOCKED | LIVE değil | types modülü yok |
| Python Task Orchestrator | 32,25 | 32,25 | 0 | kaynak ağaçta | bu turda çalıştırılmadı | LIVE değil | canlı süreç yok |
| Guardian | 34,00 | 34,00 | 0 | egress guard | import OK | LIVE değil | GUARDIAN_URL yok |
| Council-18 | 31,50 | 31,50 | 0 | kimlik korundu | tam test yok | LIVE değil | canlı kurul yok |
| Council-19 Customs | 32,75 | 32,75 | 0 | customs/sanctions | güvenlik kontrolü | LIVE değil | resmi tarife yok |
| Phone Assistant | 27,00 | 27,00 | 0 | kaynak | canlı arama yok | LIVE değil | telefon altyapısı yok |
| AI Center | 35,00 | 35,00 | 0 | aiAdapter export | import OK | LIVE değil | demo adapter |
| Voice UI 8787 | 32,00 | 32,00 | 0 | kaynak kopyalandı | canlı yayın yok | LIVE değil | ses modeli yok |
| Aslan Bey | 34,50 | 34,50 | 0 | hub kod | tam test yok | LIVE değil | canlı süreç yok |
| Nesrin Hanım | 33,50 | 33,50 | 0 | hub kod | tam test yok | LIVE değil | ayrı runtime yok |

Hiçbir sistem LIVE işaretlenmedi.

## 12. Eksik dış bağımlılıklar

- Tedarikçi API ve sözleşmeleri: EXTERNAL_DEPENDENCY
- Ödeme ve banka: EXTERNAL_DEPENDENCY
- Taşıyıcı sözleşmeleri: EXTERNAL_DEPENDENCY
- Resmî gümrük ve yaptırım listeleri: EXTERNAL_DEPENDENCY
- Gerçek ses modelleri: EXTERNAL_DEPENDENCY
- Telefon altyapısı: EXTERNAL_DEPENDENCY
- Adrian, Mira, Leon özgün medya: EXTERNAL_DEPENDENCY
- Amelia medyası runtime'a bağlanmadı: NOT_CONFIGURED
- Hukuki ve ticari onay: EXTERNAL_DEPENDENCY
- `server/lib/pusat/actionPolicy.js`: BLOCKED, kaynak bulunamadı

## 13. Gerçek yazılım tamamlanma oranı

Resmi oranlar değişmedi:

- Ana `/workspace`: %14,6
- Kaynak envanteri: %32,9
- Teorik potansiyel: %37,8

İzole worktree 273 dosyayı bir araya getirdi ve 92 hedefli testi geçti. Bu, ana checkout tamamlanması değildir. Typecheck, build ve Sinan import BLOCKED kaldı. Canlı süreç yoktur.

## 14. Korunan alanların son durumu

- `/workspace` branch: `cursor/maltese-ui-catalog-76fd`
- HEAD: `76c3d80373b93af45cd3fdf77642afae0372c5d6`
- Dirty path: 185
- Ana DB SHA-256: `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`
- Hub DB SHA-256: `820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b`
- Hub DB açılmadı
- `BUZZARD_SALES_ENABLED=0`
- `STOCK_BUY` kodda BLOCKED

Kullanıcı onayı bekleniyor. Birleştirme, commit ve deploy yok.
