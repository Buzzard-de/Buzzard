# Phase 31 final audit — 01 December 2026, 19:53 Europe/Berlin

Audit only. No sales activation, no supplier call, no order, no deploy, and no merge.

The per-item record is `01_ITEM_STATUS_237.json` and `02_ITEM_STATUS_237.md`. Titles are the established-scope titles. The original checklist titles remain UNKNOWN.

## 1. Baseline verification

| Check | Expected | Observed |
| --- | --- | --- |
| Branch | `cursor/237-morning-status-c293` | `cursor/237-morning-status-c293` |
| Commit before this report | `205accc592eeb809068cb61a242bf6a122da3b5a` | Matched |
| Working tree | Clean | Clean |
| PR #515 | Open, unmerged | Open, `mergedAt` null, head `205accc5` |
| Sales lock | Closed | `isSalesEnabled()` returned false with the variable unset and with the value `true` |

The baseline matched. Nothing was reset.

## 2. Status of all 237 items

Every item is in `02_ITEM_STATUS_237.md` with its title, status, evidence, path, gap, dependency and next action.

Phase 31 rule: a historical pass was not copied forward. An item stays VERIFIED only when this audit re-ran the cited local test and the assertions that match the item passed. A file, adapter or configuration by itself is not enough.

## 3. Reconciled totals

| Status | Count |
| --- | --- |
| VERIFIED | 39 |
| PARTIAL | 194 |
| NOT_IMPLEMENTED | 0 |
| EXTERNAL_DEPENDENCY | 1 |
| UNVERIFIED | 3 |
| Total | 237 |

39 + 194 + 0 + 1 + 3 = 237.

The 25 November record said 62 verified, 170 partial, 1 external and 4 unverified. That record is historical. This audit moved 23 of those 62 to PARTIAL because their checks were not re-run. Item 200 moved from UNVERIFIED to PARTIAL because the other-branch files were located and still not executed.

## 4. Verified items

5, 9, 11, 12, 13, 15, 16, 17, 21, 22, 23, 24, 25, 27, 28, 29, 31, 32, 40, 41, 42, 44, 51, 53, 56, 67, 68, 84, 89, 106, 111, 112, 169, 176, 183, 191, 192, 201 and 206.

These are local software locks and contracts: identity checks, guest checkout refusal, sales-child flags, health rate limit, route wrapping, Pusat approval refusal, PIM draft write, cart price snapshot, CSRF and CORS unit checks, and the production-startup refusals. They are not a production launch.

Item 13: fifteen production-startup refusals passed, including `BUZZARD_PAYMENT_LIVE=1` and `BUZZARD_PAYMENT_ENABLED=1` while sales are off. The development test in the same file failed. That failure is recorded below and is not item 13's acceptance test.

## 5. Partial items

194 items. The full gap for each one is in `02_ITEM_STATUS_237.md`.

The 23 items that lost a historical verified mark are 48, 57, 62, 65, 76, 87, 97, 136, 171, 172, 173, 178, 180, 187, 194, 202, 203, 204, 215, 223, 235, 236 and 237. Their earlier notes name a local command. Phase 31 did not run `next build`, `next lint`, `tsc --noEmit`, the restore dry run, or the Guardian secret checks.

Item 200 is partial. Commit `6e9d1926` on `origin/cursor/software-completion-local-c293` contains `testReliabilityOpsIntegritySoftware.test.mjs` and nine other `*IntegritySoftware.test.mjs` files. This HEAD contains none of them. They were listed and not executed. No merge was made.

Two approval stores remain separate: `core_approvals` and `orch_approvals`. Item 2 stays partial. Cookie flags in item 7 stay partial: the session token is not an HttpOnly cookie.

## 6. Not-implemented items

None. Every number has code, a partial test, an external block, or an explicit unverified gap. Cited `.ts` names for pages and menus exist as `.tsx` or `.json` files. That extension drift is a documentation gap, not a missing module.

## 7. External dependencies

| Item | Dependency | What this audit could see |
| --- | --- | --- |
| 88 | TecDoc account and catalogue licence | Adapter is a mock. `accountVerified` is false. No live call was made. |
| 220 | Render disk for this service | `render.yaml` names `/var/data`. That directory is not on this machine. The Render dashboard was not opened. |
| 221 | DNS account for `buzzard24.de` | Public resolver only. No zone login and no change. |
| 205 | A CI check on this head | GitHub returned no checks. |

Inter Cars, carrier accounts, marketplace accounts, payment providers and the other supplier portals were not opened. None of those is marked verified.

## 8. Unverified items

| Item | Title | Why it stays unverified |
| --- | --- | --- |
| 205 | Release quality | `gh pr checks 515` reported no checks. Commit status for `205accc5` is pending with zero statuses. Local tests are not a CI result. |
| 220 | Render persistence | No live disk observation for this HEAD. |
| 221 | DNS and access policy | Public records were read and not matched to an authorised policy. |

Public DNS read for `buzzard24.de`: nameservers `ns1022.ui-dns.com`, `ns1061.ui-dns.org`, `ns1112.ui-dns.de`, `ns1083.ui-dns.biz`. Address records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. No IPv6 record was returned. This audit did not change DNS.

## 9. Data and research audit

Recalculated from `data/research/` at this HEAD. Source pages were not fetched again.

