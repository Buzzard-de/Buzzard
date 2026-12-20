/**
 * Durable Pusat paths must stay in a temp directory and never open protected catalogs.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

function canonicalPath(input) {
  const raw = String(input || "").trim();
  if (!raw) return { ok: false, reason: "EMPTY_PATH" };
  const resolved = path.resolve(raw);
  const missing = [];
  let current = resolved;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    missing.unshift(path.basename(current));
    current = parent;
  }
  try {
    const realBase = fs.realpathSync(current);
    return { ok: true, path: missing.length ? path.join(realBase, ...missing) : realBase, resolved };
  } catch {
    return { ok: false, reason: "REALPATH_UNVERIFIED" };
  }
}

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underVarData(filePath) {
  const value = String(filePath || "");
  return value === "/var/data" || value.startsWith("/var/data/");
}

function underTemp(filePath) {
  const tmp = fs.realpathSync(os.tmpdir());
  const value = String(filePath || "");
  return value === tmp || value.startsWith(tmp + path.sep);
}

function protectedDatabasePaths() {
  return [
    path.resolve("/workspace/server/data/buzzard.db"),
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve("/tmp/buzzard-safe-forward-c293/server/data/buzzard.db"),
    String(process.env.BUZZARD_DB_PATH || "").trim(),
  ].filter(Boolean);
}

function assertTempDurablePath(dbPath) {
  const candidate = canonicalPath(dbPath);
  if (!candidate.ok) {
    const err = new Error("DURABLE_PATH_BLOCKED");
    err.code = "DURABLE_PATH_BLOCKED";
    err.reason = candidate.reason;
    throw err;
  }
  if (
    [dbPath, candidate.resolved, candidate.path].some((item) => forbiddenName(item)) ||
    underVarData(candidate.path) ||
    underVarData(candidate.resolved)
  ) {
    const err = new Error("DURABLE_PATH_BLOCKED");
    err.code = "DURABLE_PATH_BLOCKED";
    err.reason = "FORBIDDEN_PATH";
    throw err;
  }
  if (!underTemp(candidate.path) && !underTemp(candidate.resolved)) {
    const err = new Error("DURABLE_PATH_BLOCKED");
    err.code = "DURABLE_PATH_BLOCKED";
    err.reason = "TEMP_DIRECTORY_REQUIRED";
    throw err;
  }
  const worktree = path.resolve(__dirname, "..", "..", "..");
  if (
    candidate.path === worktree ||
    candidate.path.startsWith(worktree + path.sep) ||
    candidate.resolved === worktree ||
    candidate.resolved.startsWith(worktree + path.sep)
  ) {
    const err = new Error("DURABLE_PATH_BLOCKED");
    err.code = "DURABLE_PATH_BLOCKED";
    err.reason = "WORKTREE_PATH_FORBIDDEN";
    throw err;
  }
  for (const protectedPath of protectedDatabasePaths()) {
    const protectedCanonical = canonicalPath(protectedPath);
    if (protectedCanonical.ok && (candidate.path === protectedCanonical.path || candidate.resolved === protectedCanonical.resolved)) {
      const err = new Error("DURABLE_PATH_BLOCKED");
      err.code = "DURABLE_PATH_BLOCKED";
      err.reason = "MAIN_DB_PATH";
      throw err;
    }
  }
  return candidate.path;
}

module.exports = { assertTempDurablePath, canonicalPath, forbiddenName };
