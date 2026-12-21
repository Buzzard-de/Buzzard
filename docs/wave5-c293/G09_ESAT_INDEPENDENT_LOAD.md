# G09 Esat Bey bağımsız yükleme

Tarih: 21 Aralık 2026, Europe/Berlin

## Sonuç

Yerel Wave 5 düzeltmesi: PASS  
Uzak PR #561 başı `7f7a0c38`: FAIL, düzeltilmemiş Wave 3 kodu  
Canlı SOC: NOT VERIFIED

## Wave 4 hatası

G09 dalında `require("./server/lib/security/esatBeyController")` yükleme anında `../pusat/sessionStore` arıyordu. Dosya yoktu. `MODULE_NOT_FOUND`.

## Wave 5 davranışı

`esatBeyPusatSession.js` G08 modüllerini tembel yükler. Denetleyici G08 olmadan yüklenir.

G08 sözleşmesi yoksa denetim fail-closed döner:

- `ok: false`
- `code: G08_SESSION_CONTRACT_REQUIRED`
- çağıran bayrakları varsa `reason: CALLER_FLAGS_ARE_NOT_AUTHENTICATION`
- `hold: true`
- `live: false`

Wave-2 bayrak güveni geri gelmez.

## G09 dalındaki eski `sessionApproval.js`

G09 worktree'deki Wave-2 kapı çağıran `authenticated` / `signedIn` bayraklarına güveniyordu. Bu davranış kapatıldı. G08 yokken kapı fail-closed kalır.

## Testler

- Koordinatörde G08 olmadan kopyalanmış denetleyici yüklemesi: PASS
- G09 dalı tek başına yükleme: PASS
- G09 dalı birleşik yükleme: G08 yok, SKIP; birleşik yükleme koordinatörde PASS
- Spoof, skip-security, AI aktör, yetkisiz oturum: PASS

## Bağımlılık

Güvenli oturum denetimi için G08 `sessionApproval.js` ve `sessionStore.js` gerekir. G09 tek başına yüklenebilir; G08 olmadan oturum doğrulayamaz. Bu sözleşme `G08_SESSION_CONTRACT` olarak dışa aktarılır.
