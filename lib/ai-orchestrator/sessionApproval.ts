/**
 * Wave-2 session gate for TypeScript orchestrator approvals.
 * A name string is not a signed-in session. AI actors cannot approve.
 */
import { isAiActor } from "./approvalIdentity";

export const NEEDS_HUMAN_APPROVAL = "NEEDS HUMAN APPROVAL";

const HUMAN_ROLES = new Set(["human", "operator", "admin", "administrator"]);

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

export function verifySignedInSession(session: unknown): {
  ok: boolean;
  code?: string;
  label?: string;
  reason?: string;
  sessionId?: string;
  userId?: string;
  role?: string;
} {
  if (typeof session === "string") {
    return { ok: false, code: NEEDS_HUMAN_APPROVAL, label: NEEDS_HUMAN_APPROVAL, reason: "NAME_STRING_IS_NOT_A_SESSION" };
  }
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    return { ok: false, code: NEEDS_HUMAN_APPROVAL, label: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" };
  }
  const row = session as SignedInSession;
  const sessionId = String(row.sessionId || row.token || row.sid || "").trim();
  const userId = String(row.userId || row.id || "").trim();
  const authenticated = row.authenticated === true || row.signedIn === true;
  if (!sessionId || !userId || !authenticated) {
    return { ok: false, code: NEEDS_HUMAN_APPROVAL, label: NEEDS_HUMAN_APPROVAL, reason: "SESSION_AUTH_ABSENT" };
  }
  if (isAiActor(userId) || isAiActor(row.email) || isAiActor(row.name) || isAiActor(row.actorId) || isAiActor(row.role)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "AI_ACTOR" };
  }
  const role = String(row.role || "human").trim().toLowerCase();
  if (!HUMAN_ROLES.has(role)) {
    return { ok: false, code: "PERMISSION_DENIED", label: NEEDS_HUMAN_APPROVAL, reason: "HUMAN_ROLE_REQUIRED" };
  }
  return { ok: true, sessionId, userId, role };
}

export function verifySessionApprover(input: {
  session?: unknown;
  actorId?: string;
  humanActorId?: string;
  requestedBy?: string;
}): { ok: boolean; code?: string; label?: string; actorId?: string; humanActorId?: string; sessionId?: string } {
  if (isAiActor(input.actorId) || isAiActor(input.humanActorId)) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  const verified = verifySignedInSession(input.session);
  if (!verified.ok) return verified;
  const requester = String(input.requestedBy || "").trim();
  if (requester && verified.userId === requester) {
    return { ok: false, code: "AI_SELF_APPROVAL_DENIED", label: NEEDS_HUMAN_APPROVAL };
  }
  return {
    ok: true,
    actorId: "human",
    humanActorId: verified.userId,
    sessionId: verified.sessionId,
  };
}
