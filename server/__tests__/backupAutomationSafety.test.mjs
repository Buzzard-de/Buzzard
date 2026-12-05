import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { isForbiddenRuntimeBinary } = require("../lib/security/subprocessInventory.js");
const backup = require("../lib/backupAutomation.js");
const Database = require("better-sqlite3");

describe("backup automation subprocess", () => {
  it("runs the local backup script via execFileSync, not a shell string", () => {
    const src = readFileSync("server/lib/backupAutomation.js", "utf8");
    expect(src).toContain("execFileSync");
    expect(src).not.toMatch(/execSync\(/);
    expect(src).not.toMatch(/node "\$\{script\}"/);
    expect(isForbiddenRuntimeBinary("curl")).toBe(true);
  });
});

describe("isolated backup and restore", () => {
  it("backs up a temporary database, restores it, and rejects unsafe paths", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "buzzard-a05-"));
    const sourcePath = path.join(root, "source.db");
    const backupDir = path.join(root, "backups");
    const restoredPath = path.join(root, "restored.db");
    mkdirSync(backupDir);
    const live = backup.productionCatalogPath();
    try {
      const db = new Database(sourcePath);
      db.exec("CREATE TABLE probe (id INTEGER PRIMARY KEY, marker TEXT NOT NULL)");
      db.prepare("INSERT INTO probe (marker) VALUES (?)").run("original-marker");
      db.close();

      const created = backup.createIsolatedBackup({ sourcePath, backupDir });
      expect(created.ok).toBe(true);
      expect(created.code).toBe("BACKUP_OK");
      expect(created.meta.integrityCheck).toBe("ok");
      expect(created.meta.success).toBe(true);
      expect(created.meta.sourcePath).toBe(sourcePath);
      const meta = JSON.parse(readFileSync(created.metaPath, "utf8"));
      expect(meta.backupPath).toBe(created.backupPath);
      expect(meta.integrityCheck).toBe("ok");

      const changed = new Database(sourcePath);
      changed.prepare("UPDATE probe SET marker = ?").run("changed-marker");
      changed.close();

      const restored = backup.restoreIsolatedBackup({
        backupPath: created.backupPath,
        targetPath: restoredPath,
      });
      expect(restored.ok).toBe(true);
      expect(restored.code).toBe("RESTORE_OK");
      const check = new Database(restoredPath, { readonly: true, fileMustExist: true });
      expect(check.prepare("SELECT marker FROM probe").get().marker).toBe("original-marker");
      expect(check.prepare("PRAGMA integrity_check").get().integrity_check).toBe("ok");
      check.close();
      const sourceNow = new Database(sourcePath, { readonly: true, fileMustExist: true });
      expect(sourceNow.prepare("SELECT marker FROM probe").get().marker).toBe("changed-marker");
      sourceNow.close();

      const overwritten = backup.restoreIsolatedBackup({
        backupPath: created.backupPath,
        targetPath: sourcePath,
      });
      expect(overwritten.ok).toBe(true);
      const sourceBack = new Database(sourcePath, { readonly: true, fileMustExist: true });
      expect(sourceBack.prepare("SELECT marker FROM probe").get().marker).toBe("original-marker");
      sourceBack.close();

      const missing = backup.restoreIsolatedBackup({
        backupPath: path.join(root, "missing.db"),
        targetPath: path.join(root, "should-not-appear.db"),
      });
      expect(missing).toMatchObject({ ok: false, code: "BACKUP_MISSING" });
      expect(existsSync(path.join(root, "should-not-appear.db"))).toBe(false);

      const corruptPath = path.join(root, "corrupt.db");
      writeFileSync(corruptPath, Buffer.alloc(4096, 7));
      const sentinelPath = path.join(root, "sentinel.db");
      writeFileSync(sentinelPath, Buffer.from("sentinel-bytes"));
      const corrupt = backup.restoreIsolatedBackup({ backupPath: corruptPath, targetPath: sentinelPath });
      expect(corrupt.ok).toBe(false);
      expect(corrupt.code).toBe("BACKUP_INTEGRITY_FAILED");
      expect(readFileSync(sentinelPath, "utf8")).toBe("sentinel-bytes");

      const brokenSource = path.join(root, "broken-source.db");
      writeFileSync(brokenSource, Buffer.alloc(2048, 3));
      const brokenBackup = backup.createIsolatedBackup({ sourcePath: brokenSource, backupDir });
      expect(brokenBackup.ok).toBe(false);
      expect(brokenBackup.code).toBe("BACKUP_INTEGRITY_FAILED");

      expect(backup.createIsolatedBackup({ sourcePath: live, backupDir }).code).toBe("REFUSE_LIVE_DB");
      expect(backup.restoreIsolatedBackup({ backupPath: created.backupPath, targetPath: live }).code).toBe("REFUSE_LIVE_DB");
      expect(backup.restoreIsolatedBackup({
        backupPath: created.backupPath,
        targetPath: "/var/data/buzzard.db",
      }).code).toBe("REFUSE_PRODUCTION_PATH");
      expect(backup.restoreIsolatedBackup({
        backupPath: created.backupPath,
        targetPath: "/home/ubuntu/buzzard-catalog-safety/buzzard.db.safety-copy",
      }).code).toBe("REFUSE_PATH_OUTSIDE_TMP");
      expect(backup.createIsolatedBackup({
        sourcePath: path.join(root, "..", "..", "etc", "hostname"),
        backupDir,
      }).code).toBe("REFUSE_PATH_OUTSIDE_TMP");
      expect(backup.restoreIsolatedBackup({ backupPath: "", targetPath: restoredPath }).code).toBe("PATH_REQUIRED");
      expect(backup.createIsolatedBackup({ sourcePath: path.join(root, "absent.db"), backupDir }).code).toBe("SOURCE_MISSING");

      const link = path.join(root, "escape.db");
      symlinkSync("/etc/hostname", link);
      expect(backup.createIsolatedBackup({ sourcePath: link, backupDir }).code).toBe("REFUSE_PATH_OUTSIDE_TMP");
      expect(readFileSync(sentinelPath, "utf8")).toBe("sentinel-bytes");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("runBackup publishes only an integrity-checked copy of an explicit /tmp source", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "buzzard-a05-run-"));
    const sourcePath = path.join(root, "source.sqlite");
    const backupDir = path.join(root, "backups");
    const corruptPath = path.join(root, "corrupt.sqlite");
    mkdirSync(backupDir);
    const db = new Database(sourcePath);
    db.exec("CREATE TABLE probe (marker TEXT NOT NULL)");
    db.prepare("INSERT INTO probe (marker) VALUES (?)").run("synthetic-a05");
    db.close();
    const modulePath = path.resolve("server/lib/backupAutomation.js");
    const childEnv = (dbPath) => {
      const env = {
        PATH: process.env.PATH || "",
        HOME: process.env.HOME || "",
        LANG: process.env.LANG || "C",
        NODE_ENV: "test",
        BUZZARD_DB_PATH: dbPath,
        BUZZARD_BACKUP_DIR: backupDir,
      };
      if (process.env.LD_LIBRARY_PATH) env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH;
      return env;
    };
    const invoke = (dbPath) => spawnSync(process.execPath, ["-e", `
      const { runBackup } = require(${JSON.stringify(modulePath)});
      const result = runBackup({ applyRetentionPolicy: false });
      process.stdout.write(JSON.stringify({
        ok: result.ok === true,
        code: result.code || (result.areaSnapshot && result.areaSnapshot.code) || null,
        source: result.backup && result.backup.meta ? result.backup.meta.sourcePath : null,
        integrity: result.backup && result.backup.meta ? result.backup.meta.integrityCheck : null,
        childEnv: process.env.BUZZARD_DB_PATH,
      }));
    `], { env: childEnv(dbPath), encoding: "utf8" });

    try {
      expect(sourcePath.startsWith(`${os.tmpdir()}${path.sep}`)).toBe(true);
      const created = invoke(sourcePath);
      expect(created.status).toBe(0);
      const parsed = JSON.parse(created.stdout);
      expect(parsed).toMatchObject({
        ok: true,
        code: "LIVE_CATALOG_NOT_COPIED",
        source: sourcePath,
        integrity: "ok",
        childEnv: sourcePath,
      });
      const files = readdirSync(backupDir).filter((name) => name.endsWith(".db"));
      expect(files).toHaveLength(1);
      const backupPath = path.join(backupDir, files[0]);
      const hash = createHash("sha256").update(readFileSync(backupPath)).digest("hex");
      const saved = new Database(backupPath, { readonly: true, fileMustExist: true });
      expect(saved.prepare("SELECT marker FROM probe").get().marker).toBe("synthetic-a05");
      expect(saved.prepare("PRAGMA integrity_check").get().integrity_check).toBe("ok");
      saved.close();

      writeFileSync(corruptPath, Buffer.alloc(4096, 9));
      const corrupt = invoke(corruptPath);
      expect(corrupt.status).toBe(0);
      expect(JSON.parse(corrupt.stdout).ok).toBe(false);
      expect(readdirSync(backupDir).filter((name) => name.endsWith(".db"))).toEqual(files);
      expect(readdirSync(backupDir).some((name) => name.endsWith(".partial"))).toBe(false);
      expect(createHash("sha256").update(readFileSync(backupPath)).digest("hex")).toBe(hash);

      const link = path.join(root, "escape.sqlite");
      symlinkSync("/etc/hostname", link);
      const escaped = invoke(link);
      expect(escaped.status).toBe(0);
      expect(JSON.parse(escaped.stdout)).toMatchObject({ ok: false, code: "REFUSE_PATH_OUTSIDE_TMP" });
      expect(createHash("sha256").update(readFileSync(backupPath)).digest("hex")).toBe(hash);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
