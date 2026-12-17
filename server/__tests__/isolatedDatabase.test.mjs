import { describe, it, expect, afterAll } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  assertSafeTestDatabasePath,
  createIsolatedDatabasePath,
  isolatedChildEnv,
  isolatedProcessEnv,
  lockSalesForTests,
  removeIsolatedDatabase,
  removeTrackedDatabases,
} from "./helpers/isolatedDatabase.mjs";

lockSalesForTests();

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const livePaths = ["/var/data/buzzard.db", path.join(root, "server", "data", "buzzard.db")];

function fileStamp(filePath) {
  if (!fs.existsSync(filePath)) return "absent";
  const stat = fs.statSync(filePath);
  const hash = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
  return `${stat.size}:${stat.mtimeMs}:${hash}`;
}

const liveAtStart = Object.fromEntries(livePaths.map((filePath) => [filePath, fileStamp(filePath)]));

function runNode(script, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["-e", script], { cwd: root, env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", reject);
    child.once("close", (status) => resolve({ status, stdout, stderr }));
  });
}

const guardScript = `
  const path = require("path");
  const os = require("os");
  const resolved = path.resolve(process.env.BUZZARD_DB_PATH || "");
  const temporary = path.resolve(os.tmpdir());
  const portable = resolved.split(path.sep).join("/");
  if (resolved === "/var/data" || resolved.startsWith("/var/data/") || portable.endsWith("/server/data/buzzard.db")) {
    console.error("LIVE_DB_FORBIDDEN");
    process.exit(3);
  }
  if (!resolved.startsWith(temporary + path.sep)) {
    console.error("TEMP_DB_REQUIRED");
    process.exit(3);
  }
  if (process.env.BUZZARD_SALES_ENABLED !== "0") {
    console.error("SALES_LOCK_REQUIRED");
    process.exit(5);
  }
  console.log("GUARD_OK " + resolved);
`;

afterAll(() => {
  removeTrackedDatabases();
  for (const filePath of livePaths) {
    expect(fileStamp(filePath)).toBe(liveAtStart[filePath]);
  }
});

