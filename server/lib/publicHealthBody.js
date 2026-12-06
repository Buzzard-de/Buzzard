/**
 * Public health responses describe status. They do not publish filesystem locations.
 * Internal health objects keep their paths; only the HTTP body is redacted.
 */
const FILESYSTEM_PATH = /\/(?:tmp\/|home\/|workspace(?:\/|$)|var\/data(?:\/|$))[^\s"'\\]*/;

function hidesFilesystemPath(value) {
  return typeof value === "string" && FILESYSTEM_PATH.test(value.trim()) && !/\s/.test(value.trim());
}

function redactPublicHealth(value) {
  if (typeof value === "string") {
    if (hidesFilesystemPath(value)) return undefined;
    return value.replace(new RegExp(FILESYSTEM_PATH.source, "g"), "[path-hidden]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const next = redactPublicHealth(item);
      return next === undefined ? null : next;
    });
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      const next = redactPublicHealth(item);
      if (next !== undefined) out[key] = next;
    }
    return out;
  }
  return value;
}

module.exports = { redactPublicHealth };
