/**
 * G05 TypeScript adapter for Pusat session approval.
 * Delegates to the local JS gate, which binds to the G08 session contract
 * only when that contract exists at runtime. This file is not the G08
 * canonical sessionApproval.ts and does not open a session store.
 * Caller authenticated/signedIn flags are ignored. Missing G08 contract
 * fails closed with G08_SESSION_CONTRACT_REQUIRED.
 */
import { createRequire } from "module";
import { isAiActor } from "./approvalIdentity";

const requireJs = createRequire(import.meta.url);

export const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";
export const G08_SESSION_CONTRACT_REQUIRED = "G08_SESSION_CONTRACT_REQUIRED";

type SessionGate = {
  authenticateSession: (session: unknown) => Record<string, unknown>;
  authorizeApprover: (authenticated: Record<string, unknown>) => Record<string, unknown>;
  verifySignedInSession: (session: unknown) => Record<string, unknown>;
  verifySessionApprover: (input: Record<string, unknown>) => Record<string, unknown>;
  liveIdentityStatus: () => Record<string, unknown>;
  g08ContractPresent?: () => boolean;
};

function closedGate(reason = G08_SESSION_CONTRACT_REQUIRED): Record<string, unknown> {
  return {
    ok: false,
    authenticated: false,
    authorized: false,
    code: G08_SESSION_CONTRACT_REQUIRED,
    label: NEEDS_HUMAN_APPROVAL,
    reason,
    live: false,
    dryRun: true,
    liveIdentity: false,
    accessStatus: "EXTERNAL ACCESS REQUIRED",
  };
}

function loadGate(): SessionGate | null {
  try {
    const loaded = requireJs("../../server/lib/pusat/sessionApproval.js") as SessionGate;
    if (
      loaded &&
      typeof loaded.authenticateSession === "function" &&
      typeof loaded.authorizeApprover === "function" &&
      typeof loaded.verifySignedInSession === "function" &&
      typeof loaded.verifySessionApprover === "function"
    ) {
      return loaded;
    }
  } catch {
    return null;
  }
  return null;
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
  const gate = loadGate();
  if (!gate) return closedGate();
  return gate.authenticateSession(session);
}

export function authorizeApprover(authenticated: Record<string, unknown>) {
  const gate = loadGate();
  if (!gate) return closedGate();
  return gate.authorizeApprover(authenticated);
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
  const gate = loadGate();
  if (!gate) {
    return closedGate() as {
      ok: boolean;
      code?: string;
      label?: string;
      reason?: string;
    };
  }
  return gate.verifySignedInSession(session) as {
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
  const gate = loadGate();
  if (!gate) {
    return {
      ok: false,
      code: G08_SESSION_CONTRACT_REQUIRED,
      label: NEEDS_HUMAN_APPROVAL,
    };
  }
  return gate.verifySessionApprover(input) as {
    ok: boolean;
    code?: string;
    label?: string;
    actorId?: string;
    humanActorId?: string;
    sessionId?: string;
  };
}

export function liveIdentityStatus() {
  const gate = loadGate();
  if (!gate) {
    return {
      live: false,
      liveIdentity: false,
      identityProvider: "NONE",
      accessStatus: "EXTERNAL ACCESS REQUIRED",
      reason: "NO_LIVE_IDENTITY_PROVIDER",
    };
  }
  return gate.liveIdentityStatus();
}

export function g08ContractPresent() {
  const gate = loadGate();
  return Boolean(gate && typeof gate.g08ContractPresent === "function" && gate.g08ContractPresent());
}
