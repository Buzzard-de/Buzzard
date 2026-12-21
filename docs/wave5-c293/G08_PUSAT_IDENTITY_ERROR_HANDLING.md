# G08 Pusat kimlik hata işleme

Tarih: 21 Aralık 2026, Europe/Berlin  
Sonuç: PASS, yerel  
Canlı kimlik: EXTERNAL ACCESS REQUIRED

## Neden ezilmesi

Wave 4'te `authenticateSession` gerçek oturum nedenini yazıyor, ardından `...liveIdentityStatus()` yayıyordu. `liveIdentityStatus().reason` her zaman `NO_LIVE_IDENTITY_PROVIDER` olduğu için sahte oturumun nedeni kayboluyordu. Fail-closed davranış duruyordu; denetim metni yanlıştı.

Wave 5 canlı kimlik durumunu ayrı alanlarda tutar:

- `reason`: oturum sonucu, örneğin `CALLER_FLAGS_ARE_NOT_AUTHENTICATION`
- `identityReason`: `NO_LIVE_IDENTITY_PROVIDER`
- `liveIdentity: false`
- `accessStatus: EXTERNAL ACCESS REQUIRED`

Bağımsız sonda: sahte oturum `reason: CALLER_FLAGS_ARE_NOT_AUTHENTICATION`, `identityReason: NO_LIVE_IDENTITY_PROVIDER`.

## Kimlik doğrulama ve yetkilendirme

- `authenticateSession` yalnızca sunucu tarafı `sessionId` kaydına bakar
- Çağıran `authenticated` / `signedIn` bayrakları kimlik doğrulama değildir
- `authorizeApprover` insan rolü ve AI kimliğini ayrı kontrol eder
- İsim dizesi oturum değildir

## Yerel dry-run oturumu

`issueLocalDryRunSession` yerel kayıt üretir. Bu canlı kimlik sağlayıcısı değildir. HTTP eklentisi durum/rapor dışında oturum basmaz. Üretim kimliği EXTERNAL ACCESS REQUIRED kalır.
