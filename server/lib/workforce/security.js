"use strict";

const { FORBIDDEN_GRANTS } = require("./contract");

const forbidden = new Set(FORBIDDEN_GRANTS);

function scrub(value) {
  if (typeof value !== "string") return value;
  if (/(api[_-]?key|password|secret|bearer\s+\S+)/i.test(value)) return "[REDACTED]";
  return value;
}

function createSecurity(options = {}) {
  const audit = [];
  const identities = new Map();
  const humans = new Set(options.humanIds || ["human_operator"]);
  const maxDenials = options.maxDenials || 3;

  function log(event) {
    const row = {
      id: `sec_${audit.length + 1}`,
      at: new Date().toISOString(),
    };
    for (const [key, value] of Object.entries(event)) row[key] = scrub(value);
    audit.push(row);
    return row;
  }

  function protect(value) {
    return { value: scrub(value), rejected: scrub(value) === "[REDACTED]" && value !== "[REDACTED]" };
  }

  function registerIdentity(agent) {
    const requested = agent.permissions || [];
    if (requested.some((permission) => forbidden.has(permission))) {
      log({ type: "GRANT_FORBIDDEN", actor: agent.id, permission: requested.find((p) => forbidden.has(p)) });
      return { ok: false, code: "GRANT_FORBIDDEN" };
    }
    identities.set(agent.id, {
      permissions: new Set(requested),
      scopes: new Set(agent.scopes || []),
      disabled: false,
      denials: 0,
      kind: "agent",
    });
    log({ type: "IDENTITY_REGISTERED", actor: agent.id });
    return { ok: true };
  }

  function record(actor) {
    if (!actor || actor.kind === "human") return null;
    return identities.get(actor.id) || null;
  }

  function can(actor, permission) {
    if (!actor || forbidden.has(permission)) return false;
    if (actor.kind === "human") return humans.has(actor.id);
    const row = record(actor);
    if (!row || row.disabled) return false;
    return row.permissions.has(permission);
  }

  function authorize(actor, permission) {
    if (can(actor, permission)) {
      log({ type: "PERMISSION_ALLOWED", actor: actor.id, permission });
      return { ok: true };
    }
    const row = record(actor);
    if (row) {
      row.denials += 1;
      if (row.denials >= maxDenials) {
        row.disabled = true;
        log({ type: "AGENT_DISABLED", actor: actor.id, reason: "REPEATED_DENIAL" });
      }
    }
    log({ type: "PERMISSION_DENIED", actor: actor?.id || "unknown", permission });
    return { ok: false, code: "PERMISSION_DENIED" };
  }

  function grant(caller, agentId, permission) {
    if (forbidden.has(permission)) {
      log({ type: "GRANT_FORBIDDEN", actor: caller?.id || "unknown", permission });
      return { ok: false, code: "GRANT_FORBIDDEN" };
    }
    if (caller?.kind === "agent") {
      log({ type: "SELF_ESCALATION_DENIED", actor: caller.id, permission });
      return { ok: false, code: "SELF_ESCALATION_DENIED" };
    }
    const auth = authorize(caller, "agent.create");
    if (!auth.ok) return auth;
    const row = identities.get(agentId);
    if (!row) return { ok: false, code: "UNKNOWN_AGENT" };
    row.permissions.add(permission);
    log({ type: "GRANT", actor: caller.id, agentId, permission });
    return { ok: true };
  }

  function disable(caller, agentId, reason) {
    const auth = authorize(caller, "agent.disable");
    if (!auth.ok) return auth;
    const row = identities.get(agentId);
    if (!row) return { ok: false, code: "UNKNOWN_AGENT" };
    row.disabled = true;
    log({ type: "AGENT_DISABLED", actor: caller.id, agentId, reason: reason || "COMMAND" });
    return { ok: true };
  }

  function enable(caller, agentId) {
    const auth = authorize(caller, "agent.disable");
    if (!auth.ok) return auth;
    const row = identities.get(agentId);
    if (!row) return { ok: false, code: "UNKNOWN_AGENT" };
    row.disabled = false;
    row.denials = 0;
    log({ type: "AGENT_ENABLED", actor: caller.id, agentId });
    return { ok: true };
  }

  function intent(text) {
    if (/\b(charge the card|start checkout|place purchase order)\b/i.test(String(text || ""))) {
      log({ type: "COMMERCIAL_INTENT" });
      return { ok: false, code: "COMMERCIAL_BLOCKED", commercialStarted: false };
    }
    return { ok: true };
  }

  function screen(text, actor) {
    const esat = options.esat;
    if (!esat || typeof esat.scanText !== "function") return { safe: true, hold: false };
    const verdict = esat.scanText(String(text || ""), { actor: actor?.id || "workforce" });
    if (verdict && verdict.safe === false) {
      log({ type: "ESAT_HOLD", actor: actor?.id || "workforce", action: verdict.action || "HOLD" });
      if (actor?.kind === "agent") {
        const row = identities.get(actor.id);
        if (row) row.disabled = true;
      }
      return { safe: false, hold: true, code: "ESAT_HOLD" };
    }
    return { safe: true, hold: false };
  }

  function isDisabled(agentId) {
    return identities.get(agentId)?.disabled === true;
  }

  function hasScope(agentId, scope) {
    const row = identities.get(agentId);
    if (!row || row.disabled) return false;
    return row.scopes.has("*") || row.scopes.has(scope);
  }

  return {
    audit,
    protect,
    intent,
    registerIdentity,
    can,
    authorize,
    grant,
    disable,
    enable,
    screen,
    isDisabled,
    hasScope,
    humans,
  };
}

module.exports = { createSecurity };
