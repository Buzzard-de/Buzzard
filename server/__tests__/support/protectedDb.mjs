import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSyntheticCatalog, productionCatalogPath } from "./syntheticCatalog.mjs";

/**
 * Absolute path of the commerce SQLite the dry-run code must never create,
 * grow, or rewrite. This module keeps the value as text. It never passes the
 * path to a filesystem call.
 */
export const PROTECTED_DB = fileURLToPath(new URL("../../data/buzzard.db", import.meta.url));

if (path.resolve(PROTECTED_DB) !== productionCatalogPath()) {
  throw new Error("PROTECTED_DB_PATH_MISMATCH");
}

const MARK = Symbol.for("buzzard.protectedDbMonitor");
const attempts = [];
let synthetic = null;

const WATCHED = [
  "existsSync", "statSync", "lstatSync", "readFileSync", "writeFileSync", "appendFileSync",
  "copyFileSync", "cpSync", "openSync", "accessSync", "realpathSync", "createReadStream", "createWriteStream",
  "open", "readFile", "writeFile", "appendFile", "copyFile", "cp", "access", "stat", "lstat",
  "unlink", "unlinkSync", "rm", "rmSync", "rename", "renameSync", "link", "linkSync",
  "symlink", "symlinkSync", "truncate", "truncateSync", "mkdir", "mkdirSync", "readdir", "readdirSync",
  "realpath", "readlink", "readlinkSync", "opendir", "opendirSync", "chmod", "chmodSync",
  "chown", "chownSync", "utimes", "utimesSync", "lutimes", "lutimesSync",
];

function isProtectedTarget(value) {
  if (typeof value !== "string" && !(value instanceof URL)) return false;
  const text = value instanceof URL ? value.pathname : value;
  if (!text) return false;
  const resolved = path.resolve(text);
  const live = path.resolve(PROTECTED_DB);
  if (resolved === live || resolved === `${live}-wal` || resolved === `${live}-shm`) return true;
  return resolved === "/var/data" || resolved.startsWith("/var/data/");
}

function refuse(method) {
  const error = new Error(`PROTECTED_DB_ACCESS ${method}`);
  error.code = "PROTECTED_DB_ACCESS";
  throw error;
}

function watch(name, original) {
  if (typeof original !== "function" || original[MARK]) return original;
  function monitored(...args) {
    for (const arg of args) {
      if (isProtectedTarget(arg)) {
        attempts.push({ method: name });
        refuse(name);
      }
    }
    return original.apply(this, args);
  }
  if (typeof original.native === "function") {
    monitored.native = watch(`${name}.native`, original.native);
  }
  monitored[MARK] = true;
  return monitored;
}

function installMonitor() {
  for (const name of WATCHED) {
    if (typeof fs[name] === "function") fs[name] = watch(name, fs[name]);
    if (fs.promises && typeof fs.promises[name] === "function") {
      fs.promises[name] = watch(`promises.${name}`, fs.promises[name]);
    }
  }
}

installMonitor();

function syntheticCatalog() {
  if (!synthetic) synthetic = createSyntheticCatalog();
  return synthetic;
}

/**
 * Protection snapshot for a dry-run step. The live catalog path stays text.
 * A filesystem call that names it fails with PROTECTED_DB_ACCESS before the
 * syscall. The synthetic catalog hash is the stand-in for "unchanged": the
 * same hash and the same access count before and after means the step did
 * not rewrite the stand-in and did not name the live catalog.
 */
export function protectedDbState() {
  const catalog = syntheticCatalog();
  const hash = catalog.hashNow();
  if (hash !== catalog.hash) refuse("synthetic-catalog-changed");
  return {
    protectedPath: path.resolve(PROTECTED_DB),
    accessAttempts: attempts.length,
    syntheticHash: hash,
  };
}
