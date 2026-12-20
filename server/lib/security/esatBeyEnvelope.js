/**
 * Shared dry-run envelope for Esat Bey completion helpers.
 * live is always false in this wave.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

function envelope(ok, extra = {}) {
  const payload = {
    ok: Boolean(ok),
    live: false,
    dryRun: true,
    ...extra,
  };
  payload.live = false;
  payload.dryRun = true;
  return payload;
}

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underVarData(filePath) {
  const value = String(filePath || "");
  return value === "/var/data" || value.startsWith("/var/data/");
}

function isolatedTempPath(configured, fallbackName) {
  const raw = String(configured || "").trim();
  const candidate = raw || path.join(os.tmpdir(), fallbackName);
  let resolved;
  try {
    resolved = path.resolve(candidate);
  } catch {
    return { ok: false, code: "BLOCKED", reason: "PATH_UNRESOLVED" };
  }
  if (forbiddenName(resolved) || underVarData(resolved)) {
    return { ok: false, code: "BLOCKED", reason: "FORBIDDEN_PATH" };
  }
  const protectedPaths = [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    String(process.env.BUZZARD_DB_PATH || "").trim(),
  ].filter(Boolean);
  for (const item of protectedPaths) {
    try {
      if (path.resolve(item) === resolved) {
        return { ok: false, code: "BLOCKED", reason: "MAIN_DB_PATH" };
      }
    } catch {
      return { ok: false, code: "BLOCKED", reason: "MAIN_DB_UNVERIFIED" };
    }
  }
  try {
    if (fs.existsSync(resolved) && fs.lstatSync(resolved).isSymbolicLink()) {
      const real = fs.realpathSync(resolved);
      if (forbiddenName(real) || underVarData(real) || protectedPaths.some((item) => path.resolve(item) === real)) {
        return { ok: false, code: "BLOCKED", reason: "FORBIDDEN_PATH" };
      }
    }
  } catch {
    return { ok: false, code: "BLOCKED", reason: "REALPATH_UNVERIFIED" };
  }
  return { ok: true, path: resolved };
}

function redactValue(value, depth = 0) {
  if (depth > 6 || value == null) return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  if (typeof value !== "object") return value;
  const out = {};
  for (const [key, nested] of Object.entries(value)) {
    if (/password|secret|token|authorization|credential|api[_-]?key|private[_-]?key/i.test(key)) {
      out[key] = "[redacted]";
    } else {
      out[key] = redactValue(nested, depth + 1);
    }
  }
  return out;
}

module.exports = {
  envelope,
  isolatedTempPath,
  redactValue,
  forbiddenName,
};
