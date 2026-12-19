# 04 All AI Inventory

Reference: `origin/cursor/phases-33-50-completion-c293` @ `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Active Pusat worktree: `cursor/pusat-orchestrator-core-c293` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace: `cursor/maltese-ui-catalog-76fd` @ `76c3d80373b93af45cd3fdf77642afae0372c5d6`

Workspace has no `server/lib/pusat` and no `server/lib/buzzardNative`. Named council identities below are therefore absent from the workspace checkout unless a separate intelligence path is named.

Identity source on the Pusat worktree: `server/lib/buzzardNative/core/identityRegistry.js` and `server/lib/buzzardNative/core/councilAliasMap.js`.
Council roster source: `server/lib/pusat/council.js`.

No personal ONNX file exists for any agent. `data/models/speech/tr_TR-antalia-medium.onnx` is absent on the Pusat worktree, workspace, and reference worktree. Sinan Bey's `public/council/sinan-bey-official-voice-v1.m4a` is not counted as another character's voice.

## Named agents

| Name | Id | Pusat worktree | Workspace | Reference | Classification | Evidence |
|---|---|---|---|---|---|---|
| Pusat | `pusat` | Yes | No native registry | Yes | PARTIAL | `orchestrator.js`, portrait, body, `pusat.glb`, `room.glb`. Office `desk.png` and `sheet.png` missing. Voice modules missing. |
| Sinan Bey | `sinan_bey` | Partial | No | Yes, including `server/lib/pusat/sinanBey.js` | PARTIAL | Portrait and official m4a present. Reference Sinan runtime files missing from Pusat worktree. |
| Esat Bey | `esat_bey` | Yes | No | Yes | PARTIAL | `server/lib/security/esatBey.js`. Called from `specialistDispatch.js` and `aslanBey.js`. Not required by `orchestrator.js`. |
| Doğu Bey | `dogu_bey` | Yes | No | Yes | CODE_ONLY | `server/lib/pusat/doguResearch.js`. Orchestrator schedules `dogu_bey` research follow-up. |
| Nedim | `nedim_bey` | Identity only | No | Yes | CODE_ONLY | Registry role tax/finance. Dispatch kinds `TAX_SPLIT`, `BANK_TRANSFER`. |
| Tuncay | `tuncay_bey` | Identity plus alias `customs_ai` | No | Yes | CODE_ONLY | Dispatch kind `SANCTIONS_SCREEN`. |
| Çakır | display of `stock_ai` | Alias only | No | Yes | PARTIAL | No separate `cakir` id. `stockEngine.js` keeps `STOCK_BUY` blocked. |
| Pelin | display of `category_ai` | Alias only | No | Yes | CODE_ONLY | `councilAliasMap.js` maps `category_ai` to Pelin Hanım. No separate agent file. |
| Akın | display of `pricing_ai`, alias `price_ai` | Alias only | No | Yes | CODE_ONLY | `pricingEngine.js`. |
| Yılmaz | display of `seo_ai` | Alias only | No | Yes | CODE_ONLY | `seoEngine.js`. |
| Banu | `banu_hanim`, alias `customer_ai` | Yes | No | Yes | CODE_ONLY | `banuEngine.js`. Refund returns `HUMAN_GATE_REQUIRED`. |
| Sencer | display of `sales_analysis_ai` | Alias only | No | Yes | CODE_ONLY | `salesEngine.js`. |
| Zeynep | `zeynep_hanim`, alias `phone_ai` | Yes | No | Yes | PARTIAL | `zeynepEngine.js`. Live call returns `HUMAN_GATE_REQUIRED`. |
| Amelia | `amelia` | Identity only | No | Yes | BLOCKED | No portrait, body, glb, onnx, or personal voice. |
| Adrian | `adrian` | Identity only | No | Yes | BLOCKED | Same missing character assets. |
| Mira | `mira` | Identity only | No | Yes | BLOCKED | Same missing character assets. |
| Leon | `leon` | Identity only | No | Yes | BLOCKED | Same missing character assets. |
| Aslan Bey | coordination module | Yes | No | Yes | PARTIAL | `server/lib/buzzardNative/core/aslanBey.js`. Orchestrator calls `aslan.coordinate`, `aslan.examine`, `aslan.handToDefense`. |
| Nesrin Hanım | `nesrin_hanim` | Council member only | No | Yes | CODE_ONLY | Present in `council.js` MEMBERS. Not in native 17 seed. |

## Other AI systems

| System | Path | Classification | Notes |
|---|---|---|---|
| Council-18 | `intelligence/buzzard_ai_complete/ai_council_18_unified` | CODE_ONLY | Present on Pusat worktree, workspace, and reference. Python tests not run. |
| Council-19 | `intelligence/buzzard_ai_complete/ai_council_19_customs_bureaucracy` | CODE_ONLY | Present on all three trees. Python tests not run. |
| Product Creation AI | `server/lib/productAi.js`, `server/lib/pim/productAiFoundation.js` | CODE_ONLY | Present. Runtime not executed in this audit. |
| Supplier AI | no file named supplier AI | NOT_IMPLEMENTED | Supplier hubs exist. A dedicated Supplier AI module was not found. |
| Order AI | no file named order AI | NOT_IMPLEMENTED | Order management files exist. A dedicated Order AI module was not found. |
| Vitrin AI Chat | `server/lib/aiChatService.js` | CODE_ONLY | Present. Live chat not executed. |
| Node AI Orchestrator | `server/lib/aiOrchestrator.js` | CODE_ONLY | Separate from Pusat orchestrator. Uses `aiProviders`. |
| Python Task Orchestrator | `intelligence/buzzard_orchestrator.py` | CODE_ONLY | Present. Service not started. Port in render config uses `$PORT`. |
| Guardian | `intelligence/buzzard_ai_guardian_max.py`, `server/lib/guardianBridge.js` | CODE_ONLY | Bridge and Python files present. Guardian process not running. |
| Phone Assistant | `server/lib/phoneAssistantService.js` | CODE_ONLY | Present. Live telephony not executed. |
| AI Center | `server/lib/aiCenter.js`, `app/admin/ai-center/page.tsx` | CODE_ONLY | Present. |
| Voice UI | `server/lib/voice/*` | PARTIAL | Pusat worktree has 5 voice files. Reference has 22. Missing `personalVoice.js`, `naturalSpeech.js`, `turkishCatalog.js`, `openaiRealtime.js`. |
| Digital Human | `server/lib/buzzardNative/engines/digitalBodySession.js` | PARTIAL | Reference also has `digitalHumanAdapter.js`, `digitalBody.js`, `digitalHumanCapabilities.js`. Those three are missing from Pusat worktree and workspace. |
| AI Marketplace Agent | no dedicated file | NOT_IMPLEMENTED | Marketplace hub files exist. No marketplace agent module was found. |
| council17 | `server/lib/buzzardNative/core/council17.js` | MISSING | Present on reference. Test `buzzardNative17AgentCouncil.test.mjs` fails to load it. |

## Council roster sub-agents

`council.js` MEMBERS ids:

`pusat`, `dogu_bey`, `sinan_bey`, `esat_bey`, `nesrin_hanim`, `textile_ai`, `automotive_ai`, `construction_ai`, `agriculture_ai`, `electronics_ai`, `legal_ai`, `finance_ai`, `logistics_ai`, `marketing_ai`, `customs_ai`, `phone_ai`, `customer_ai`, `price_ai`, `stock_ai`, `seo_ai`, `sales_analysis_ai`.

Category expert ids are the `*_ai` category members. `categoryExperts.js` reads personal and shared memory. Orchestrator does not require `categoryExperts.js`.

Native seed ids: 17. Council member ids: 21. These registries are not merged.

## Runtime links

- Entry for Pusat HTTP: `server/plugins/pusatCorePlugin.js`, loaded by `server/server.js` plugin directory scan if the API process starts. The API process was not running during this audit.
- Model/provider: orchestrator uses local `modelGate` and `localLanguageModel`. Status reports `llmCouncil: false` and `live: false`.
- Memory: orchestrator creates personal and shared memory stores.
- Queue: orchestrator creates `durableTaskQueue`.
- Human approval: orchestrator creates `approvalCenter` and submits when dispatch returns `HUMAN_GATE_REQUIRED`.
- Inter-AI: dispatch goes through `specialistDispatch`. Council hold uses durable meeting files, not `council.js`.
- Tests: see `07_TEST_INVENTORY.md`.
- Media: see `09_DIGITAL_HUMAN_VOICE_AUDIT.md`.

## Counts

| Measure | Count |
|---|---|
| Named agents requested | 19 |
| Native seed identities | 17 |
| Council roster members | 21 |
| Other named AI systems listed above | 15 |
| Dedicated Supplier AI / Order AI / Marketplace Agent files | 0 |
| Unclassified AI modules left unnamed | 0 within the searched Pusat, native, voice, and intelligence paths |

Search coverage is the Pusat worktree, workspace, and reference worktree. Other-branch AI files remain `OTHER_BRANCH` until integrated.
