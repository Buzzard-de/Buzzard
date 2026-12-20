# G09 Esat Bey Security — final completion wave

Local central security controller for Buzzard engines. This wave stays dry-run. Status is never LIVE.

## 1. Group

GROUP 09 Esat Bey Security. Branch `cursor/g09-esat-final-c293`. Worktree `/tmp/buzzard-final-c293/g09-esat`.

## 2. Goal

Provide a local central security controller that other engines can call for access control, API authentication checks, authorization, audit logging, anomaly detection, monitoring, sanctions compliance, data protection, human approval security, the Pusat security hook, order and payment security gates, and security event reporting.

Commercial actions fail closed if security checks are skipped. Sanctions never return CLEAR without an official list. No live sanctions download. Audit files stay on temp or isolated paths. `buzzard.db` is never opened.

## 3. Call surface

Engines import:

```js
const security = require("../security/esatBeyController");
```

HTTP plugin `server/plugins/finalWaveG09SecurityPlugin.js`:

- `GET /api/final-wave/security` — local status
- `POST /api/final-wave/security` — dry-run checks

Public results keep `live: false` and `dryRun: true`.

## 4. Safety

- Sales stay closed. Stock-buy stays `BLOCKED`.
- Skipped commercial security checks return `SECURITY_CHECK_SKIPPED`.
- Missing prior checks return `SECURITY_CHECK_REQUIRED`.
- Official sanctions list: `EXTERNAL ACCESS REQUIRED`.
- Wave-1 Esat helpers remain in place.

## 5. Tests

```bash
node --test server/lib/security/esatBey.completion.test.js
node --test server/lib/security/esatBey.final.test.js
```
