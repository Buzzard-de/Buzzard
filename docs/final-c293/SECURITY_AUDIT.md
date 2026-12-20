# Security audit — final completion wave

Date: 20 December 2026, Europe/Berlin  
Scope: merged coordinator tree, isolated tests only  
Live SOC: no

## Locks

| Control | State | Evidence |
| --- | --- | --- |
| Sales | closed | `BUZZARD_SALES_ENABLED=0`; `isSalesEnabled()` false; commercial order HTTP `SALES_DISABLED` |
| Stock buy | BLOCKED | inventory and supplier stock-buy routes `purchased: false` |
| Real payment | blocked | PayPal create unpaid; `realMoneyMovement: false` |
| Real labels | blocked | label routes `labelPurchased: false` |
| Marketplace publish | blocked | `published: false`; real-account EXTERNAL ACCESS REQUIRED |
| Protected main DB | unchanged | SHA-256 `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7` |
| Protected hub DB | unchanged | SHA-256 `820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b` |
| `/workspace` | untouched | 185 dirty paths |

## Commercial fail-closed checks

- `guardCommercialAction({ action: "ORDER_CREATE", skipSecurity: true })` returns `SECURITY_CHECK_SKIPPED`, `orderCreated: false`, `live: false`.
- Missing prior security checks return `SECURITY_CHECK_REQUIRED`.
- Sanctions screening never returns CLEAR. Claimed CLEAR stays UNKNOWN / hold.
- Live sanctions download is forbidden.
- Pusat commercial approval stays held. AI actors cannot approve.
- Human approval remains required for high-risk Pusat tasks. Name strings are not treated as signed-in sessions on the wave-2 path.

## Authentication and authorization

Local Esat controller checks:

- missing actors denied
- unknown permissions denied
- API traversal and missing CSRF rejected
- public GET status reads stay unauthenticated
- non-public checks need `ESAT_LOCAL_API_TOKEN`
- missing local token is EXTERNAL ACCESS REQUIRED, not live identity

Wave-2 Pusat session gate still accepts a caller-supplied authenticated session object. That is a local test double, not a verified live login.

## Data protection

- Audit logs redact secrets and refuse `buzzard.db`.
- Isolated stores refuse `/workspace`, `/var/data`, the 273 worktree, and any file named `buzzard.db`.
- Data export of restricted fields is refused.

## Findings

1. Production `server.js` startup opens the default catalog path. This wave did not start it.
2. Supplier persistence can open a worktree catalog copy through `server/lib/db.js` when `BUZZARD_SUPPLIER_PERSISTENCE` is not `0`. Protected hashes stayed unchanged. Coordinator retests disabled that persistence.
3. Official sanctions lists, live identity, and live alerting backends are EXTERNAL ACCESS REQUIRED.
4. G09 group report claimed COMPLETE AND VERIFIED. Coordinator accepts only local TEST VERIFIED.
5. No commercial path in the isolated HTTP flow skipped security and succeeded.

## Verdict

Local security controls fail closed for the tested commercial actions. Production security is not LIVE VERIFIED. Sales stay closed.
