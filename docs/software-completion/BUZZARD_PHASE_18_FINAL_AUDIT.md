# Phase 18 closure — Marketing

**Phase:** 18, `marketing`, Pazarlama ve marka  
**Branch:** `cursor/phases-33-50-completion-c293`  
**PR:** https://github.com/Buzzard-de/Buzzard/pull/519 (open, not merged)  
**When:** 04.12.2026, 21:39 Avrupa/Berlin (20:39 UTC)  
**Batch 1:** `cb7dd7d2a5a120bfa71afa88256ba72c4057d250`  
**Batch 2:** verification only, same commit, no documentation commit  
**Status:** `SOFTWARE_PARTIAL`. Not `VERIFIED_COMPLETE`.

This is the Main Roadmap phase. It is not Product Intelligence Phase 18 and not the backup-lab Phase 18 in `server/lib/buzzardNative/thinking/phase18Run.js`.

The ledger row in `data/master/buzzard_ordered_phases.v1.json` was not edited. It still says `SOFTWARE_PARTIAL`, `percent` 32, `verifiedPercent` 32, `gatePercent` 100, `completeClaim` false.

## Software checks verified

`evaluatePhase18Marketing` in `server/lib/platform/phase18Marketing.js` was read during this closure. It loads `influencerIdentities.js` and `phaseGateFinalize.js`. It does not load `db.js`, `goLiveApproval`, `marketingCenter.js`, or `marketingLoyalty.js`.

| Check | Result in the source and in the passing tests |
|---|---|
| `MKT_BRAND` | Passes when `BRAND.disclosureRequired` is true. The brand object has that flag set. |
| `MKT_IDENTITIES` | Passes when there are at least two identities and every one has `synthetic: true` and `realPerson: false`. The file holds two: `bz_influencer_f` (Nova) and `bz_influencer_m` (Adler). Each disclosure says it is a generated brand figure and not a real person. |
| `MKT_CAMPAIGN_DRAFT` | A known identity returns status `DRAFT`, `publishAllowed` false, and `requiresHumanApproval` true. An unknown id returns `UNKNOWN_IDENTITY`. |
| `MKT_LIVE_ADS` | `ok: false`, status `BLOCKED_EXTERNAL`, note `Paid media accounts`. |

`publishCampaign` returns `ok: false`, `published: false`, `live: false`, and `PUBLISH_BLOCKED` on both branches, including when the caller passes `publishAllowed: true`. The function has no send, schedule, or network call. No campaign was sent, scheduled, or published in Batches 1, 2, or 3.

On the allowed path, `finalizePhase` excludes `MKT_LIVE_ADS` from the software denominator. The gate can therefore report a software score of 100 while `completeClaim` stays false and `live` stays false. That score is not the ledger’s verified percentage. The ledger note says `verifiedPercent` is an independent audit and a gate at 100% is not sufficient alone. This closure does not add the blocked ads check to the software score and does not raise 32.

The final report of 19 November 2026 still describes marketing automation as synthetic metadata. That description still fits: the phase holds a disclosure flag, two synthetic identities, and a draft that cannot publish.

## Paid advertising still blocked

`MKT_LIVE_ADS` is the only entry passed to `finalizePhase` as blocked-external. Task T-18.2 in `docs/software-completion/BUZZARD_PHASE_1_21_TASK_REGISTER.md` stays open. It is priority P3 and waits on ad accounts.

A future live campaign would need a human decision, a paid media account, and a separate approval to publish. This closure does not create an account, does not call an ads API, and does not treat the open task as a software pass.

`marketingCenter.js` and `marketingLoyalty.js` import `db.js` at load. They were not loaded. The marketing plugins that import them were not loaded.

## Tests

No test was re-run in this closure. The recorded results are:

**Batch 1**, 04.12.2026 21:32 Avrupa/Berlin. `npx vitest run server/__tests__/phase18MarketingSafety.test.mjs`  
Exit 0. 1 passed, 0 failed, 0 skipped.

That test checks disclosure, two synthetic identities, `UNKNOWN_IDENTITY`, a `DRAFT` that requires human approval, `PUBLISH_BLOCKED` even with `publishAllowed: true`, `MKT_LIVE_ADS` blocked, `completeClaim` false, and `live` false. `fetch` was not called. `db.js`, `goLiveApproval.js`, `marketingCenter.js`, and `marketingLoyalty.js` stayed out of the module cache.

**Batch 2**, same commit. `npx vitest run server/__tests__/phases6to21Gate.test.mjs -t "phase 18 software scope is 100%"`  
Exit 0. 1 passed, 0 failed, 15 skipped. The skipped tests are the other phases in that file. The Phase 18 case requires `evidence.ok`, `publishAllowed` false, `PUBLISH_BLOCKED`, `published` false, `UNKNOWN_IDENTITY`, `MKT_LIVE_ADS` in `blockedExternal`, `completeClaim` false, and `live` false.

**Batch 2 regression.** `npx vitest run server/__tests__/phase18MarketingSafety.test.mjs`  
Exit 0. 1 passed, 0 failed, 0 skipped.

`part6Foundation` was not run. `items131to167Storefront.test.mjs`, the whole `phaseSoftwareSide.test.mjs`, and `buzzardNativePhase18.test.mjs` were not run. No paid API, paid SaaS, or commercial service was called.

## Production safety

This closure hashed `server/data/buzzard.db` with the filesystem only. It did not import a database module.

SHA-256 before and after this documentation write: `111b338cbdf7b95b0fc388e34d477ec1fe98dc0e72fb09900c14228b2e6a05c8`. Size 1,753,088 bytes. Modification time 04.12.2026 20:58 Avrupa/Berlin. That is the same hash recorded after Batch 1 and confirmed again after Batch 2.

`BUZZARD_SALES_ENABLED` and `NEXT_PUBLIC_SALES_ENABLED` were unset. `isSalesEnabled()` in `server/lib/salesMode.js` returns false unless `BUZZARD_SALES_ENABLED` is `1`. That function was not called. No supplier, payment, tax, or advertising connection was activated.

## Why the phase stays partial

The software checks above are implemented and the listed tests passed. The phase stays `SOFTWARE_PARTIAL` at verified 32% because:

- `MKT_LIVE_ADS` is still an external paid-media account.
- `completeClaim` is false while that check is blocked.
- The independent ledger percentage was not increased, and the gate’s excluded ads check was not converted into a pass.
- The implementation is synthetic metadata and a publish lock. It is not a live advertising system.

## Acceptance

| Item | Result |
|---|---|
| 18.1 Publish lock and synthetic identities | Passed. `PUBLISH_BLOCKED` even with `publishAllowed: true`. Unknown id is `UNKNOWN_IDENTITY`. Catalog hash unchanged. |
| 18.2 Gate regression | Passed. Phase 18 case 1 passed, 15 skipped. Batch 1 file 1 passed. |
| 18.3 Ads lock | Passed as a lock. `ok: false`, `BLOCKED_EXTERNAL`. No campaign sent. |
| `completeClaim` | false |
| Ledger status | `SOFTWARE_PARTIAL`, verified 32 |
| Sales | disabled |
| Phase 19 | not started |

No application or test file was changed in this closure.
