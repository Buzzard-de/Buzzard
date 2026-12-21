# Pusat authentication and authorization — wave 3

Date: 21 December 2026, Europe/Berlin  
Group: G08  
Live: false  
Live identity: **EXTERNAL ACCESS REQUIRED**

## Previous gap

Wave 2 rejected a name string, but `verifySignedInSession` still trusted caller-supplied `authenticated` or `signedIn` flags. That is session spoofing, not authentication.

## What changed

Authentication and authorization are separate:

1. `authenticateSession` looks up `sessionId` in the isolated store `g08_sessions`.
2. Caller-supplied `authenticated` / `signedIn` flags are ignored.
3. A missing, expired, revoked, or mismatched session fails closed.
4. `authorizeApprover` then checks that the stored role is a human role and that the user is not an AI identity.
5. Approval also calls the Esat Bey human gate. `skipSecurity` is refused.

Local dry-run sessions can be issued only through `issueLocalDryRunSession`. That issuer is **not** a live identity provider. It exists so local tests can prove the server-side lookup. Every issued session stays `live: false` and reports `EXTERNAL ACCESS REQUIRED` for live identity.

No fake live login was added. No real identity backend was contacted.

## Human Approval Center

Pusat approval still goes through the existing Human Approval Center after the session gate. AI actors cannot approve. A requester cannot approve their own item. Commercial actions stay blocked while sales are closed.

## Tests

- Name string rejected
- Caller flags without a store record rejected as `SESSION_NOT_VERIFIED`
- AI session issue rejected
- Skip-security approval rejected
- Server-issued local session can complete a dry-run approval with `live: false`

Pusat final-wave: 8/8. TypeScript orchestrator final: 3/3.

## Remaining

Live signed-in human identity remains **EXTERNAL ACCESS REQUIRED**. Local dry-run approval is not production authentication. Pusat remains **NEEDS HUMAN APPROVAL** and **NOT LIVE**.
