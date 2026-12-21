# G08 / G09 güvenlik sözleşmesi

Tarih: 21 Aralık 2026, Europe/Berlin  
Sözleşme kimliği: `G08_SESSION_CONTRACT`  
Sonuç: PASS, yerel koordinatör

## Gerekli modüller

- `server/lib/pusat/sessionApproval.js`
- `server/lib/pusat/sessionStore.js`

Gerekli dışa aktarımlar: `authenticateSession`, `authorizeApprover`, `lookupSession`.

## Kurallar

1. Çağıran bayrakları kimlik doğrulama değildir.
2. Kimlik doğrulama sunucu tarafı oturum kaydına bakar.
3. Yetkilendirme ayrı insan rolü kontrolüdür.
4. AI aktör onaylayamaz.
5. `skipSecurity` reddedilir.
6. Canlı kimlik EXTERNAL ACCESS REQUIRED kalır.
7. Yerel dry-run oturumu canlı kimlik olarak sunulmaz.
8. G08 yoksa G09 yüklenir ve denetim fail-closed kalır.
9. Eski Wave-2 bayrak güveni yeniden açılmaz.

## Yükleme

| Durum | Denetleyici yükleme | Oturum denetimi |
| --- | --- | --- |
| G09 tek başına | PASS | FAIL-CLOSED `G08_SESSION_CONTRACT_REQUIRED` |
| G09 + G08 | PASS | Spoof/skip/AI reddedilir; yerel dry-run oturum `live: false` |

## Pusat kararları

Esat güvenlik kararları fail-closed kalır. Ticari eylem, atlanan güvenlik kontrolü ve sahte oturum onay üretmez.
