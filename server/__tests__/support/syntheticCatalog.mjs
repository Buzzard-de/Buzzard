import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { defaultDbPath } = require("../../lib/dbPaths.js");

const ROOT = path.resolve(path.join(tmpdir(), "buzzard-test-sqlite"));
const PRODUCTION = path.resolve(defaultDbPath);

function assertSyntheticRoot(file) {
  const resolved = path.resolve(file);
  if (ROOT !== path.resolve("/tmp/buzzard-test-sqlite")) {
    throw new Error("SYNTHETIC_CATALOG_TMP");
  }
  if (resolved !== path.join(path.dirname(resolved), "synthetic-catalog.db")) {
    throw new Error("SYNTHETIC_CATALOG_NAME");
  }
  if (!resolved.startsWith(`${ROOT}${path.sep}`)) throw new Error("SYNTHETIC_CATALOG_PATH");
  if (resolved === PRODUCTION || resolved.startsWith("/var/data")) throw new Error("SYNTHETIC_CATALOG_IS_PRODUCTION");
  return resolved;
}

export function productionCatalogPath() {
  return PRODUCTION;
}

export function createSyntheticCatalog() {
  const dir = path.join(ROOT, `synthetic-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const file = assertSyntheticRoot(path.join(dir, "synthetic-catalog.db"));
  mkdirSync(dir, { recursive: true });
  const db = new Database(file);
  db.exec(`
    CREATE TABLE synthetic_probe (
      id INTEGER PRIMARY KEY,
      marker TEXT NOT NULL
    );
    INSERT INTO synthetic_probe (marker) VALUES ('synthetic-catalog-marker');
  `);
  db.close();
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  return {
    path: file,
    hash,
    hashNow() {
      return createHash("sha256").update(readFileSync(file)).digest("hex");
    },
    assertUnchanged() {
      return this.hashNow() === hash;
    },
    remove() {
      for (const suffix of ["", "-wal", "-shm"]) rmSync(`${file}${suffix}`, { force: true });
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