| Figure | Recalculated |
| --- | --- |
| Schema | `buzzard.supplier-registry.research.v30` |
| Suppliers | 138, all ids unique |
| Brands | 51, all ids unique |
| Product rows | 113 |
| Rows with an article code | 85, no duplicate codes |
| Catalogue GTINs | 9, all unique, all GTIN-13 checksums valid |
| Rows with a source URL | 113 |
| Shop second level | 109 |
| Shop third level | 8 |
| `bz.37` candidates | 21, matching `independentCandidateCount` |
| Categories in the matrix | 50 |
| Categories with at least 3 candidates | 50 |
| Categories with at least 10 | 5 |
| Categories with exactly 2 | 0 |
| EU-27 cells | 1,350 |
| Not verified / partial / verified | 1,252 / 10 / 88 |
| Warehouse-verified cells | 0 |
| `LIVE_CONNECTION_VERIFIED` | 0 |
| Active master categories | 50 |
| Retired master codes | `bz.20`, `bz.25`, `bz.26` |

Fitment objects: 29 rows carry a same-page verified fitment (17 German, 1 Polish, 11 official). 84 rows have no fitment object. Those 84 are catalogue, brochure, registry or shop rows with a `verification` field. They are not model-linked OEM fitments. Phase 31 did not add or remove any of them.

Known unresolved conflicts were left unresolved: `TA32591`, `LVB25110`, `BSJ10391`, Steyr kits `73332257`, `73332259` and `73333906`, the Lindner floor-mat language split, `RE210857`, header rows `Z93078`, `H153329` and `H226351`, `KXE10424`, and Rostselmash `P788963`.

JSON files in `data/research/` parsed. No research file was edited.

## 10. Technical and security audit

Sales stay closed in this environment. `BUZZARD_SALES_ENABLED` and `BUZZARD_SALES_GATE_BYPASS` are unset.

`server/lib/salesMode.js` returns false unless `BUZZARD_SALES_ENABLED` is exactly `"1"`. A probe confirmed:

- unset: false
- value `true`: false
- value `"1"` without the bypass and without the P0 flags: false, because `evaluateSalesGate()` stays locked
- value `"1"` together with `BUZZARD_SALES_GATE_BYPASS=1`: true

The bypass can skip the P0 gate once sales are set to `"1"`. It does not open sales by itself. This audit did not set either variable in the environment and did not change the file.

`salesChildFlags.test.mjs` passed: payment and supplier order paths stay closed while the sales flag is off. `guestCheckoutFailClosed.test.mjs` passed. `productionStartup.test.mjs` refused payment-live and payment-enabled startup while sales are off.

TecDoc remains a mock. Inter Cars was not called. No customer order, stock purchase, supplier account, contract or deploy was made.

`idorGuard.test.mjs` and `jwtSecretHardening.test.mjs` passed. Those passes do not close items 3, 4, 7 or 10. Their gaps, including incomplete route coverage and the missing HttpOnly cookie, remain.

Customer-data, sanctions and full logging coverage were not re-audited beyond the items whose tests ran. Items 176, 183, 191 and 192 were re-verified locally. Items 235, 236 and 237 were not re-run.

## 11. Test execution

Executed in this audit:

| Run | Result |
| --- | --- |
| 21 cited Vitest files, including `productionStartup.test.mjs` | 89 passed, 1 failed |
| `guestCheckoutFailClosed`, `itemsFifthPass`, `rateLimitStore`, `idorGuard`, `jwtSecretHardening`, `phaseSoftwareSide` | 6 files, 39 passed |
| Sales-lock probe in Node | Four cases, as listed above |
| Research JSON, checksum, duplicate and matrix recount | Passed |
| Public DNS read | Completed, no change |

The failed test is `productionStartup.test.mjs`, "starts without secrets, seeds the demo accounts and warns about nothing fatal". It expected `access-control-allow-origin` to be the string `null` and received no header. Fifteen other tests in that file passed.

Not executed: `next build`, `next lint`, `tsc --noEmit`, Playwright, live smoke, `scripts/provider-diagnostics.mjs`, the full `vitest run`, and the integrity pack on commit `6e9d1926`.

Blocked by an external account: TecDoc, Render, the DNS provider, and CI for this head. No application-wide suite was reported as passed.

## 12. Remaining blockers

- Sales are locked. The bypass path exists and must stay unset.
- PR #515 has no CI result.
- Render disk for this HEAD was not observed.
- DNS policy was not confirmed against the account that owns the zone.
- TecDoc has no verified account.
- The other-branch integrity pack is not on this HEAD and was not run.
- 84 product rows have no fitment object.
- The unresolved OEM conflicts listed above remain open.
- HttpOnly session cookies and a single approval store are still open.
- One development CORS assertion fails.

## 13. Recommended next actions

1. Leave sales closed. Do not set `BUZZARD_SALES_ENABLED` or `BUZZARD_SALES_GATE_BYPASS`.
2. Leave PR #515 open until a real CI check exists for its head.
3. Re-run the 23 downgraded local checks before restoring their verified mark.
4. Read the Render disk and the DNS zone only from authorised accounts. Do not deploy or edit the zone as part of that reading.
5. Run the integrity pack from `6e9d1926` in a disposable worktree. Do not merge it blindly.
6. Keep TecDoc in mock mode.
7. Do not treat the 84 rows without a fitment object as model-linked OEM parts.
8. Fix or rewrite the failing development CORS assertion only after deciding whether development should emit that header. This audit did not change it.

## 14. PR #515

Open and unmerged. Head at the start of this audit: `205accc592eeb809068cb61a242bf6a122da3b5a`. This report is the only intended change. https://github.com/Buzzard-de/Buzzard/pull/515

## 15. Sales-lock status

Closed. `server/lib/salesMode.js` was not modified.

## 16. Overall assessment

Buzzard is not production-ready. Thirty-nine of 237 items were re-verified locally. One hundred ninety-four are partial. One depends on a TecDoc account. Three remain unverified: CI, the Render disk, and DNS policy. No live supplier connection is verified. Warehouse-verified EU cells are zero. The sales lock is closed.
