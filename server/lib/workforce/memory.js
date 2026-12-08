"use strict";

function createMemory({ security }) {
  const versions = [];

  function write(actor, entry) {
    const auth = security.authorize(actor, "memory.write");
    if (!auth.ok) return auth;
    const protectedValue = security.protect ? security.protect(entry.value) : { rejected: false, value: entry.value };
    if (protectedValue.rejected) return { ok: false, code: "SECRET_REJECTED" };
    const screen = security.screen(protectedValue.value, actor);
    if (!screen.safe) return { ok: false, code: screen.code || "ESAT_HOLD" };
    if (actor.kind === "agent" && !security.hasScope(actor.id, entry.scope)) {
      return { ok: false, code: "SCOPE_DENIED" };
    }
    const prior = versions.filter((row) => row.scope === entry.scope && row.key === entry.key);
    const version = prior.length + 1;
    const row = {
      id: `mem_${versions.length + 1}`,
      scope: entry.scope,
      key: entry.key,
      value: protectedValue.value,
      sharedWith: [],
      version,
      status: "DRAFT",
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

  function recordFailure(actor, { scope, key, reason }) {
    return write(actor, { scope, key: `failure:${key}`, value: String(reason || "") });
  }

  function repeatBlocked(actor, { scope, key }) {
    const lesson = read(actor, { scope, key: `failure:${key}` });
    if (!lesson.ok) return { blocked: false, code: lesson.code };
    return { blocked: true, code: "REPEAT_BLOCKED", lesson: lesson.entry.value };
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

  return { write, publish, read, readShared, recordFailure, repeatBlocked, versions };
}

module.exports = { createMemory };
