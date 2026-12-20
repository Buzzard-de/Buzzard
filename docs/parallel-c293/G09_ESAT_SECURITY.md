# G09 Esat Bey Security

Local defensive completion for Esat Bey. This wave stays dry-run. Status is never LIVE.

## 1. Group

GROUP 09 Esat Bey Security. Branch `cursor/g09-esat-security-c293`. Worktree `/tmp/buzzard-parallel-c293/g09-esat`.

## 2. Goal

Complete unfinished local defensive security behavior: monitoring, access control helpers, API security checks, audit logging, anomaly detection, sanctions/compliance hooks, security alerts, and system protection. Keep the sales lock and stock-buy block intact. Sanctions decisions must not become CLEAR from local heuristics. No live sanctions download.

## 3. Files changed

- `server/lib/security/esatBey.js`
- `server/lib/security/esatBeyEnvelope.js`
- `server/lib/security/esatBeyAccess.js`
- `server/lib/security/esatBeyApiChecks.js`
- `server/lib/security/esatBeyAudit.js`
- `server/lib/security/esatBeyAnomaly.js`
- `server/lib/security/esatBeySanctions.js`
- `server/lib/security/esatBeyAlerts.js`
- `server/lib/security/esatBeyProtection.js`
- `server/lib/security/esatBeyMonitor.js`
- `server/lib/security/esatBeyCompletion.js`
- `server/lib/security/esatBey.completion.test.js`
- `docs/parallel-c293/G09_ESAT_SECURITY.md`

## 4. Behavior completed

- Security monitoring snapshot reports in-process status with `live: false` and `completeClaim: false`.
- Access control helpers deny missing actors, unknown permissions, AI approval, sales unlock, and stock-buy.
- API checks reject path traversal, SQL injection patterns, oversized bodies, and mutating requests without CSRF.
- Audit logging appends redacted JSONL to an isolated temp path and refuses `buzzard.db`.
- Anomaly detection is rule-based over one-minute windows. It is not ML and not a live SIEM.
- Sanctions hooks return `UNKNOWN` or `BLOCKED`. They never return `CLEAR` without a real official list. Local country tables, fixtures, and claimed CLEAR flags are rejected. Live download is forbidden.
- Security alerts are recorded locally with `dispatched: false`.
- System protection keeps `salesEnabled: false` and `STOCK_BUY=BLOCKED`.

Existing Esat event persistence, path isolation, egress watches, and sales-attempt watches remain in `esatBey.js`. `watchComplianceHold` now attaches a sanctions screen that cannot clear a party.

## 5. Tests

Command:

```bash
node --test server/lib/security/esatBey.completion.test.js
```

Result: 8 passed, 0 failed. Temp files only. The suite does not open `buzzard.db`.

## 6. Safety

- `live` is always `false`. `dryRun` is always `true`.
- `BUZZARD_SALES_ENABLED=0` remains the expected lock. Protection helpers still report sales closed if the flag is inspected as `1`.
- Stock-buy stays blocked and `purchased: false`.
- No payment, order, supplier purchase, shipping label, or live paid API call.
- No offensive testing against external systems.
- Shared files (`package.json`, `server/server.js`, `server/lib/db.js`, sales gates) were not edited.

## 7. Percentages

| Area | Local completion |
| --- | --- |
| Security monitoring | 100% |
| Access control helpers | 100% |
| API security checks | 100% |
| Audit logging | 100% |
| Anomaly detection | 100% |
| Sanctions and compliance hooks | 100% local fail-closed |
| Security alerts | 100% local record |
| System protection | 100% |
| Added tests passing | 100% (8/8) |
| Live SOC / official sanctions list / live alert dispatch | 0% |

Local requested defensive helpers: 100%. Live operation: 0%.

## 8. Blockers

- Official sanctions lists are not loaded. Missing external list access is `EXTERNAL ACCESS REQUIRED`. Local heuristics cannot clear a party.
- No authorized live alerting backend. Alerts stay local and undispatched.
- Hosted 24/7 SOC, live firewall, and remote WORM storage remain operator-owned.
- HTTP route wiring lives in coordinator-owned shared files and was not changed in this group.

## 9. Status

`COMPLETE AND VERIFIED` for the local defensive helpers listed above, with passing tests and safety checks. Not LIVE.

## 10. Remaining operator items

Load a real official sanctions list through an authorized channel before any CLEAR decision. Connect an authorized alert backend. Keep sales and stock-buy closed until a human go-live decision.
