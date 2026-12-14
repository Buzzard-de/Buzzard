"use strict";

const { chain, evaluate } = require("./translation/quality");
const path = require("path");
const { createOrchestratedChain, scanDepartmentGaps } = require("./departments/orchestratedChain");
const { createArmyDesk } = require("./armies");

function createCommandCenter({ security, queue, factory, departments, approval, languages, reviewQueues, registry, memory }) {
  const log = [];
  const orchestrated = createOrchestratedChain({ security, queue, factory, memory });
  const armies = createArmyDesk({ security, queue, factory, memory, root: path.resolve(__dirname, "../../..") });

  function note(event) {
    log.push({ at: new Date().toISOString(), ...event });
  }

  function submit(caller, input) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return auth;
    const screen = security.screen(input.payload?.text, caller);
    if (!screen.safe) return { ok: false, code: screen.code };
    const intent = security.intent(input.payload?.text);
    if (!intent.ok) return intent;
    const department = departments.get(input.department);
    if (!department) return { ok: false, code: "UNKNOWN_DEPARTMENT" };
    const slots = factory.planConcurrency(input.requestedAgents || 1);
    const assignee = factory.pick(department.specialty);
    const queued = queue.enqueue({
      kind: input.kind || department.id,
      department: department.id,
      specialty: department.specialty,
      assignee: assignee ? assignee.id : null,
      payload: input.payload || {},
      ownedFiles: input.ownedFiles || [],
      dependsOn: input.dependsOn || [],
      idempotencyKey: input.idempotencyKey,
    });
    note({ type: "TASK_ROUTED", taskId: queued.task.id, department: department.id, executedByCommander: false, slots });
    return { ok: true, executedByCommander: false, slots, ...queued };
  }

  function work(agent, adapter) {
    const auth = security.authorize(agent, "task.execute");
    if (!auth.ok) return auth;
    if (security.isDisabled(agent.id)) return { ok: false, code: "AGENT_DISABLED" };
    const leased = queue.lease({ agentId: agent.id });
    if (!leased.ok) return leased;
    const result = departments.handle(leased.task.department, leased.task, adapter);
    const terminal = result.executed === true || result.performed === true || result.code === "DEPARTMENT_PROFILE_ONLY";
    const settled = terminal
      ? queue.complete(agent.id, leased.task.id, result)
      : queue.fail(agent.id, leased.task.id, result.code);
    factory.recordResult(agent.id, terminal ? "completed" : "failed");
    if (!terminal && settled.task?.state === "FAILED" && registry) {
      registry.record({
        team: leased.task.department || "queue",
        task: `attempts-exhausted:${leased.task.id}`,
        status: "failed",
        code: result.code,
      });
    }
    note({ type: "TASK_FINISHED", taskId: leased.task.id, agent: agent.id, code: result.code });
    return { ok: settled.ok, task: leased.task, result, executedByCommander: false, attempts: settled.task?.attempts };
  }

  function handoff(caller, { taskId, department, payload } = {}) {
    const source = queue.get(taskId);
    if (!source) return { ok: false, code: "UNKNOWN_TASK" };
    if (source.state !== "COMPLETED") return { ok: false, code: "SOURCE_NOT_COMPLETE" };
    return submit(caller, {
      department,
      payload: payload || { from: taskId },
      dependsOn: [taskId],
    });
  }

  function propose(caller, input = {}) {
    const auth = security.authorize(caller, "translation.propose");
    if (!auth.ok) return auth;
    const screen = security.screen(input.sourceText, caller);
    if (!screen.safe) return { ok: false, code: screen.code, catalogWrite: false };
    const candidate = input.candidate;
    if (!candidate || candidate.performed !== true || !candidate.text) {
      return { ok: false, code: candidate?.code || "TRANSLATION_NOT_PERFORMED", catalogWrite: false, text: null };
    }
    const localeCheck = languages ? languages.inspect(input.locale, { text: candidate.text, region: input.region || null }) : null;
    if (localeCheck && !localeCheck.ok) return { ...localeCheck, catalogWrite: false };
    let requiredTerms = input.requiredTerms || [];
    if (!requiredTerms.length && input.useGlossary && memory) {
      const glossary = memory.read(caller, { scope: "translation.glossary", key: input.locale });
      if (glossary.ok && Array.isArray(glossary.entry.value)) requiredTerms = glossary.entry.value;
    }
    const quality = evaluate({
      producerId: input.producerId || caller.id,
      sourceText: input.sourceText || "",
      candidate,
      locale: input.locale,
      categoryId: input.categoryId,
      categoryTerms: input.categoryTerms || [],
      requiredTerms,
      backTranslation: input.backTranslation || null,
      region: input.region || null,
    });
    if (reviewQueues) reviewQueues.accept(quality);
    const submitted = approval.submit({
      categoryId: input.categoryId || null,
      locale: input.locale || null,
      previousText: input.previousText || "",
      nextText: candidate.text,
      sourceText: input.sourceText || "",
      quality,
      agentReviews: quality.reviews || [],
      origin: "PROPOSAL",
    });
    if (registry) {
      registry.record({
        team: "quality",
        task: `propose:${input.locale || "unknown"}`,
        status: "done",
        code: quality.status,
      });
    }
    return { ok: true, quality, localeCheck, approval: submitted.item, catalogWrite: false };
  }

  function reassign(caller, taskId) {
    const auth = security.authorize(caller, "task.assign");
    if (!auth.ok) return auth;
    const task = queue.get(taskId);
    if (!task) return { ok: false, code: "UNKNOWN_TASK" };
    const next = factory.pick(task.specialty, { exclude: [task.assignee, task.leaseOwner].filter(Boolean) });
    if (!next) return { ok: false, code: "NO_REPLACEMENT" };
    const moved = queue.reassign(taskId, next.id);
    note({ type: "TASK_REASSIGNED", taskId, agent: next.id });
    return moved;
  }

  function audit(caller, { producerId, candidate, locale, reviews, categoryId, previousText }) {
    const auth = security.authorize(caller, "security.audit");
    if (!auth.ok) return auth;
    const quality = chain({ producerId, candidate, locale, reviews });
    const item = approval.submit({
      categoryId,
      locale,
      previousText: previousText || "",
      nextText: candidate?.text || "",
      quality,
      agentReviews: reviews || [],
    });
    note({ type: "AUDIT_SENT_TO_HUMAN", itemId: item.item.id, status: quality.status });
    return { ok: true, quality, approval: item.item, executedByCommander: false };
  }

  function compare(left, right) {
    const same = left?.text && left.text === right?.text;
    return {
      agreement: Boolean(same),
      status: same ? "HUMAN_APPROVAL_REQUIRED" : "EXPERT_REVIEW",
      catalogWrite: false,
      agentConsensusIsHumanApproval: false,
    };
  }

  function runChain(caller, input) {
    const result = orchestrated.run(caller, input);
    note({ type: "CHAIN_FINISHED", code: result.code });
    return result;
  }

  function continueArmies(caller, input) {
    const result = armies.continueCampaign(caller, input);
    note({ type: "ARMY_CONTINUED", code: result.code, created: Array.isArray(result.created) ? result.created.length : 0 });
    return result;
  }

  function advanceArmies(caller, input) {
    const result = armies.advance(caller, input);
    note({ type: "ARMY_ADVANCED", code: result.code, created: Array.isArray(result.created) ? result.created.length : 0 });
    return result;
  }

  function runArmies(caller, input) {
    const result = armies.run(caller, input);
    note({
      type: "ARMY_REPORT",
      completed: Array.isArray(result.completed) ? result.completed.length : 0,
      expert: Array.isArray(result.expert) ? result.expert.length : 0,
      peak: result.peakConcurrent || 0,
    });
    return result;
  }

  function scanGaps(caller, gaps) {
    const result = scanDepartmentGaps({ security, queue }, caller, gaps);
    note({ type: "GAPS_SCANNED", created: result.created ? result.created.length : 0 });
    return result;
  }

  return { submit, work, reassign, handoff, propose, audit, compare, runChain, runArmies, advanceArmies, continueArmies, scanGaps, log };
}

module.exports = { createCommandCenter };
