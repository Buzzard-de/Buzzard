/**
 * Pusat ↔ council.js task bridge.
 * Council members cannot approve their own work. Shared-memory rules stay in council.canShare.
 */
const { AGENT_KINDS } = require("../buzzardNative/core/specialistDispatch");
const { resolveIdentity } = require("../buzzardNative/core/councilAliasMap");
const council = require("./council");

function councilMemberId(assigneeId) {
  const requested = String(assigneeId || "").trim();
  if (council.getMember(requested)) return requested;
  const resolved = council.resolveMember(requested);
  if (resolved.ok && resolved.aliasMember?.id) return resolved.aliasMember.id;
  if (resolved.ok && council.getMember(resolved.nativeId)) return resolved.nativeId;
  return null;
}

function authorizeCouncilTask({ fromId, assigneeId, classification = council.CLASSIFICATION.PUBLIC } = {}) {
  const memberId = councilMemberId(assigneeId);
  if (!memberId) return { ok: false, code: "COUNCIL_MEMBER_REQUIRED", assigneeId };
  if (!council.hasPermission(fromId, "task.create") && fromId !== "pusat") {
    return { ok: false, code: "PERMISSION_DENIED", fromId };
  }
  if (!council.canShare({ fromId, toId: memberId, classification }) && fromId !== "pusat") {
    return { ok: false, code: "SHARE_DENIED", fromId, assigneeId: memberId, classification };
  }
  return { ok: true, fromId, assigneeId: memberId, classification };
}

function dispatchAssignee(assigneeId) {
  const requested = String(assigneeId || "").trim();
  if (AGENT_KINDS[requested]) return requested;
  const resolved = resolveIdentity(requested);
  if (resolved.ok && AGENT_KINDS[resolved.nativeId]) return resolved.nativeId;
  return requested;
}

function isCouncilOnlyAssignee(assigneeId) {
  const dispatchId = dispatchAssignee(assigneeId);
  return Boolean(councilMemberId(assigneeId)) && !AGENT_KINDS[dispatchId];
}

function bindCouncilResult({ taskId, councilTaskId, assigneeId, result } = {}) {
  if (!taskId || !councilTaskId) return { ok: false, code: "TASK_ID_REQUIRED" };
  if (!result || result.taskId !== taskId || result.councilTaskId !== councilTaskId) {
    return { ok: false, code: "COUNCIL_RESULT_MISMATCH", taskId, councilTaskId };
  }
  if (assigneeId && result.assigneeId && result.assigneeId !== assigneeId) {
    return { ok: false, code: "COUNCIL_RESULT_MISMATCH", taskId, councilTaskId };
  }
  return {
    ok: true,
    taskId,
    councilTaskId,
    assigneeId: result.assigneeId || assigneeId || null,
    result,
  };
}

function councilCannotApprove(actorId) {
  const memberId = councilMemberId(actorId);
  if (!memberId) return { ok: true, councilActor: false };
  return { ok: false, code: "PERMISSION_DENIED", councilActor: true, actorId: memberId };
}

function readSharedForCouncil(memory, requesterId) {
  const memberId = councilMemberId(requesterId);
  if (!memberId) return { ok: false, code: "PERSONAL_MEMORY_DENIED", records: [] };
  if (!memory || typeof memory.readShared !== "function") return { ok: false, code: "MEMORY_WRITE_FAILED", records: [] };
  return { ok: true, records: memory.readShared(memberId), requesterId: memberId };
}

module.exports = {
  councilMemberId,
  authorizeCouncilTask,
  dispatchAssignee,
  isCouncilOnlyAssignee,
  bindCouncilResult,
  councilCannotApprove,
  readSharedForCouncil,
};
