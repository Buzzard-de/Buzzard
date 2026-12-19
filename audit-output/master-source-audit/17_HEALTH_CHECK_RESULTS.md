# 17 Health Check Results

Health checks used GET only.

Server: Pusat worktree API on `127.0.0.1:3017`.

- `BUZZARD_DB_PATH=/tmp/buzzard-audit-health/audit.sqlite`
- `BUZZARD_BACKUP_DIR=/tmp/buzzard-audit-health/backups`
- `BUZZARD_SALES_ENABLED=0`
- `BUZZARD_WORKER_ENABLED=0`
- `NODE_ENV=development`
- `PUSAT_RUNTIME_HEALTHY` was unset

The main database `/workspace/server/data/buzzard.db` was not opened by this server. Its SHA-256 remained `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7`.

POST, PUT, PATCH, and DELETE routes were not called.

Next.js was not started. Starting it would write `.next` build output. The two Next GET routes are listed in the API inventory and were not live-checked.

| Method | Endpoint | HTTP status | Observed result |
|---|---|---:|---|
| GET | `/api/status` | 200 | {"status":"ok","app":"Buzzard API","health":"/api/health","docs":"BUZZARD_MASTER_IMPLEMENTATION.md"} |
| GET | `/api/health` | 200 | {"success":true,"status":"ok","app":"Buzzard API","timestamp":"2026-12-19T22:31:43.814Z","version":{"service":"buzzard-api","environment":"development","commit":"76c3d80373b9","bra... |
| GET | `/api/health/db` | 200 | {"success":true,"database":{"enabled":true,"path":"/tmp/buzzard-audit-health/audit.sqlite","version":"0.3.0","users":1,"products":26,"orders":0,"persistence":{"mode":"custom_path",... |
| GET | `/api/health/ai` | 200 | {"success":true,"orchestrator":{"configured":false,"reachable":false,"orchestratorUrl":null,"message":"Set BUZZARD_ORCHESTRATOR_URL to connect the AI task orchestrator."},"guardian... |
| GET | `/api/health/commerce` | 200 | {"success":true,"health":{"enabled":true,"generatedAt":"2026-12-19T22:31:43.839Z","sales":{"salesEnabled":false,"stripeConfigured":false,"paypalConfigured":false,"supplierOrdersEnv... |
| GET | `/api/health/version` | 200 | {"success":true,"service":"buzzard-api","environment":"development","commit":"76c3d80373b9","branch":"cursor/pusat-orchestrator-core-c293","buildTime":null,"version":"1.0.0","sales... |
| GET | `/api/health/worker` | 200 | {"success":true,"worker":{"enabled":false,"status":"STOPPED","workerId":null,"jobsProcessed":0,"lastTickAt":null,"queue":{"queued":0,"failed":0,"deadLetter":0},"supplierOrdersBlock... |
| GET | `/api/health/production` | 200 | {"success":true,"overall":"OK","version":{"service":"buzzard-api","environment":"development","commit":"76c3d80373b9","commitFull":"76c3d80373b93af45cd3fdf77642afae0372c5d6","branc... |
| GET | `/api/health/go-live-readiness` | 200 | {"success":true,"GO_LIVE_READINESS":{"overall":"NOT_READY","diagnosticOnly":true,"autoActivate":false,"gates":[{"gate":"DATABASE","status":"PASS","detail":"integrity=OK path=/tmp/b... |
| GET | `/api/health/operations` | 200 | {"success":true,"timestamp":"2026-12-19T22:31:43.910Z","overall":"OK","components":{"db":{"status":"OK","persistent":false},"backup":{"status":"NO_BACKUPS","dir":"/tmp/buzzard-audi... |
| GET | `/api/health/storefront-readiness` | 200 | {"success":true,"STOREFRONT_READINESS":{"overall":"READY","diagnosticOnly":true,"autoActivate":false,"gateNames":["STOREFRONT","SEARCH","CATEGORIES","PRODUCT_QUALITY","SEO","MERCHA... |
| GET | `/api/health/customer-experience-readiness` | 200 | {"success":true,"CUSTOMER_EXPERIENCE_READINESS":{"overall":"READY","diagnosticOnly":true,"autoActivate":false,"gateNames":["ORDER_LIFECYCLE","ORDER_HISTORY","RETURNS_REFUNDS","NOTI... |
| GET | `/api/health/admin-backoffice-readiness` | 200 | {"success":true,"ADMIN_BACKOFFICE_READINESS":{"overall":"NOT_READY","diagnosticOnly":true,"autoActivate":false,"gateNames":["SYSTEM_HEALTH","GO_LIVE_READINESS","STOREFRONT","CUSTOM... |
| GET | `/api/health/security-readiness` | 200 | {"success":true,"SECURITY_READINESS":{"overall":"PASS","diagnosticOnly":true,"autoActivate":false,"gateNames":["AUTHENTICATION","AUTHORIZATION","API_PROTECTION","SECURITY_HEADERS",... |
| GET | `/api/health/product-quality-readiness` | 200 | {"success":true,"PRODUCT_QUALITY_READINESS":{"overall":"READY","diagnosticOnly":true,"autoActivate":false,"supplierIndependent":true,"gates":[{"gate":"SUPPLIER_INDEPENDENT","status... |
| GET | `/api/health/supplier-readiness` | 200 | {"success":true,"diagnosticOnly":true,"autoActivate":false,"SUPPLIER_INTEGRATION_READINESS":{"overall":"READY","diagnosticOnly":true,"autoActivate":false,"gates":[{"gate":"SAFETY_L... |
| GET | `/api/health/release-readiness` | 200 | {"success":true,"diagnosticOnly":true,"autoActivate":false,"PRODUCTION_RELEASE_READINESS":{"version":"part25","status":"BLOCKED","diagnosticOnly":true,"autoActivate":false,"salesAc... |
| GET | `/api/health/final-production-readiness` | 200 | {"success":true,"version":"part26","diagnosticOnly":true,"autoActivate":false,"environmentSafe":false,"salesEnabled":false,"supplierLive":false,"goLiveBlocked":true,"timestamp":"20... |
| GET | `/api/health/part27-readiness` | 200 | {"success":true,"part":27,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"salesEnabled":false,"supplierLive":false,"gates":{"configuration":{"status":"... |
| GET | `/api/health/final-go-live-readiness` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"salesEnabled":false,"supplierLive":false,"blockers":[{"name":"humanGoLiveApproval","sta... |
| GET | `/api/health/final-prelaunch-readiness` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"salesEnabled":false,"supplierLive":false,"humanApprovalRequired":true,"blockers":[{"nam... |
| GET | `/api/health/final-operational-readiness` | 200 | {"success":true,"service":"buzzard","check":"part30-final-operational-readiness","status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"activationAllowed":fal... |
| GET | `/api/health/final-launch-governance` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"activationAllowed":false,"supplierLive":false,"salesEnabled":false,"humanApprovalRequir... |
| GET | `/api/health/final-control-recovery` | 200 | {"success":true,"ready":false,"status":"BLOCKED","diagnosticOnly":true,"autoActivate":false,"activationAllowed":false,"supplierLive":false,"salesEnabled":false,"humanApprovalRequir... |
| GET | `/api/health/final-prelaunch-control` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"activationAllowed":false,"supplierLive":false,"salesEnabled":false,"humanApprovalRequir... |
| GET | `/api/health/final-launch-control` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"activationAllowed":false,"supplierLive":false,"salesEnabled":false,"humanApprovalRequir... |
| GET | `/api/health/final-production-governance` | 200 | {"success":true,"status":"BLOCKED","ready":false,"diagnosticOnly":true,"autoActivate":false,"activationAllowed":false,"supplierLive":false,"salesEnabled":false,"humanApprovalRequir... |
| GET | `/api/catalog/health` | 200 | {"success":true,"health":{"enabled":true,"salesEnabled":false,"cache":{"entries":0,"ttlMs":60000},"sync":{"synced":0,"pending":0,"stale":0,"error":0,"total":0},"productCount":0}} |
| GET | `/api/storefront/health` | 200 | {"success":true,"health":{"enabled":true,"salesEnabled":false,"cache":{"entries":0,"ttlMs":60000},"sync":{"synced":0,"pending":0,"stale":0,"error":0,"total":0},"productCount":0}} |
| GET | `/api/commerce/status` | 200 | {"success":true,"flags":{"salesEnabled":false,"checkoutEnabled":true,"checkoutDryRunOnly":true,"paymentEnabled":false,"supplierOrdersEnabled":false,"stripeEnabled":false,"paypalEna... |
| GET | `/api/commerce/readiness` | 200 | {"success":true,"readiness":{"generatedAt":"2026-12-19T22:31:44.822Z","overall":"READY","salesBlocked":true,"salesActivationAllowed":false,"score":88,"passCount":21,"warnCount":0,"... |
| GET | `/api/security/health` | 200 | {"success":true,"status":"ok","protections":{"serverSideAuthorization":true,"globalRbac":true,"unifiedAuthFacade":true,"rateLimiting":true,"rateLimitPersist":false,"rateLimitBacken... |
| GET | `/api/p1/status` | 200 | {"success":true,"enabled":true,"catalog_mode":true,"sales_enabled":false,"product_count":15,"active_products":15,"price_stock_queue":0,"ai_review_pending":0,"adapters":[{"id":"mock... |
| GET | `/api/orchestrator/status` | 200 | {"configured":false,"reachable":false,"orchestratorUrl":null,"message":"Set BUZZARD_ORCHESTRATOR_URL to connect the AI task orchestrator."} |
| GET | `/api/guardian/status` | 200 | {"configured":false,"reachable":false,"guardianUrl":null,"message":"Set BUZZARD_GUARDIAN_URL to connect the AI Guardian service."} |
| GET | `/api/admin/pusat/health` | 401 | {"success":false,"errorKey":"admin.auth.required"} |

## Safety observations from the GET bodies

- `/api/health/db` reported path `/tmp/buzzard-audit-health/audit.sqlite` and orders `0`.
- `/api/health/commerce` reported `salesEnabled: false` and effective code `sales_disabled`.
- `/api/health/version` reported `salesEnabled: false`.
- `/api/health/worker` reported worker `enabled: false`, status `STOPPED`, and `supplierOrdersBlocked: true`.
- `/api/commerce/status` reported `salesEnabled: false`, `paymentEnabled: false`, `supplierOrdersEnabled: false`, and `checkoutDryRunOnly: true`.
- `/api/commerce/readiness` reported `salesBlocked: true` and `salesActivationAllowed: false`.
- `/api/admin/pusat/health` returned 401 without credentials. The handler requires admin auth. The unauthenticated GET appended one `admin_auth_required` row to `/tmp/buzzard-pusat-core-c293/server/data/security-log.json`. That Pusat log hash changed from `088b16902e63f8513c22c38aa4a6b0e58caf56a941f3b1b666573753ef32d30c` to `59fe17de19b13017b115dae00caa53d67433bb202ed97f6f8d93d942a3bdea0d`. The workspace security log and both `buzzard.db` files were not changed by this check.

Go-live and final readiness endpoints returned diagnostic `BLOCKED` or `NOT_READY` states. Those responses are readiness reports. They did not activate sales.

The isolated API process was left running on port 3017.