describe("test database isolation", () => {
  it("rejects a live disk path and the default database path", () => {
    expect(() => assertSafeTestDatabasePath("/var/data/buzzard.db")).toThrow("LIVE_DB_FORBIDDEN");
    expect(() => assertSafeTestDatabasePath(path.join(root, "server", "data", "buzzard.db"))).toThrow("LIVE_DB_FORBIDDEN");
    expect(() => assertSafeTestDatabasePath(path.join(root, "notes.db"))).toThrow("TEMP_DB_REQUIRED");
    expect(() => isolatedChildEnv("/var/data/buzzard.db")).toThrow("LIVE_DB_FORBIDDEN");
    expect(() => isolatedProcessEnv({ RENDER_API_KEY: "nope" })).toThrow("SECRET_FORWARDING_FORBIDDEN");
  });

  it("uses the temporary path it created", () => {
    const filePath = createIsolatedDatabasePath("policy");
    expect(assertSafeTestDatabasePath(filePath)).toBe(filePath);
    expect(filePath.startsWith(`${path.resolve(os.tmpdir())}${path.sep}`)).toBe(true);
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    removeIsolatedDatabase(filePath);
    expect(fs.existsSync(filePath)).toBe(false);
    expect(fs.existsSync(path.dirname(filePath))).toBe(false);
  });

  it("keeps two databases apart when workers write at the same time", async () => {
    const left = createIsolatedDatabasePath("worker-left");
    const right = createIsolatedDatabasePath("worker-right");
    const moduleDir = path.join(root, "server");
    const run = (dbPath, token) => new Promise((resolve, reject) => {
      const worker = new Worker(
        `
          const { parentPort, workerData } = require("node:worker_threads");
          const Database = require(require.resolve("better-sqlite3", { paths: [workerData.moduleDir] }));
          const db = new Database(workerData.dbPath);
          db.exec("CREATE TABLE probe (token TEXT)");
          db.prepare("INSERT INTO probe(token) VALUES (?)").run(workerData.token);
          const rows = db.prepare("SELECT token FROM probe").all();
          db.close();
          parentPort.postMessage(rows);
        `,
        { eval: true, workerData: { moduleDir, dbPath, token }, env: isolatedProcessEnv() }
      );
      worker.once("message", resolve);
      worker.once("error", reject);
    });
    const [leftRows, rightRows] = await Promise.all([run(left, "left-token"), run(right, "right-token")]);
    expect(leftRows).toEqual([{ token: "left-token" }]);
    expect(rightRows).toEqual([{ token: "right-token" }]);
    const check = new Database(left, { readonly: true, fileMustExist: true });
    expect(check.prepare("SELECT token FROM probe").all()).toEqual([{ token: "left-token" }]);
    check.close();
    removeIsolatedDatabase(left);
    removeIsolatedDatabase(right);
  });

  it("stops a child before it can open a forbidden database", async () => {
    const env = isolatedProcessEnv({ BUZZARD_DB_PATH: "/var/data/buzzard.db" });
    const result = await runNode(guardScript, env);
    expect(result.status).toBe(3);
    expect(result.stderr).toContain("LIVE_DB_FORBIDDEN");
    expect(result.stdout).not.toContain("GUARD_OK");
    for (const filePath of livePaths) expect(fileStamp(filePath)).toBe(liveAtStart[filePath]);
  });

  it("gives each child its own database and sales lock", async () => {
    const left = createIsolatedDatabasePath("child-left");
    const right = createIsolatedDatabasePath("child-right");
    const script = `
      const Database = require(${JSON.stringify(require.resolve("better-sqlite3"))});
      const db = new Database(process.env.BUZZARD_DB_PATH);
      db.exec("CREATE TABLE probe (token TEXT)");
      db.prepare("INSERT INTO probe(token) VALUES (?)").run(process.env.PROBE_MARK);
      const rows = db.prepare("SELECT token FROM probe").all();
      db.close();
      if (process.env.BUZZARD_SALES_ENABLED !== "0") process.exit(5);
      if (rows.length !== 1 || rows[0].token !== process.env.PROBE_MARK) process.exit(4);
      console.log("ISOLATED " + rows[0].token);
    `;
    const [leftResult, rightResult] = await Promise.all([
      runNode(script, isolatedChildEnv(left, { PROBE_MARK: "left-token" })),
      runNode(script, isolatedChildEnv(right, { PROBE_MARK: "right-token" })),
    ]);
    expect(leftResult.status, leftResult.stderr).toBe(0);
    expect(rightResult.status, rightResult.stderr).toBe(0);
    expect(leftResult.stdout).toContain("ISOLATED left-token");
    expect(rightResult.stdout).toContain("ISOLATED right-token");
    const leftDb = new Database(left, { readonly: true, fileMustExist: true });
    const rightDb = new Database(right, { readonly: true, fileMustExist: true });
    expect(leftDb.prepare("SELECT token FROM probe").all()).toEqual([{ token: "left-token" }]);
    expect(rightDb.prepare("SELECT token FROM probe").all()).toEqual([{ token: "right-token" }]);
    leftDb.close();
    rightDb.close();
    removeIsolatedDatabase(left);
    removeIsolatedDatabase(right);
  });

  it("opens db.js on the child temporary path", () => {
    const filePath = createIsolatedDatabasePath("dbjs");
    const dbModule = path.join(root, "server", "lib", "db.js");
    const result = spawnSync(process.execPath, ["-e", `
      const path = require("path");
      const os = require("os");
      const resolved = path.resolve(process.env.BUZZARD_DB_PATH);
      const temporary = path.resolve(os.tmpdir());
      const portable = resolved.split(path.sep).join("/");
      if (!resolved.startsWith(temporary + path.sep) || resolved.startsWith("/var/data") || portable.endsWith("/server/data/buzzard.db")) {
        console.error("TEMP_DB_REQUIRED");
        process.exit(3);
      }
      if (process.env.BUZZARD_SALES_ENABLED !== "0") {
        console.error("SALES_LOCK_REQUIRED");
        process.exit(5);
      }
      const opened = require(process.env.DB_MODULE);
      if (path.resolve(opened.dbPath) !== resolved) {
        console.error("ISOLATED_DB_MISMATCH " + opened.dbPath);
        process.exit(4);
      }
      opened.db.close();
      console.log("OPENED " + opened.dbPath);
    `], {
      cwd: root,
      env: isolatedChildEnv(filePath, { DB_MODULE: dbModule }),
      encoding: "utf8",
      timeout: 60000,
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(`OPENED ${filePath}`);
    for (const livePath of livePaths) expect(fileStamp(livePath)).toBe(liveAtStart[livePath]);
    removeIsolatedDatabase(filePath);
    expect(fs.existsSync(filePath)).toBe(false);
  }, 60000);

  it("reports cleanup failure and still removes the real temporary directory", () => {
    const filePath = createIsolatedDatabasePath("cleanup-fail");
    expect(() => removeIsolatedDatabase(filePath, {
      rmSync() {
        throw new Error("disk full");
      },
      existsSync() {
        return true;
      },
    })).toThrow(`TEMP_DB_CLEANUP_FAILED: ${path.dirname(filePath)}: disk full`);
    expect(fs.existsSync(path.dirname(filePath))).toBe(true);
    removeIsolatedDatabase(filePath);
    expect(fs.existsSync(path.dirname(filePath))).toBe(false);
  });
});
