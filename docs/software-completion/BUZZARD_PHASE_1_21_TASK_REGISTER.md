# Buzzard — Phase 1–21 remaining task register

**Checkpoint:** `9b86c1b7` on `cursor/save-full-worktree-c293`  
**PR:** #509, not merged  
**Audit:** 21.11.2026, 14:58 Avrupa/Berlin  
**Rule:** A task is remaining until a test on this commit, or a later commit, asserts the behavior. A gate that only checks `percentComplete === 100` does not close the task.

Priority: P0 blocks a true completion claim. P1 is a wrong or weak check. P2 is unfinished local work. P3 waits on an outside account and must stay locked.

## Verification gap (all phases)

| ID | Phase | Priority | Task | Depends on | Done when |
|----|------:|----------|------|------------|-----------|
| T-00 | 1–21 | P0 | Re-run the seven phase test files where `better-sqlite3` loads, with `BUZZARD_DB_PATH` on a temp file | Native module present; do not use `server/data/buzzard.db` | Vitest prints pass/fail for every `it`, and the log is stored next to the commit SHA |
| T-01 | 6–21 | P0 | Stop treating `percentComplete === 100` as the test | T-00 | `phases6to21Gate.test.mjs` asserts outcomes, and a forced-false live id is not counted as software success |

## Phase tasks

