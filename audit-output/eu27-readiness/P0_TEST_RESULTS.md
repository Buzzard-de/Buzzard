# AB-27 P0 test sonuçları

Tarih: 19 Aralık 2026, 16:51 (Europe/Berlin)  
Satış kilidi: `BUZZARD_SALES_ENABLED = "0"`

Çalışmayan test gizlenmedi veya silinmedi. İlk tam koşuda `phase9Acceptance.test.mjs` VAT kaynak kilidi başarısız oldu. Fail-closed sepet KDV’si korundu; test yeni satıra güncellendi ve sessiz `|| 19` dönüşünün kalmadığı ayrıca doğrulandı. İkinci tam koşu geçti.

## Komutlar

| Komut | Sonuç |
| --- | --- |
| `npx vitest run server/__tests__/phase9Acceptance.test.mjs server/__tests__/eu27P0SafetyGates.test.mjs` | 2 dosya, 15 test geçti |
| `npm run test:unit` | 76 dosya, 693 test geçti, 0 başarısız |
| `node --test` Part 24, 27–35 hazırlık testleri | 221 test geçti, 0 başarısız |
| `npm run typecheck` | Geçti |
| `npm run security:check` | Çıkış 0. Önceden var olan npm audit uyarıları duruyor. Paket yükseltilmedi. |

Vitest süresi: 24.84s, başlangıç 15:50:53 UTC (16:50 Europe/Berlin).  
Node hazırlık testleri: 4.90s.

## Birim testleri

Yeni dosya: `server/__tests__/eu27P0SafetyGates.test.mjs` (7 test, geçti).

| Test | Kapsam | Sonuç |
| --- | --- | --- |
| Satış kilidi, ödeme, tedarikçi siparişi kapalı | P0 güvenlik | Geçti |
| BG para birimi EUR, satış kapalı | P0-13 | Geçti |
| RO/SK/EE sapması kayıtlı, tahsilat kapalı | P0-05 / P0-13 | Geçti |
| Eksik kargo tablosu, teslimat vaadi yok | P0-08 | Geçti |
| Demo ürün buy-now ve satış kapalı | P0-02 | Geçti |
| GDPR insan onayı; destek kadrosu iddiasız | P0-11 / P0-14 | Geçti |
| İade ve sahte takip kapalı | P0-09 / P0-10 | Geçti |

Güncellenen mevcut testler, silinmedi:

- `server/__tests__/part15ProductCatalog.test.mjs`: `BUZ-AUTO-000002` demo; `SUP-DEMO-001` engelli; işaretsiz `NAP-CAK10690` demo değil. P1 kuru içe aktarma demo atlar. Geçersiz EAN, demo olmayan aday üzerinde doğrulama hattında duruyor.
- `server/__tests__/phase9Acceptance.test.mjs`: sepet KDV satırı fail-closed `null`; sessiz `|| 19` yok.

## Entegrasyon testleri

`npm run test:unit` içindeki mevcut entegrasyon dosyaları geçti. Örnekler: `part15ProductCatalog`, `part16TechnicalCompletion`, `pimCatalogFoundation`, `phase9Acceptance`, `germanyCatalogCartFix`, müşteri/sipariş/iade hazırlık testleri.

Part 24 ve 27–35 `node --test` dosyaları geçti. Satış, ödeme, tedarikçi siparişi ve otomatik aktivasyon kapalı kaldı.

Uçtan uca gerçek sipariş testi (P0-15) çalıştırılmadı. Satış kilidi kapalı. Gerçek ödeme yok.

## Ülke yapılandırma testleri

| Kontrol | Beklenen | Sonuç |
| --- | --- | --- |
| BG `currency` | EUR | EUR |
| BG resmi para | EUR | Hizalı |
| RO vitrin / resmi standart / sunucu | 19 / 21 / 21 | Sapma kayıtlı, tahsilat yok |
| SK vitrin / resmi standart / sunucu | 20 / 23 / 23 | Sapma kayıtlı, tahsilat yok |
| EE vitrin / resmi standart / sunucu | 22 / 24 / 24 | Sapma kayıtlı, tahsilat yok |
| Bilinmeyen ülke vitrin oranı | `null`, gösterim UNKNOWN | Geçti |
| Bilinmeyen ülke sunucu | `tax_rate_unknown` | Geçti |
| Kargo tablosu olan ülkeler | DE, FR, NL, PL | Tablo var, canlı taşıyıcı yok |
| Kargo tablosu olmayan AB ülkeleri | 23 | DEFAULT fallback, `deliveryPromise: false` |
| `ga` / `mt` / `lb` | Eksik kayıt | Eksik olarak raporlandı |

Your Europe standart KDV tablosu bu turda yeniden okundu (son kontrol 13/07/2026). Standart oran ürün oranı ve tahsilat izni sayılmadı.

## Güvenlik kontrolleri

`npm run security:check` çekirdek korumaları OK:

- Auth rate limits
- Account lockout
- TOTP
- Admin 2FA
- Security plugin
- Security dashboard
- security.txt
- Admin login lockout
- Admin 2FA login route
- Contact honeypot
- Contact time-trap

npm audit uyarıları önceden vardı. Frontend 23, server 2. Bu tur paket yükseltmesi yapmadı.

Satış güvenliği:

- `render.yaml` iki yerde `BUZZARD_SALES_ENABLED` = `"0"`
- `salesEnabled: false`
- `paymentEnabled: false`
- `stripeEnabled: false`
- `paypalEnabled: false`
- `supplierOrdersEnabled: false`
- `realMoneyMovement: false`
- `realOrderCreation: false`
- Demo ürün `sellable: false`

## Regresyon

İlk `npm run test:unit` koşusu: 75 dosya geçti, 1 dosya kaldı.

Başarısız test:

```
FAIL  server/__tests__/phase9Acceptance.test.mjs > Phase 9 sandbox acceptance > keeps the VAT default lines unchanged
expect(checkout).toContain('return VAT_RATES[String(country || "DE").toUpperCase()] || 19;');
```

Neden: P0-13 bilinmeyen ülkede sessiz %19’u kaldırdı. Test silinmedi. Kaynak kilidi yeni fail-closed satıra çekildi.

İkinci tam koşu: 76/76 dosya, 693/693 test geçti.

`part16` ilk uyum kapısı denemesinde GTIN/MPN sırası bozulmuştu. Kapı hattın sonuna alındı; önceki engel nedenleri korundu. Son koşuda `part16` geçti.

## Açık test boşlukları

- P0-15 kuru uçtan uca sipariş zinciri çalıştırılmadı.
- Canlı ödeme, canlı taşıyıcı, canlı iade testi yok; bunlar kapalı.
- RO/SK/EE vitrin oranı hâlâ sapmalı; test sapmayı doğrular, oranı düzeltmez.
- Mevcut SQLite `bg-BG` satırı yazılmadı; okuma yolu EUR döner. Kalıcı DB satırı testi yok, çünkü bu turda DB yazımı yapılmadı.

## Sonuç

Güvenli yazılım değişikliklerinin birim, ülke yapılandırma, güvenlik ve regresyon testleri geçti. Hiçbir P0 kabul testi satış açacak düzeyde kapanmadı. Kilit `"0"` kaldı.
