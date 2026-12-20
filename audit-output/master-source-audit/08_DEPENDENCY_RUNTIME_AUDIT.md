# 08 Dependency and Runtime Audit

Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Pusat worktree: `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace: `76c3d80373b93af45cd3fdf77642afae0372c5d6`

No paid service was purchased. No process was started for this audit.

## Manifests

| Item | Pusat worktree | Status |
|---|---|---|
| `package.json` | Present | Present |
| `package-lock.json` | Present | Present |
| `server/package.json` | Present | Present |
| `server/package-lock.json` | Present | Present |
| `node_modules` | Present at repo root and `server/` | Present |
| `intelligence/requirements.txt` | Present | Present |
| `intelligence/buzzard_ai_complete/requirements.txt` | Present | Present |
| `intelligence/buzzard_ai_complete/pyproject.toml` | Present | Present |
| Root `Dockerfile` | Not found | Missing |
| Root `docker-compose` | Not found | Missing |
| Intelligence Dockerfiles | Present under `intelligence/` | Present |
| `render.yaml` | Present | Present |
| `.env.example` | Present | Present |
| Live `.env` secrets | Not inspected for values | UNKNOWN |

## Runtime flags and locks

| Item | Observed | Status |
|---|---|---|
| `BUZZARD_SALES_ENABLED` in `render.yaml` | `"0"` twice | Closed |
| `salesMode.js` | Sales stay off unless env is `"1"` and sales gate allows | Closed |
| `STOCK_BUY` | `buyStock()` returns `BLOCKED`, `purchased: false` | BLOCKED |
| `PUSAT_RUNTIME_HEALTHY` | Unset in process environment | Unconfigured |
| Main DB | `server/data/buzzard.db` size 2093056, SHA-256 `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7` | Present, unchanged |
| Workspace DB | Same size and hash | Present, unchanged |

## Services, ports, health

| Item | Status | Evidence |
|---|---|---|
| API process | Not running | No listening sockets observed |
| Next dev server | Not running | No listening sockets observed |
| Python orchestrator | Not running | `orchestrator:dev` exists; process absent |
| Guardian API | Not running | Render start command exists; process absent |
| Voice service 8787 | Not running | Script exists; process absent |
| `/api/health` | Code present in `aiAutomationPlugin.js` | Not called |
| `/api/status` | Code present in `server/server.js` | Not called |
| `/api/admin/pusat/health` | Code present in `pusatCorePlugin.js` | Not called |
| Worker/scheduler | `jobWorker.js`, `jobScheduler.js` present | Not observed running |

Health endpoint runtime result is UNKNOWN because no service was listening. The code paths exist.

## Providers and models

| Item | Status |
|---|---|
| OpenAI / paid provider credentials | Not purchased. Live provider state UNKNOWN |
| Local language model modules | Present under `server/lib/buzzardNative/thinking/` |
| `data/models/avatars/pusat.glb` | Present on Pusat worktree and reference. Absent on workspace |
| Personal member ONNX files | Missing |
| Shared `tr_TR-antalia-medium.onnx` | Missing on Pusat worktree, workspace, and reference |
| SQLite Pusat orchestrator DB | Created only if orchestrator starts. Not required to exist before start |

## Missing runtime dependencies that block Pusat features

- `server/lib/pusat/runtime.js`
- `server/lib/voice/personalVoice.js`
- `server/lib/voice/naturalSpeech.js`
- `server/lib/voice/turkishCatalog.js`
- `server/lib/commerce/connectedWorkflow.js`
- `server/lib/buzzardNative/core/council17.js`
- `server/lib/exceptionBus.js`
- Office images `public/council/pusat-office/desk.png` and `sheet.png`

## Counts

- Manifest files checked: listed above
- Listening services: 0
- Health endpoints called: 0
- Missing Pusat runtime files named above: 8
- Paid services added: 0
