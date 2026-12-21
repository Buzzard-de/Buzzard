/**
 * TypeScript Pusat session gate.
 * Authentication looks up a server-side session record.
 * Caller-supplied authenticated/signedIn flags are ignored.
 * Live identity remains EXTERNAL ACCESS REQUIRED.
 */
import { createRequire } from "module";
import { isAiActor } from "./approvalIdentity";

const require = createRequire(import.meta.url);

export const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";

type SessionGate = {
  authenticateSession: (session: unknown) => Record<string, unknown>;
  authorizeApprover: (authenticated: Record<string, unknown>) => Record<string, unknown>;
  verifySignedInSession: (session: unknown) => Record<string, unknown>;
  verifySessionApprover: (input: Record<string, unknown>) => Record<string, unknown>;
  liveIdentityStatus: () => Record<string, unknown>;
};

function gate(): SessionGate {
  return require("../../server/lib/pusat/sessionApproval.js") as SessionGate;
}

export interface SignedInSession {
  sessionId?: string;
  token?: string;
  sid?: string;
  userId?: string;
  id?: string;
  role?: string;
  email?: string;
  name?: string;
  actorId?: string;
  authenticated?: boolean;
  signedIn?: boolean;
}

export function authenticateSession(session: unknown) {
  return gate().authenticateSession(session);
}

export function authorizeApprover(authenticated: Record<string, unknown>) {
  return gate().authorizeApprover(authenticated);
}

export function verifySignedInSession(session: unknown): {
  ok: boolean;
  code?: string;
  label?: string;
  reason?: string;
  sessionId?: string;
  userId?: string;
  role?: string;
} {
  return gate().verifySignedInSession(session) as {
    ok: boolean;
    code?: string;
    label?: string;
    reason?: string;
    sessionId?: string;
    userId?: string;
    role?: string;
  };
}

export function verifySessionApprover(input: {
  session?: unknown;
  actorId?: string;
  humanActorId?: string;
  requestedBy?: string;
}): {
  ok: boolean;
  code?: string;
  label?: string;
  actorId?: string;
  humanActorId?: string;
  sessionId?: string;
} {
  if (isAiActor(input.actorId) || isAiActor(input.humanActorId)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  return gate().verifySessionApprover(input) as {
    ok: boolean;
    code?: string;
    label?: string;
    actorId?: string;
    humanActorId?: string;
    sessionId?: string;
  };
}

export function liveIdentityStatus() {
  return gate().liveIdentityStatus();
}
