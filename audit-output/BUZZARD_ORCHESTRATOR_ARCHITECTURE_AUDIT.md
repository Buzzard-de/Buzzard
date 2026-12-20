# Orchestrator mimarisi

248 dosya. Ölçüt: yolda `buzzardNative` veya `/orchestrator`. Mevcut dal HEAD'de yok. Test çalıştırılmadı.

## Görev dağıtımı

`server/lib/orchestrator/core.js` niyeti sınıflar, insan devrini sorar, ajanı seçer, aracı doğrular ve prompt enjeksiyonunu tarar.

Blob `6eb22677184ae254edee39dfe9dcf15ab319f63e`, dal `origin/cursor/ai-orchestrator-max-c293`, 542 satır.

- 1:const crypto = require("crypto");
- 2:const { getFlags } = require("./flags");
- 3:const { CHANNELS, REQUEST_STATE, INTENTS, RISK, CONVERSATION_STATUS } = require("./constants");
- 4:const { classifyIntent, requiresHumanHandoff } = require("./intentEngine");
- 5:const { routeAgent } = require("./agentRegistry");
- 6:const { toolsForIntent, validateToolInput } = require("./toolRegistry");

## Kimlik

`identityRegistry.js` ajan kimliğini, sesi ve avatarı tanımlar. `getAgent`, `registerAgent`.

Blob `0471f27aff21e4b9d7a911c7b763137e173998d5`, dal `origin/cursor/phases-33-50-completion-c293`, 458 satır.

- 4:const fs = require("fs");
- 5:const path = require("path");
- 6:const { OFFICIAL_DISPLAY_NAMES, resolveIdentity } = require("./councilAliasMap");
- 12:function voice(id, extra) {
- 22:function avatar(id, extra) {
- 381:function getAgent(id) {

## Pusat ile kesişme

`liveCouncilGate.js` hem native dağıtımı hem `server/lib/pusat/memory` ve `server/lib/pusat/council` dosyalarını require eder. Bu, iki ağacın tek kapıda birleştiğini gösterir. Birleşmenin çalıştığı doğrulanmadı.

## Hafıza, kuyruk, onay

Orchestrator kümesinde isim taraması: memory 25 dosya, human 15, approval 8, classify 6, idempotency 4, lifecycle 3, queue 2, sqlite 1. İsim geçmesi, o dosyanın o işi yaptığı anlamına gelmez. Çekirdek require satırları yukarıdadır.

## Eksik bağ

248 dosya bu dalda yok. API'nin bu kodu çağırdığı bu dalda görülmez. Harici model çağrısı `executeWithProvider` ve `modelGate` isimleriyle tanımlı; canlı sağlayıcı bu turda açılmadı.
