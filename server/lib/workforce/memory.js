"use strict";

function scrubValue(value) {
  if (typeof value === "string") {
    return value
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
      .replace(/\b\d{13,19}\b/g, "[REDACTED_NUMBER]");
  }
  if (Array.isArray(value)) return value.map((item) => scrubValue(item));
  if (value && typeof value === "object") {
    const next = {};
    for (const [key, item] of Object.entries(value)) next[key] = scrubValue(item);
    return next;
  }
  return value;
}

function createMemory({ security }) {
  const versions = [];

  function write(actor, entry) {
    const auth = security.authorize(actor, "memory.write");
    if (!auth.ok) return auth;
    if (entry.scope === "customer.private") {
      return { ok: false, code: "CUSTOMER_PRIVATE_BLOCKED", catalogWrite: false };
    }
    const protectedValue = security.protect ? security.protect(scrubValue(entry.value)) : { rejected: false, value: scrubValue(entry.value) };
    if (protectedValue.rejected) return { ok: false, code: "SECRET_REJECTED" };
    const screen = security.screen(typeof protectedValue.value === "string" ? protectedValue.value : JSON.stringify(protectedValue.value), actor);
    if (!screen.safe) return { ok: false, code: screen.code || "ESAT_HOLD" };
    if (actor.kind === "agent" && !security.hasScope(actor.id, entry.scope)) {
      return { ok: false, code: "SCOPE_DENIED" };
    }
    const prior = versions.filter((row) => row.scope === entry.scope && row.key === entry.key);
    const version = prior.length + 1;
    const verified = entry.retention === "VERIFIED";
    const row = {
      id: `mem_${versions.length + 1}`,
      scope: entry.scope,
      key: entry.key,
      value: protectedValue.value,
      sharedWith: [],
      version,
      status: verified ? "VERIFIED" : "DRAFT",
      klass: verified ? "VERIFIED" : "TEMPORARY",
      source: entry.source || actor.id,
      department: entry.department || actor.department || null,
      confidence: Number.isFinite(Number(entry.confidence)) ? Number(entry.confidence) : 0,
      author: actor.id,
      authoritative: false,
      at: new Date().toISOString(),
    };
    versions.push(row);
    return { ok: true, entry: row };
  }

  function publish(actor, memoryId, options = {}) {
    if (!actor || actor.kind !== "human") return { ok: false, code: "HUMAN_PUBLISH_REQUIRED" };
    const auth = security.authorize(actor, "memory.publish");
    if (!auth.ok) return auth;
    const row = versions.find((item) => item.id === memoryId);
    if (!row) return { ok: false, code: "UNKNOWN_MEMORY" };
    if (row.status === "SUPERSEDED") return { ok: false, code: "SUPERSEDED" };
    for (const other of versions) {
      if (other.scope === row.scope && other.key === row.key && other.status === "PUBLISHED") {
        other.status = "SUPERSEDED";
        other.authoritative = false;
      }
    }
    row.status = "PUBLISHED";
    row.klass = "HUMAN_PUBLISHED";
    row.authoritative = true;
    row.sharedWith = Array.isArray(options.shareWith) ? options.shareWith.slice() : [];
    return { ok: true, entry: row };
  }

  function readShared(actor, { key, department } = {}) {
    const auth = security.authorize(actor, "memory.read");
    if (!auth.ok) return auth;
    const target = department || actor.department;
    const published = versions.filter((item) => item.key === key && item.status === "PUBLISHED" && item.sharedWith.includes(target));
    if (!published.length) return { ok: false, code: "NOT_SHARED" };
    return { ok: true, entry: published[published.length - 1] };
  }

  function usable(actor, scope) {
    if (actor?.kind === "agent" && !security.hasScope(actor.id, scope)) {
      return { ok: false, code: "SCOPE_DENIED" };
    }
    const auth = security.authorize(actor, "memory.read");
    if (!auth.ok) return auth;
    return { ok: true };
  }

  function recall(actor, { scope, key, minConfidence = 0.5 } = {}) {
    const gate = usable(actor, scope);
    if (!gate.ok) return gate;
    const rows = versions.filter((item) => item.scope === scope && item.key === key && (item.status === "VERIFIED" || item.status === "PUBLISHED"));
    if (!rows.length) return { ok: false, code: "NOT_VERIFIED" };
    const entry = rows[rows.length - 1];
    if (entry.status !== "PUBLISHED" && Number(entry.confidence) < minConfidence) {
      return { ok: false, code: "LOW_CONFIDENCE", entry };
    }
    return { ok: true, entry };
  }

  function recordFailure(actor, { scope, key, reason, department }) {
    return write(actor, {
      scope,
      key: `failure:${key}`,
      value: String(reason || ""),
      retention: "VERIFIED",
      department: department || actor.department || null,
      source: "failure",
      confidence: 1,
    });
  }

  function repeatBlocked(actor, { scope, key }) {
    const gate = usable(actor, scope);
    if (!gate.ok) return { blocked: false, code: gate.code };
    const rows = versions.filter((item) => item.scope === scope && item.key === `failure:${key}` && item.status !== "SUPERSEDED");
    if (!rows.length) return { blocked: false, code: "NO_LESSON" };
    return { blocked: true, code: "REPEAT_BLOCKED", lesson: rows[rows.length - 1].value, count: rows.length };
  }

  function read(actor, { scope, key, version } = {}) {
    if (actor?.kind === "agent" && !security.hasScope(actor.id, scope)) {
      return { ok: false, code: "SCOPE_DENIED" };
    }
    const auth = security.authorize(actor, "memory.read");
    if (!auth.ok) return auth;
    const rows = versions.filter((item) => item.scope === scope && item.key === key);
    if (version) {
      const exact = rows.find((item) => item.version === version);
      return exact ? { ok: true, entry: exact } : { ok: false, code: "UNKNOWN_VERSION" };
    }
    const published = rows.filter((item) => item.status === "PUBLISHED");
    if (!published.length) return { ok: false, code: "NOT_PUBLISHED" };
    return { ok: true, entry: published[published.length - 1] };
  }

  return { write, publish, read, readShared, recall, recordFailure, repeatBlocked, versions };
}

module.exports = { createMemory };
