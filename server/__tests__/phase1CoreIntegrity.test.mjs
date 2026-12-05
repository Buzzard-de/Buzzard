import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { createSyntheticCatalog } from "./support/syntheticCatalog.mjs";

const require = createRequire(import.meta.url);
const {
  evaluatePhase1CoreIntegrity,
  checkProtectedDataIntegrity,
  inspectRepositoryBaseline,
  PROTECTED_FILES,
  DATA_STATES,
} = require("../lib/platform/phase1CoreIntegrity.js");

const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const temps = [];

afterEach(() => {
  while (temps.length) {
    const dir = temps.pop();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      chmodSync(dir, 0o700);
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

function tempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "buzzard-phase1-"));
  temps.push(dir);
  return dir;
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function writeFixtureSet(dir, mutateName) {
  const hashes = {};
  for (const name of PROTECTED_FILES) {
    const body = Buffer.from(`synthetic-integrity-fixture:${name}\n`);
    const file = mutateName === name ? Buffer.concat([body, Buffer.from("x")]) : body;
    writeFileSync(path.join(dir, name), file);
    hashes[name] = sha256(mutateName === name ? body : file);
  }
  return hashes;
}

function writeBaseline(dir, hashes) {
  const files = {};
  for (const name of PROTECTED_FILES) files[name] = { sha256: hashes[name] };
  const baselinePath = path.join(dir, "baseline.json");
  writeFileSync(baselinePath, JSON.stringify({ files }));
  return baselinePath;
}

describe("phase 1 — core system and data integrity", () => {
  it("reaches 100% on software-completable checks", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    const report = evaluatePhase1CoreIntegrity();
    expect(report.percentComplete).toBe(100);
    expect(report.ok).toBe(true);
    expect(report.completeClaim).toBe(false);
    expect(report.live).toBe(false);
    expect(report.liveBlockers.map((item) => item.id)).toEqual(["LIVE_API_3001_SECURITY"]);
    expect(report.invariants.salesLocked).toBe(true);
    expect(report.invariants.egressDeny).toBe(true);
    expect(report.invariants.productionReady).toBe(false);
    expect(report.invariants.live).toBe(false);
    for (const check of report.checks) {
      expect(check.ok, check.id).toBe(true);
    }
    const data = report.checks.find((check) => check.id === "CORE_PROTECTED_DATA");
    expect(data.ok).toBe(true);
    expect(data.hashVerified).toBe(false);
    for (const file of data.files) {
      expect(
        file.state === DATA_STATES.ABSENT_IN_CLEAN_CHECKOUT || file.state === DATA_STATES.PRESENT_GITIGNORED_RUNTIME,
        file.name
      ).toBe(true);
    }
  });

  it("does not treat gitignored runtime files as a dirty checkout", () => {
    const synthetic = createSyntheticCatalog();
    try {
      const beforeStatus = execFileSync("git", ["-C", REPO, "status", "--porcelain"], { encoding: "utf8" });
      const data = checkProtectedDataIntegrity({ repoRoot: REPO });
      const repo = inspectRepositoryBaseline({ repoRoot: REPO });
      expect(data.ok).toBe(true);
      expect(data.hashVerified).toBe(false);
      expect(data.baselineState).toBe("VALID");
      expect(data.files.map((file) => file.name)).toEqual([...PROTECTED_FILES]);
      expect(repo.dirty).toBe(beforeStatus.trim().length > 0);
      expect(repo.wrote).toBe(false);
      for (const name of PROTECTED_FILES) {
        const rel = path.join("server/data", name);
        expect(beforeStatus.includes(rel), name).toBe(false);
        const ignored = execFileSync("git", ["-C", REPO, "check-ignore", "-q", "--", rel], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
        expect(ignored).toBe("");
        expect(() => execFileSync("git", ["-C", REPO, "ls-files", "--error-unmatch", "--", rel], { stdio: "pipe" })).toThrow();
        const file = data.files.find((row) => row.name === name);
        expect(file.ok).toBe(true);
        expect(file.hashVerified).toBe(false);
        expect([DATA_STATES.ABSENT_IN_CLEAN_CHECKOUT, DATA_STATES.PRESENT_GITIGNORED_RUNTIME]).toContain(file.state);
      }
      expect(synthetic.hashNow()).toBe(synthetic.hash);
      expect(synthetic.assertUnchanged()).toBe(true);
      const afterStatus = execFileSync("git", ["-C", REPO, "status", "--porcelain"], { encoding: "utf8" });
      expect(afterStatus).toBe(beforeStatus);
    } finally {
      synthetic.remove();
    }
  });

  it("accepts an existing file only when its SHA-256 matches the baseline", () => {
    const dir = tempDir();
    const hashes = writeFixtureSet(dir);
    const data = checkProtectedDataIntegrity({
      repoRoot: REPO,
      dataDir: dir,
      baselinePath: writeBaseline(tempDir(), hashes),
    });
    expect(data.ok).toBe(true);
    expect(data.hashVerified).toBe(true);
    expect(data.files.every((file) => file.state === DATA_STATES.PRESENT_AND_MATCHED)).toBe(true);
  });

  it("rejects an existing file whose SHA-256 does not match the baseline", () => {
    const dir = tempDir();
    const hashes = writeFixtureSet(dir, "customers.json");
    const data = checkProtectedDataIntegrity({
      repoRoot: REPO,
      dataDir: dir,
      baselinePath: writeBaseline(tempDir(), hashes),
    });
    expect(data.ok).toBe(false);
    expect(data.hashVerified).toBe(false);
    const drifted = data.files.find((file) => file.name === "customers.json");
    expect(drifted.state).toBe(DATA_STATES.PRESENT_AND_HASH_MISMATCH);
    expect(drifted.actual).not.toBe(drifted.expected);
    expect(data.files.filter((file) => file.name !== "customers.json").every((file) => file.state === DATA_STATES.PRESENT_AND_MATCHED)).toBe(true);
  });

  it("rejects an unreadable protected file", () => {
    const dir = tempDir();
    const hashes = writeFixtureSet(dir);
    const blocked = path.join(dir, "security-log.json");
    chmodSync(blocked, 0o000);
    try {
      const data = checkProtectedDataIntegrity({
        repoRoot: REPO,
        dataDir: dir,
        baselinePath: writeBaseline(tempDir(), hashes),
      });
      expect(data.ok).toBe(false);
      expect(data.files.find((file) => file.name === "security-log.json").state).toBe(DATA_STATES.UNREADABLE);
    } finally {
      chmodSync(blocked, 0o600);
    }
  });

  it("rejects an invalid baseline manifest", () => {
    const dir = tempDir();
    const cases = [
      path.join(dir, "missing.json"),
      path.join(dir, "broken.json"),
      path.join(dir, "empty-files.json"),
      path.join(dir, "bad-sha.json"),
    ];
    writeFileSync(cases[1], "{");
    writeFileSync(cases[2], JSON.stringify({ files: {} }));
    writeFileSync(cases[3], JSON.stringify({
      files: Object.fromEntries(PROTECTED_FILES.map((name) => [name, { sha256: "abcd" }])),
    }));
    for (const baselinePath of cases) {
      const data = checkProtectedDataIntegrity({
        repoRoot: REPO,
        dataDir: tempDir(),
        baselinePath,
      });
      expect(data.ok, baselinePath).toBe(false);
      expect(data.baselineState, baselinePath).toBe(DATA_STATES.INVALID_BASELINE);
      expect(data.hashVerified, baselinePath).toBe(false);
      expect(data.files.every((file) => file.state === DATA_STATES.INVALID_BASELINE), baselinePath).toBe(true);
    }
  });

  it("reads branch, HEAD, dirty state, and ancestry without changing the worktree", () => {
    const synthetic = createSyntheticCatalog();
    try {
      const beforeStatus = execFileSync("git", ["-C", REPO, "status", "--porcelain"], { encoding: "utf8" });
      const expectedHead = execFileSync("git", ["-C", REPO, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
      const expectedBranch = execFileSync("git", ["-C", REPO, "rev-parse", "--abbrev-ref", "HEAD"], { encoding: "utf8" }).trim();
      const self = inspectRepositoryBaseline({ repoRoot: REPO, ancestor: expectedHead });
      const other = inspectRepositoryBaseline({
        repoRoot: REPO,
        ancestor: "6e9d1926df05b4205748bc53b58fd9070c9c465a",
      });
      const refused = inspectRepositoryBaseline({ repoRoot: REPO, ancestor: "--hard" });
      expect(self.ok).toBe(true);
      expect(self.code).toBe("INSPECTED");
      expect(self.branch).toBe(expectedBranch);
      expect(self.head).toBe(expectedHead);
      expect(self.dirty).toBe(beforeStatus.trim().length > 0);
      expect(self.ancestor.isAncestor).toBe(true);
      expect(other.ancestor.isAncestor).toBe(false);
      expect(self.wrote).toBe(false);
      expect(self.destroyed).toBe(false);
      expect(refused.ancestor.isAncestor).toBe(false);
      expect(refused.wrote).toBe(false);
      const afterStatus = execFileSync("git", ["-C", REPO, "status", "--porcelain"], { encoding: "utf8" });
      expect(afterStatus).toBe(beforeStatus);
      expect(synthetic.hashNow()).toBe(synthetic.hash);
      expect(synthetic.assertUnchanged()).toBe(true);
      expect(process.env.BUZZARD_SALES_ENABLED).not.toBe("1");
    } finally {
      synthetic.remove();
    }
  });

  it("does not treat an unexplained missing file as safe", () => {
    const dir = tempDir();
    const hashes = writeFixtureSet(dir);
    rmSync(path.join(dir, "buzzard.db"));
    const data = checkProtectedDataIntegrity({
      repoRoot: REPO,
      dataDir: dir,
      baselinePath: writeBaseline(tempDir(), hashes),
    });
    expect(data.ok).toBe(false);
    expect(data.hashVerified).toBe(false);
    expect(data.files.find((file) => file.name === "buzzard.db").state).toBe(DATA_STATES.UNEXPECTEDLY_MISSING);
  });
});
