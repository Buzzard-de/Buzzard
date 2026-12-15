# Pusat mimarisi

84 dosya. Hepsi mevcut dal HEAD `682e3a5c` dışında. Sayı sabit referanstır. Test çalıştırılmadı. Canlı değil.

## Çalışma zinciri

`server/lib/pusat/orchestrator.js` kuyruk, uzman dağıtımı, kimlik kaydı ve çoklu hafızayı require eder.

Blob `2e64d260e0f35e9a28341710972d44cba7872c8c`, dal `origin/cursor/phases-33-50-completion-c293`, 1026 satır.

- 4:const { createDurableTaskQueue } = require("./durableTaskQueue");
- 5:const { dispatch, AGENT_KINDS } = require("../buzzardNative/core/specialistDispatch");
- 6:const { verifyDispatch } = require("./dispatchVerify");
- 7:const { ids, getAgent } = require("../buzzardNative/core/identityRegistry");
- 8:const { canUse } = require("../buzzardNative/core/capabilityRegistry");
- 9:const { openDurableFile } = require("./durable");

## Görev kuyruğu

`durableTaskQueue.js` sqlite yükler ve guardian veritabanına yazmayı `assertNotGuardian` ile keser.

Blob `02fcb7c7cd0c373ae7bbdd62cc1679ef9bf3aaee`, dal `origin/cursor/phases-33-50-completion-c293`, 576 satır.

- 5:const crypto = require("crypto");
- 6:const fs = require("fs");
- 7:const path = require("path");
- 8:const { createRequire } = require("module");
- 9:const { resolveIdentity } = require("../buzzardNative/core/councilAliasMap");
- 10:const { check } = require("../buzzardNative/core/permissionEngine");

## İnsan onayı

`approval.js` onay kaydını okur ve süresi dolanı kapatır. `controlCenter` bağlıdır.

Blob `5f1a534df143583daef9e03b11022fa4b6233c67`, dal `origin/cursor/ai-automation-completion-c293`, 402 satır.

- 6:const { db } = require("../db");
- 7:const controlCenter = require("../controlCenter");
- 8:const { APPROVAL_STATUS, DEFAULT_APPROVAL_TTL_MS, RISK_LEVEL } = require("./constants");
- 9:const { hashInput, newId } = require("./hash");
- 11:function parseJson(val, fallback) {
- 20:function mapApproval(row) {

## Hafıza

`memory.js` kaydı doğrular ve role göre erişimi keser. Yasak anahtar listesi `BLOCKED_MEMORY_KEYS`.

Blob `5602d46d1ef49c91b6984c352455aec2c4f837fb`, dal `origin/cursor/phases-33-50-completion-c293`, 261 satır.

- 7:const { db } = require("../db");
- 8:const { MEMORY_KIND, BLOCKED_MEMORY_KEYS, DEFAULT_MEMORY_TTL_MS } = require("./constants");
- 9:const { newId } = require("./hash");
- 11:function parseJson(val, fallback) {
- 20:function containsBlockedKey(value, path = "") {
- 35:function validateRecord({ kind, subject, content, classification }) {

## Yaşam döngüsü ve ajanlar

`lifecycle.js` guardian, approval, agents ve `executeWithProvider` bağlar. `agents.js` fiyat, stok, ürün doğrulama, taksonomi, satış kilidi ve guardian require eder.

Blob `1b10ab8ce90c9afd93b684533dbb29b47ef06ad8`, dal `origin/cursor/ai-automation-completion-c293`, 382 satır.

- 5:const { db } = require("../db");
- 6:const controlCenter = require("../controlCenter");
- 7:const { executeWithProvider, getActiveProvider } = require("../aiProviders");
- 8:const { TASK_STATUS, AI_EMPLOYEE_STATUS } = require("../../core/constants");
- 9:const guardian = require("./guardian");
- 10:const approval = require("./approval");

Blob `6f1d3c0c96ac6703ffcb6932207ac180288bc2f1`, dal `origin/cursor/ai-automation-completion-c293`, 903 satır.

- 6:const { db } = require("../db");
- 7:const { AI_EMPLOYEE_STATUS } = require("../../core/constants");
- 8:const pricing = require("../pricing");
- 9:const stockEngine = require("../operations/stockEngine");
- 10:const productValidation = require("../pim/productValidation");
- 11:const taxonomy = require("../taxonomyUnification");

## Konsey

`council.js` paylaşım izni, yetki ve görev oluşturmayı tanımlar.

Blob `33f5394d13b89d4db27051969d37f2329bf93206`, dal `origin/cursor/phases-33-50-completion-c293`, 326 satır.

- 5:const crypto = require("crypto");
- 6:const { resolveIdentity, LEGACY_ALIAS_TO_NATIVE } = require("../buzzardNative/core/councilAliasMap");
- 213:function getMember(id) {
- 217:function resolveMember(id) {
- 251:function canShare({ fromId, toId, classification }) {
- 266:function hasPermission(memberId, permission) {

## Kapı

`liveCouncilGate.js` Pusat hafızasını, konseyi, `PRODUCTION_SAFETY_LOCK` ve egress politikasını aynı dosyada require eder.

Blob `a1e2cc972d46241a7417d89e2fa07c570bec9aa1`, dal `origin/cursor/phases-33-50-completion-c293`, 371 satır.

- 5:const crypto = require("crypto");
- 6:const { dispatch, AGENT_KINDS } = require("./specialistDispatch");
- 7:const { modelGate } = require("../thinking/modelGate");
- 8:const { createMemoryStore } = require("../../pusat/memory");
- 9:const { CLASSIFICATION, getMember } = require("../../pusat/council");
- 10:const { PRODUCTION_SAFETY_LOCK } = require("../../commerce/productionSafetyLock");

## Eksik bağ

Bu 84 dosya mevcut dalda yok. Bu yüzden Product, Order ve Inventory motorlarına bu dalda bağları yok. Bağın başka dalda çalıştığı test edilmedi. Satış kilidi bu turda açılmadı.
