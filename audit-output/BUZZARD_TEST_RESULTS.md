# Test sonuçları

13 Aralık 2026, Europe/Berlin. İzole kopya. `BUZZARD_SALES_ENABLED=0`. Geçici sqlite `/tmp` altında. Canlı servis yok.

## TypeScript

`tsc --noEmit`, `archive/**` hariç: 0 hata. `strict` duruyor.

## Geçen aktif testler

| Dosya | Geçen |
|---|---:|
| pusatOrchestrator.test.mjs | 11 |
| pusatIdempotency.test.mjs | 7 |
| pusatCouncil.test.mjs | 6 |
| pusatOffice.test.mjs | 1 |
| pusatHuman.test.mjs | 1 |
| pusatPortrait.test.mjs | 1 |
| pusatAutomationHealth.test.mjs | 1 |
| liveCouncilGate.test.mjs | 4 |
| humanApproval.test.mjs | 1 |
| buzzardNativeHandoff.test.mjs | 3 |
| buzzardNativeRuntime.test.mjs | 4 |
| buzzardNativeCouncilAlias.test.mjs | 7 |
| commerceCoupon.test.mjs | 6 |
| supplierSync.test.mjs | 5 |
| securityLog.test.mjs | 3 |
| rbac.test.mjs | 6 |
| idorGuard.test.mjs | 4 |
| csrf.test.mjs | 8 |
| productLocale.test.mjs | 4 |
| pimCatalogFoundation.test.mjs | 14 |
| integratedHumanGate.test.mjs | 6 |

## BLOCKED_EXTERNAL

`pusatTalk.test.mjs` satır 65. `speakForAgent` `ok` değeri true değil. `data/models/speech/tr_TR-antalia-medium.onnx` yok. İndirilmedi. LIVE değil.

## Tutulan motor testleri

Bunlar aktif teste alınmadı. Geçti denmedi, canlı değil.

| Dosya | Sonuç |
|---|---|
| orderEngine.test.mjs | 6 geçti. Kayıt defteri istemci maliyetini, durumu ve kimlik bilgisini reddediyor. Canlı sipariş değil. |
| inventoryEngine.test.mjs | 7 geçti. Satılabilir adet ve istemci yaması reddi. Canlı stok alımı değil. |
| marketEngine.test.mjs | BLOCKED. `global_countries_35.json` yok. |
| pricingEngine.test.mjs | BLOCKED. Aynı JSON yok. |
| supplierEngine.test.mjs | BLOCKED. `supplierProductNormalizer` yok. |
| productEngine.test.mjs | BLOCKED. Aynı normalizer yok. |
| agriculturalMachinery.test.mjs | FAIL. Arşivdeki test `../lib/agriculturalMachinery` arıyor. Aktif kopya `server/lib` altında. Test oraya bağlanmadı. |
| constructionMachinery.test.mjs | FAIL. Aynı yol farkı. |
| machineryPersistence.test.mjs | FAIL. `better-sqlite3` bu testin baktığı yerde yok. Kök `node_modules` kurulmadı. |
| eu27LogisticsOps.test.mjs | FAIL. `server/lib/logistics/v5/operationsPlane.js` bu arşiv yolunda yok. |

Customs ve trade route testleri bu turda ayrıca koşturulmadı. İkinci yığın aktif programda değil.
