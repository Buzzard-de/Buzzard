# Pusat and Esat Bey security verification

Date: 21 December 2026, Europe/Berlin  
Groups: G08, G09  
Live: NOT VERIFIED  
Live identity: EXTERNAL ACCESS REQUIRED

## Authentication vs authorization

On the coordinator:

- `authenticateSession` looks up `sessionId` in isolated `g08_sessions`
- caller `authenticated` / `signedIn` flags are ignored
- `authorizeApprover` separately checks human role and AI identity
- name strings fail
- user mismatch returns `SESSION_SPOOF_REJECTED`
- AI session issue is refused

Independent probe:

- forged session with flags: `ok: false`, `SESSION_NOT_VERIFIED`
- issued local session with `authenticated: false`: accepted as local dry-run, user `ops.lead.1`
- issued session remains `live: false`, `EXTERNAL ACCESS REQUIRED`

## Finding: overwritten failure reason

`authenticateSession` sets `reason` and then spreads `liveIdentityStatus()`. That object also has `reason: "NO_LIVE_IDENTITY_PROVIDER"`, so the session-specific reason is lost. Fail-closed behavior still holds. Audit text is less precise.

## Local dry-run issuer

`issueLocalDryRunSession` mints a local record for any non-AI human role string. It is not exposed on the G08 HTTP plugin, which serves status/report only. It is not a live identity provider. Anyone who can call the local function can mint a dry-run session. Production identity remains EXTERNAL ACCESS REQUIRED.

## Human Approval Center and Esat

Pusat `decideApproval` verifies the session, refuses skip-security, then calls Esat `requireHumanApproval`. AI actors cannot approve. Self-approval is denied.

## G09 independent audit

On the coordinator:

- spoofed flags: `spoofSuspected: true`, rejected
- skip-security: `SECURITY_CHECK_SKIPPED`
- local issued session: accepted only as dry-run
- AI actor: `AI_SELF_APPROVAL_DENIED`
- sanctions ordinary and claimed CLEAR both returned `UNKNOWN`, never `CLEAR`

On the G09 branch alone, loading `esatBeyController` fails because `sessionStore.js` is missing. G09 tests that passed did so on the coordinator, where G08 files exist.

## Audit leakage

Existing Esat tests redact `password` and `token`. Session audit returns `sessionId` after success. No password or live token was observed in the Wave-4 probes. Production log review was NOT RUN.

## Classification

Local dry-run session checks passed. This is not security verified for production and not live verified.
