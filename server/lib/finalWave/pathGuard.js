/**
 * Final-wave path guard. Isolated stores only. Protected catalogs stay closed.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const PROTECTED = Object.freeze([
  "/workspace/server/data/buzzard.db",
  "/tmp/buzzard-safe-forward-c293/server/data/buzzard.db",
  "/tmp/buzzard-273-safe-integration-c293/.isolated-test/buzzard.db",
]);

function forbiddenName(filePath) {
  const base = path.basename(String(filePath || ""));
  return base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function underProtectedRoot(filePath) {
  const value = path.resolve(String(filePath || ""));
  return (
    value === "/workspace" ||
    value.startsWith("/workspace/") ||
    value === "/tmp/buzzard-273-safe-integration-c293" ||
    value.startsWith("/tmp/buzzard-273-safe-integration-c293/") ||
    value === "/var/data" ||
    value.startsWith("/var/data/")
  );
}

function assertIsolatedPath(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  if (!resolved) {
    const error = new Error("ISOLATED_PATH_REQUIRED");
    error.code = "ISOLATED_PATH_REQUIRED";
    throw error;
  }
  if (forbiddenName(resolved) || underProtectedRoot(resolved) || PROTECTED.includes(resolved)) {
    const error = new Error("PROTECTED_PATH_REFUSED");
    error.code = "PROTECTED_PATH_REFUSED";
    throw error;
  }
  const tmp = fs.realpathSync(os.tmpdir());
  const finalRoot = "/tmp/buzzard-final-c293";
  if (!(resolved === tmp || resolved.startsWith(tmp + path.sep) || resolved.startsWith(finalRoot + path.sep))) {
    const error = new Error("ISOLATED_PATH_REQUIRED");
    error.code = "ISOLATED_PATH_REQUIRED";
    throw error;
  }
  return resolved;
}

module.exports = { PROTECTED, forbiddenName, underProtectedRoot, assertIsolatedPath };
