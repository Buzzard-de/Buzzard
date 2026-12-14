"use strict";

const fs = require("fs");
const path = require("path");

const LIVE = [/LIVE_HOME/, /liveCutover/, /superviseUntil/, /eight-day/, /processRecovery/, /runnerSupervisor/, /controlledCutover/, /cli\.js run/];
const LOCK_OPEN = [
  /BUZZARD_SALES_ENABLED\s*=\s*["']1["']/,
  /BUZZARD_PAYMENT_LIVE\s*=\s*["']1["']/,
  /BUZZARD_PAYMENT_ENABLED\s*=\s*["']1["']/,
  /BUZZARD_PRICE_WRITE_ARMED\s*=\s*["']1["']/,
];
const DB = [/better-sqlite3/, /BUZZARD_DB_PATH/, /\.sqlite/, /new Database\(/];

function classifySource(fileName, source) {
  const live = LIVE.some((pattern) => pattern.test(source) || pattern.test(fileName));
  const lockOpen = LOCK_OPEN.some((pattern) => pattern.test(source));
  const database = DB.some((pattern) => pattern.test(source));
  const tests = (source.match(/\bit(?:\.[a-zA-Z]+)?\(/g) || []).length;
  let group = "READ_ONLY_TESTS";
  if (live) group = "LIVE_ENVIRONMENT_TESTS";
  else if (lockOpen) group = "SECURITY_AND_LOCK_TESTS";
  else if (database) group = "ISOLATED_DATABASE_TESTS";
  return {
    file: fileName,
    tests,
    group,
    databaseWriteRisk: database || live,
    envMutationRisk: lockOpen || /process\.env\.[A-Z0-9_]+\s*=/.test(source),
    salesOrPaymentLockRisk: lockOpen,
    runnerDependency: live,
    safeRun: group === "READ_ONLY_TESTS" ? "allowlist-only" : "do-not-run",
  };
}

function classifyDirectory(dir) {
  const names = fs.readdirSync(dir).filter((name) => name.endsWith(".test.mjs")).sort();
  const rows = names.map((name) => classifySource(name, fs.readFileSync(path.join(dir, name), "utf8")));
  const counts = {
    READ_ONLY_TESTS: 0,
    ISOLATED_DATABASE_TESTS: 0,
    SECURITY_AND_LOCK_TESTS: 0,
    LIVE_ENVIRONMENT_TESTS: 0,
  };
  for (const row of rows) counts[row.group] += 1;
  return { files: rows.length, counts, rows };
}

module.exports = { classifySource, classifyDirectory };
