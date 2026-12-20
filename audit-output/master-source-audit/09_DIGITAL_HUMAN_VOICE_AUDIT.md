# 09 Digital Human and Voice Audit

Reference: `b698fd6b4dc996ae5da8d631ae7bc54e7d52cfb3`
Pusat worktree: `76c3d80373b93af45cd3fdf77642afae0372c5d6`
Workspace: council media absent

Sinan Bey voice file `public/council/sinan-bey-official-voice-v1.m4a` belongs to Sinan Bey only. It is not counted for Amelia, Adrian, Mira, or Leon.

No `.onnx`, `.vrm`, or `.gltf` file was found on the Pusat worktree, workspace, or reference worktree.

## Shared runtime files

| Asset | Pusat worktree | Workspace | Reference |
|---|---|---|---|
| `server/lib/voice/meshAvatar.js` | Present | Absent | Present |
| `server/lib/voice/skinnedAvatar.js` | Present | Absent | Present |
| `server/lib/voice/memberAssets.js` | Present | Absent | Present |
| `server/lib/voice/rtcMedia.js` | Present | Present | Present |
| `server/lib/voice/personalVoice.js` | Absent | Absent | Present |
| `server/lib/voice/naturalSpeech.js` | Absent | Absent | Present |
| `server/lib/voice/openaiRealtime.js` | Absent | Absent | Present |
| `server/lib/voice/signaling.js` | Absent | Absent | Present |
| `server/lib/buzzardNative/speech/ttsGate.js` | Present | Absent | Present |
| `server/lib/buzzardNative/hearing/sttGate.js` | Present | Absent | Present |
| `server/lib/buzzardNative/engines/digitalBodySession.js` | Present | Absent | Present |
| `digitalHumanAdapter.js` / `digitalBody.js` / `digitalHumanCapabilities.js` | Absent | Absent | Present |
| TURN/STUN config | Not found as a dedicated configured service | Same | Same |

`memberAssets.js` marks a missing personal voice or avatar as `BLOCKED_ASSET`. Shared voice name `tr_TR-antalia-medium.onnx` is recorded, and the file is absent.

## Amelia

| Item | Status |
|---|---|
| Identity profile | Present in `identityRegistry.js`, voice and avatar `NOT_CONFIGURED` |
| Character memory namespace | `memory/amelia/` declared, runtime memory not verified |
| Portrait | Absent |
| 3D model / GLB / GLTF / VRM | Absent |
| ONNX | Absent |
| Voice reference | Absent |
| TTS / STT | Gates exist; personal assets blocked |
| Lip sync / face animation | Not evidenced by character assets |
| Realtime image / WebRTC | `rtcMedia.js` exists; character session not verified |
| TURN / STUN | Not configured in inspected files |
| Character session | Code path exists in `digitalBodySession.js`; no Amelia assets |
| Permissions | Registry capability profile `amelia` |
| Classification | BLOCKED |

## Adrian

Same asset absence as Amelia. Identity profile present, voice and avatar `NOT_CONFIGURED`. Classification: BLOCKED.

## Mira

Same asset absence as Amelia. Identity profile present, voice and avatar `NOT_CONFIGURED`. Classification: BLOCKED.

## Leon

Same asset absence as Amelia. Identity profile present, voice and avatar `NOT_CONFIGURED`. Classification: BLOCKED.

## Comparison assets that are not these four characters

| Asset | Status |
|---|---|
| Pusat portrait, body, teeth images | Present on Pusat worktree and reference |
| `data/models/avatars/pusat.glb` | Present on Pusat worktree and reference, 5925300 bytes |
| `public/council/pusat-office/room.glb` | Present |
| Pusat office `desk.png` and `sheet.png` | Missing on Pusat worktree, present on reference |
| Sinan portrait | Present |
| Sinan official m4a | Present, Sinan only |

## Missing media count

For Amelia, Adrian, Mira, and Leon, each lacks portrait, body, GLB/GLTF, VRM, ONNX, and personal voice. That is 4 characters times 6 asset classes = 24 missing character assets. Shared ONNX and VRM/GLTF for those characters are included in that count. Pusat office desk and sheet images are 2 additional missing media files.

Digital human for the four named characters is BLOCKED.
