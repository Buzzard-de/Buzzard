import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createCopies, isKeyMaterial, statusOfScheme, snapshotLocalAreas, refusalForSource } = require("../lib/survival/copies32110.js");
const { proveRestore, assertSafePath } = require("../lib/survival/proveBackupRestore.js");
const { defaultDbPath } = require("../lib/dbPaths.js");
const Database = require("better-sqlite3");

const LIVE_CATALOG = path.resolve(defaultDbPath);
const FS_METHODS = ["existsSync", "statSync", "lstatSync", "readFileSync", "copyFileSync", "openSync", "accessSync", "realpathSync", "createReadStream"];

function forbidProductionIo(run) {
  const hits = [];
  const originals = new Map();
  for (const name of FS_METHODS) {
    const original = fs[name];
    if (typeof original !== "function") continue;
    originals.set(name, original);
    function guarded(...args) {
      const target = args[0];
      if (typeof target === "string") {
        const resolved = path.resolve(target);
        if (resolved === LIVE_CATALOG || resolved === "/var/data" || resolved.startsWith(`${path.sep}var${path.sep}data${path.sep}`)) {
          hits.push(`${name} ${resolved}`);
          throw new Error(`production path reached fs.${name}`);
        }
      }
      return original.apply(this, args);
    }
    if (original.native) guarded.native = original.native;
    fs[name] = guarded;
  }
  try {
    return { hits, value: run() };
  } finally {
    for (const [name, original] of originals) fs[name] = original;
  }
}

describe("3-2-1-1-0 survival copies", () => {
  it("refuses production restore paths", () => {
    expect(() => assertSafePath("/var/data/buzzard.db")).toThrow(/REFUSE_PRODUCTION_RESTORE/);
  });

  it("excludes key material from data copies", () => {
    expect(isKeyMaterial("vault.pem")).toBe(true);
    expect(isKeyMaterial("catalog.json")).toBe(false);
  });

  it("creates three local copies, alt media, immutable, and proves restore", () => {
    const result = proveRestore();
    expect(result.ok).toBe(true);
    expect(result.consistent).toBe(true);
    expect(result.productionTouched).toBe(false);
    expect(result.copies.verification.zeroVerifyErrors).toBe(true);
    expect(result.copies.verification.gzipMatches).toBe(true);
    expect(result.copies.offsite.configured).toBe(false);
    expect(statusOfScheme(result.copies)).toBe("CODE_READY");
    expect(result.copies.copies.map((c) => c.slot)).toEqual(
      expect.arrayContaining(["copy1-primary", "copy2-archive", "copy3-mirror", "copy-immutable"])
    );
  });

  it("snapshots multiple local areas without touching /var/data", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "bz-areas-"));
    const watched = forbidProductionIo(() => snapshotLocalAreas({ repoRoot: process.cwd(), workRoot: root }));
    const snap = watched.value;
    expect(watched.hits).toEqual([]);
    expect(snap.offsiteConfigured).toBe(false);
    expect(snap.areas.find((area) => area.area === "databases")).toMatchObject({
      ok: false,
      code: "LIVE_CATALOG_NOT_COPIED",
      sourcePath: LIVE_CATALOG,
    });
    expect(snap.areas.find((area) => area.area === "catalog")?.ok).toBe(true);
    expect(snap.note).toMatch(/Offsite remains unconfigured/);
    expect(refusalForSource(LIVE_CATALOG)).toBe("LIVE_CATALOG_NOT_COPIED");
    expect(refusalForSource("/var/data/buzzard.db")).toBe("REFUSE_PRODUCTION_PATH");
    expect(refusalForSource("/var/data")).toBe("REFUSE_PRODUCTION_PATH");
  });

  it("copies a synthetic server/data tree and still refuses the live catalog path", () => {
    fs.mkdirSync("/tmp/buzzard-test-sqlite", { recursive: true });
    const repo = fs.mkdtempSync(path.join("/tmp/buzzard-test-sqlite", "bz-synthetic-repo-"));
    const source = path.join(repo, "server", "data", "buzzard.db");
    fs.mkdirSync(path.dirname(source), { recursive: true });
    const db = new Database(source);
    db.exec("CREATE TABLE synthetic_probe (id INTEGER PRIMARY KEY, marker TEXT NOT NULL)");
    db.prepare("INSERT INTO synthetic_probe (marker) VALUES (?)").run("synthetic-copy");
    db.close();
    fs.mkdirSync(path.join(repo, "data"), { recursive: true });
    fs.writeFileSync(path.join(repo, "data", "buzzard_products.json"), "{\"items\":[]}\n");
    fs.writeFileSync(path.join(repo, "package.json"), "{\"name\":\"synthetic\"}\n");
    fs.writeFileSync(path.join(repo, "render.yaml"), "services: []\n");
    fs.mkdirSync(path.join(repo, "docs", "MASTER_COMMAND"), { recursive: true });
    fs.writeFileSync(path.join(repo, "docs", "MASTER_COMMAND", "MASTER_TASKS.json"), "{\"tasks\":[]}\n");
    const work = path.join(repo, "work");
    const watched = forbidProductionIo(() => snapshotLocalAreas({ repoRoot: repo, workRoot: work }));
    const snap = watched.value;
    expect(watched.hits).toEqual([]);
    expect(path.resolve(source)).not.toBe(LIVE_CATALOG);
    expect(snap.areas.find((area) => area.area === "databases")?.ok).toBe(true);
    expect(snap.areas.find((area) => area.area === "databases")?.verification?.zeroVerifyErrors).toBe(true);
    const blocked = forbidProductionIo(() => snapshotLocalAreas({ repoRoot: "/var/data", workRoot: path.join(repo, "blocked") }));
    expect(blocked.hits).toEqual([]);
    expect(blocked.value.areas.every((area) => area.code === "REFUSE_PRODUCTION_PATH")).toBe(true);
  });

  it("copies offsite only when configured", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "bz-offsite-"));
    const source = path.join(root, "src.bin");
    fs.writeFileSync(source, "hello-buzzard-backup");
    const offsite = path.join(root, "offsite");
    process.env.BUZZARD_OFFSITE_BACKUP_DIR = offsite;
    const copies = createCopies({ sourcePath: source, workRoot: path.join(root, "work"), area: "catalog" });
    delete process.env.BUZZARD_OFFSITE_BACKUP_DIR;
    expect(copies.offsite.configured).toBe(true);
    expect(copies.offsite.status).toBe("COPIED");
    expect(fs.existsSync(copies.offsite.path)).toBe(true);
  });
});