| ID | Phase | Priority | Task | Depends on | Done when |
|----|------:|----------|------|------------|-----------|
| T-1.1 | 1 | P0 | Prove protected JSON hashes from files that are actually in the review, or stop requiring files that Git does not contain | A published baseline | `checkProtectedDataIntegrity` passes on a clean checkout, or the check is limited to tracked files |
| T-1.2 | 1 | P1 | Confirm the running API, if any, loaded `jwtSecret.js` from `9b86c1b7` | Human window; do not restart ports in an audit | Process inventory shows the commit and a forged token with `DEV_ONLY_CHANGE_ME` is rejected |
| T-1.3 | 1 | P2 | Dev-list “not FAILED” is not a functional test of each item | T-00 | Each of the 51 items has its own assertion or is removed from the phase-1 gate |
| T-2.1 | 2 | P2 | L2 SEO copy is still out of scope and unfinished | Product copy | Hub and L2 pages show reviewed strings for each active locale, with a test that fails if a locale falls back silently |
| T-2.2 | 2 | P1 | Re-run category gate after T-00 | T-00 | Alias `automotive/brakes` → `automotive/bremssystem`, 50 L1, 330 L2 asserted directly |
| T-3.1 | 3 | P0 | One product writer | Catalog decision | Storefront, import, and admin read the same id from one module; the other writer is gone or delegates |
| T-3.2 | 3 | P1 | Dry import must fail when the record is invalid | T-3.1 | A missing EAN test expects rejection, not `ok !== false` |
| T-4.1 | 4 | P1 | Fix `SUP_SELECTION` operator precedence | None | Test fails when `picked.ok` is false even if a fallback object exists |
| T-4.2 | 4 | P3 | Live supplier HTTP | Contract, egress still DENY until approved | A named test double is replaced by a credentialed call only after an explicit flag; default stays `networkBlocked` |
| T-5.1 | 5 | P1 | Price rules on more than one sample SKU | Catalog fixture | Automotive 11%, default 7%, drinks 15%, €0.50 floor, and €0.10 undercut each have a failing-then-passing case |
| T-5.2 | 5 | P3 | Live price write | T-3.1 and sales still locked | No write path succeeds while `BUZZARD_SALES_ENABLED` is not fully armed |
| T-6.1 | 6 | P0 | One order writer | T-3.1 | `POST /api/orders`, `orderService`, and the orchestrator do not each create orders |
| T-6.2 | 6 | P1 | HTTP rehearsal tested by calling the route | T-00, isolated DB | Supertest receives 200 with `live: false` for a fixture SKU; string search is not the test |
| T-6.3 | 6 | P1 | `ORD_CANCEL_RULE` must not pass when there is no order id | T-6.2 | Missing id returns not ok |
| T-6.4 | 6 | P3 | Live supplier submit | T-4.2, sales locked | Submit returns disabled unless a human flag is on |
| T-7.1 | 7 | P1 | Keep capture and refund denied and test the denial by HTTP | T-00 | Sandbox auth has `captured: false`; capture endpoint returns the blocked code |
| T-7.2 | 7 | P3 | PSP capture and money refund | Provider account | Still impossible while sales flags are off; no task closes this by a mock |
| T-8.1 | 8 | P1 | Shipment check must not accept both `ok === true` and a human gate as equal | None | One expected code only |
| T-8.2 | 8 | P3 | Live carrier rates | Carrier account | `LOG_LIVE_RATES` stays false until credentials exist |
| T-9.1 | 9 | P2 | Textile recommendation covered by a fixture image, still not live | None | `liveVerified` stays false and the recommendation id is stable |
| T-9.2 | 9 | P3 | Live try-on model | Vendor and egress approval | Not started |
| T-10.1 | 10 | P0 | Registry check must fail on an empty connector list | None | `Array.isArray([])` is not success |
| T-10.2 | 10 | P0 | `validation != null` is not success | T-10.1 | Invalid GTIN is `ok: false` |
| T-10.3 | 10 | P3 | Live marketplace publish | OAuth apps | `publishAllowed` stays false |
| T-11.1 | 11 | P0 | Remove the check that phase 3’s own percent is 100 | T-3.1 | Phase 11 reads the single product store |
| T-11.2 | 11 | P1 | Publish gate must require `ok === true` | T-11.1 | Null validation fails |
| T-12.1 | 12 | P1 | Desk and inbound checks must not pass on any non-null object | None | Wrong intent fails; empty response fails |
| T-12.2 | 12 | P3 | Live mailbox | IMAP/SMTP account | Queue stays local |
| T-13.1 | 13 | P1 | Council check must be the 17 expected ids, not `length > 0` | None | Missing Sinan or Pusat fails |
| T-13.2 | 13 | P3 | Live voice | Telephony account | Stays blocked |
| T-14.1 | 14 | P1 | Specialist test must invoke one gated refund and expect denial | T-00 | Refund without approval is denied; count === 17 is not enough |
| T-14.2 | 14 | P3 | Live LLM council | Egress exception, still default DENY | No outbound call in the default test |
| T-15.1 | 15 | P1 | Device check must not require `completeClaim === false` as success | None | Unfinished claim does not pass the storefront phase |
| T-15.2 | 15 | P2 | Locale test fetches one page per locale | Storefront build | Missing key fails |
| T-15.3 | 15 | P3 | CDN warm | Hosting | Not a software pass |
| T-16.1 | 16 | P0 | Sanctions predicate `ok \|\| blocked === false \|\| status != null` must be replaced | None | A listed party is blocked; an unknown status is not a pass |
| T-16.2 | 16 | P1 | Elster dry check must require `filed === false` and `live === false` together | None | Either flag true fails the dry test |
| T-16.3 | 16 | P3 | Tax Connect filing | Tax authority | Stays disconnected |
| T-17.1 | 17 | P0 | Egress check must deny a forbidden host, not merely see two objects | None | `evaluateEgress` to a forbidden AI host returns denied |
| T-17.2 | 17 | P1 | Run `jwtSecretHardening`, session, and route-matrix tests on this commit | T-00 | Those files exist at `9b86c1b7`; they were not part of the 16-test run |
| T-17.3 | 17 | P2 | Live API reload | Human decision | Not done; do not restart 3000/3001 from an audit |
| T-18.1 | 18 | P1 | Campaign test must reject a publish attempt | None | `publishAllowed === false` is asserted on the service, not only the gate flag |
| T-18.2 | 18 | P3 | Paid ads | Ad accounts | Stays blocked |
| T-19.1 | 19 | P1 | Admin snapshot test must read the HTTP admin route as a non-admin and expect denial | T-17.2 | 401/403, then an admin sees `salesEnabled: false` |
| T-19.2 | 19 | P3 | Production BI | Warehouse | Not a local JSON pass |
| T-20.1 | 20 | P1 | Replace the 2,000-row sort with a stated budget on the real search function and a database fixture | T-00 | In-memory array sort is not the phase |
| T-20.2 | 20 | P3 | External load harness | Environment | Stays blocked until a harness exists |
| T-21.1 | 21 | P0 | Delete the `typeof auto === "boolean"` pass | None | `isEnabled()` false fails a check that claimed automation ran; a separate check asserts the flag’s real meaning |
| T-21.2 | 21 | P1 | Journey test asserts no payment capture and sales locked on the returned steps | T-6.1 | Step list is checked, not only `stepCount === expectedSteps` |
| T-21.3 | 21 | P3 | Production rehearsal | All P3 items above | `E2E_PRODUCTION_RUN` stays false |

## Counts

| | |
|--|--:|
| Open tasks | 48 (T-00, T-01, and T-1.1 through T-21.3) |
| P0 | 9 |
| P1 | 18 |
| P2 | 5 |
| P3 | 16 |
| Closed by this audit | 0 |

## Do not close these by the current tests

Phases 8, 9, 14, 18, and 20 passed `percentComplete === 100` on 21.11.2026. That does not close T-8.1, T-9.1, T-14.1, T-18.1, or T-20.1.

## Suggested order

1. T-00 and T-01.  
2. T-21.1, T-10.1, T-10.2, T-16.1, T-11.1.  
3. T-6.1 and T-3.1.  
4. T-17.1 and T-17.2.  
5. Leave every P3 item locked. Sales stays locked. Egress stays DENY. `productionReady` stays false. `live` stays false.
