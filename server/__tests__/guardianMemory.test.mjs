import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const script = `
import json, os, sqlite3, sys
from pathlib import Path
sys.path.insert(0, os.environ["GUARDIAN_DIR"])
os.environ["BUZZARD_SALES_ENABLED"] = "0"
os.environ["BUZZARD_GUARDIAN_DB"] = os.environ["GUARDIAN_DB"]
os.environ["BUZZARD_BACKUP_DIR"] = os.environ["GUARDIAN_BACKUP"]
from buzzard_ai_guardian_max import BuzzardAIGuardian
root = Path(os.environ["GUARDIAN_DB"]).parent
g = BuzzardAIGuardian(Path(os.environ["GUARDIAN_DB"]))
g.dr.backup_dir = Path(os.environ["GUARDIAN_BACKUP"])
g.dr.backup_dir.mkdir(parents=True, exist_ok=True)
memory_id = g.memory.upsert("catalog", "brake", "Bremsscheibe stays local", "catalog", 1.0, ["part"])
row = g.memory.get("catalog", "brake")
try:
    g.memory.upsert("catalog", "secret", "api_key=should-not-store", "catalog")
    secret = "stored"
except ValueError:
    secret = "rejected"
audit = g.store.query("SELECT data_json FROM audit_log")
audit_text = "\\n".join(item["data_json"] for item in audit)
g.store.execute("UPDATE memory SET tags_json=? WHERE memory_id=?", ("{bad", memory_id))
damaged = g.memory.get("catalog", "brake")
try:
    g.approvals.assert_allowed("REAL_PAYMENT")
    payment = "allowed"
except PermissionError:
    payment = "blocked"
try:
    g.dr.restore_to("missing.sqlite3", str(root / "restored.sqlite3"), approval_id="ai_worker")
    restore = "allowed"
except PermissionError:
    restore = "blocked"
manifest = g.dr.backup("memory")
verified = g.dr.verify(manifest["backup_file"])
g.close()
print(json.dumps({
    "sales": os.environ["BUZZARD_SALES_ENABLED"],
    "memory": row.content if row else None,
    "secret": secret,
    "secretInAudit": "api_key=should-not-store" in audit_text,
    "damagedTags": list(damaged.tags) if damaged else None,
    "payment": payment,
    "restore": restore,
    "integrity": verified["integrity"],
    "db": str(Path(os.environ["GUARDIAN_DB"]).resolve()),
}))
`;

describe("guardian memory", () => {
  it("stores a record, rejects a secret, and blocks payment and restore", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-guardian-"));
    const child = spawnSync("python3", ["-c", script], {
      env: {
        ...process.env,
        BUZZARD_SALES_ENABLED: "0",
        GUARDIAN_DIR: path.join(process.cwd(), "intelligence"),
        GUARDIAN_DB: path.join(dir, "guardian.sqlite3"),
        GUARDIAN_BACKUP: path.join(dir, "backups"),
      },
      encoding: "utf8",
    });
    expect(child.status, child.stderr).toBe(0);
    const report = JSON.parse(child.stdout.trim().split("\n").pop());
    expect(report.sales).toBe("0");
    expect(report.memory).toBe("Bremsscheibe stays local");
    expect(report.secret).toBe("rejected");
    expect(report.secretInAudit).toBe(false);
    expect(report.damagedTags).toEqual([]);
    expect(report.payment).toBe("blocked");
    expect(report.restore).toBe("blocked");
    expect(report.integrity).toBe(true);
    expect(report.db.endsWith(`${path.sep}guardian.sqlite3`)).toBe(true);
    expect(report.db.endsWith(`${path.sep}buzzard_guardian.sqlite3`)).toBe(false);
  });
});
