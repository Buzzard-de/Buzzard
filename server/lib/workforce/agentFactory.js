"use strict";

const crypto = require("crypto");
const { FORBIDDEN_GRANTS } = require("./contract");

const forbidden = new Set(FORBIDDEN_GRANTS);

function createAgentFactory({ security, maxDefined = 500, maxConcurrent = 6 }) {
  const agents = [];

  function create(caller, spec) {
    const auth = security.authorize(caller, "agent.create");
    if (!auth.ok) return auth;
    const permissions = spec.permissions || [];
    if (permissions.some((permission) => forbidden.has(permission))) {
      return { ok: false, code: "GRANT_FORBIDDEN" };
    }
    if (agents.length >= maxDefined) return { ok: false, code: "DEFINED_LIMIT" };
    const agent = {
      id: spec.id || `agt_${crypto.randomBytes(4).toString("hex")}`,
      specialty: spec.specialty,
      department: spec.department,
      permissions,
      scopes: spec.scopes || [],
      active: spec.active !== false,
      temporary: Boolean(spec.temporary),
      expiresAt: spec.expiresAt || null,
      version: spec.version || 1,
      replacedBy: null,
      performance: { completed: 0, failed: 0 },
    };
    const registered = security.registerIdentity(agent);
    if (!registered.ok) return registered;
    agents.push(agent);
    return { ok: true, agent };
  }

  function usable(agent, now) {
    if (!agent.active) return false;
    if (security.isDisabled(agent.id)) return false;
    if (agent.temporary && agent.expiresAt && agent.expiresAt <= now) return false;
    return true;
  }

  function list({ specialty, activeOnly = false, now = Date.now() } = {}) {
    return agents.filter((agent) => {
      if (specialty && agent.specialty !== specialty) return false;
      if (activeOnly && !usable(agent, now)) return false;
      return true;
    });
  }

  function pick(specialty, { exclude = [], now = Date.now() } = {}) {
    const candidates = list({ specialty, activeOnly: true, now })
      .filter((agent) => !exclude.includes(agent.id))
      .sort((a, b) => a.performance.completed + a.performance.failed - (b.performance.completed + b.performance.failed));
    return candidates[0] || null;
  }

  function setActive(caller, agentId, active) {
    const auth = security.authorize(caller, "agent.disable");
    if (!auth.ok) return auth;
    const agent = agents.find((item) => item.id === agentId);
    if (!agent) return { ok: false, code: "UNKNOWN_AGENT" };
    agent.active = Boolean(active);
    const identity = active ? security.enable(caller, agentId) : security.disable(caller, agentId, "DISABLE");
    if (!identity.ok) return identity;
    return { ok: true, agent };
  }

  function replace(caller, agentId, spec) {
    const current = agents.find((item) => item.id === agentId);
    if (!current) return { ok: false, code: "UNKNOWN_AGENT" };
    const created = create(caller, {
      ...spec,
      specialty: spec.specialty || current.specialty,
      department: spec.department || current.department,
      permissions: spec.permissions || current.permissions,
      scopes: spec.scopes || current.scopes,
      version: current.version + 1,
    });
    if (!created.ok) return created;
    current.active = false;
    current.replacedBy = created.agent.id;
    security.disable(caller, current.id, "REPLACED");
    return { ok: true, previous: current, agent: created.agent };
  }

  function recordResult(agentId, outcome) {
    const agent = agents.find((item) => item.id === agentId);
    if (!agent) return { ok: false, code: "UNKNOWN_AGENT" };
    if (outcome === "completed") agent.performance.completed += 1;
    if (outcome === "failed") agent.performance.failed += 1;
    return { ok: true, performance: agent.performance };
  }

  function planConcurrency(requested = 1) {
    const available = list({ activeOnly: true }).length;
    const wanted = Math.max(1, Number(requested) || 1);
    return Math.min(wanted, maxConcurrent, available || wanted);
  }

  return {
    create,
    list,
    pick,
    setActive,
    replace,
    recordResult,
    planConcurrency,
    maxDefined,
    maxConcurrent,
    definedCount: () => agents.length,
  };
}

module.exports = { createAgentFactory };
