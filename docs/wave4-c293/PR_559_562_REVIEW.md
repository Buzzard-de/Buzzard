# PR #559–#562 review

Date: 21 December 2026, Europe/Berlin  
Base for all four PRs: `cursor/g00-final-integration-c293` @ `d72cb5c6`  
GitHub mergeable: true / clean for all four.  
CI check runs: none.

Mergeable is not a safety finding.

## #559 G08 Pusat

- Head: `cursor/g08-pusat-wave3-c293` @ `905451d7`
- Files: 8, all G08 orchestrator/session files
- Overlap with #560/#561: none
- Scope: stop trusting caller session flags; add isolated session store; split authn/authz; Esat human gate; skip-security refuse
- Tests on coordinator: Pusat final 8/8, orchestrator final 3/3
- Security: caller flags no longer authenticate. Local dry-run issuer is not live identity
- Compatibility: TypeScript gate now delegates to JS store
- Independent merge risk: low for G08 itself
- CI: not run because the workflow does not target this base

## #560 G05 Supplier

- Head: `cursor/g05-supplier-wave3-c293` @ `f840786b`
- Files: 4, all G05 store/plugin/test files
- Overlap with #559/#561: none
- Scope: unify HTTP and TypeScript SQLite access
- Tests: G05 completion 19/19, final 12/12
- Security: XXE blocked, stock buy blocked, protected paths refused
- Compatibility: legacy `g05_http_*` tables kept
- Independent merge risk: low for G05 itself
- CI: not run

## #561 G09 Esat Bey

- Head: `cursor/g09-esat-wave3-c293` @ `7f7a0c38`
- Files: 3, all G09 security files
- Overlap with #559/#560: none
- Scope: `PUSAT_SESSION` audit
- Tests on coordinator: Esat completion 8/8, final 12/12
- Independent load on the G09 branch: **FAIL**. `require("./server/lib/security/esatBeyController")` throws `MODULE_NOT_FOUND` for `../pusat/sessionStore`
- G09 branch still has Wave-2 `sessionApproval.js`, which trusts caller `authenticated`/`signedIn` flags
- Merge order: #561 must not land without #559
- CI: not run

## #562 Coordinator

- Head: `cursor/g00-wave3-integration-c293` @ `514726c4`
- Files: 26, including the three group diffs plus plugin-binding audit and Wave-3 reports
- Contains G05, G08, and G09 together, so the G09 dependency is satisfied here
- Tests: final-wave 207/207 after a clean isolated rerun
- CI: not run
- This PR is the only Wave-3 head that currently holds a complete local session audit

## Ownership

No group PR edited another group's files. Coordinator-only files are plugin binding, integration test wiring, and reports.

## Recommendation

Do not merge. Review #562 as the integration candidate only after human approval. Do not merge #561 alone.
