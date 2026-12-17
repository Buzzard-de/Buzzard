import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";

const renderYaml = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../render.yaml"),
  "utf8"
);

function serviceBlock(name) {
  const marker = `\n    name: ${name}\n`;
  const start = renderYaml.indexOf(marker);
  if (start < 0) throw new Error(`missing service ${name}`);
  const next = renderYaml.indexOf("\n  - type:", start + marker.length);
  return renderYaml.slice(start, next === -1 ? undefined : next);
}

describe("phase 5 deploy isolation", () => {
  it("keeps orchestrator and guardian off automatic deploys", () => {
    for (const name of ["buzzard-intelligence", "buzzard-orchestrator", "buzzard-guardian"]) {
      const block = serviceBlock(name);
      expect(block).toContain("autoDeployTrigger: off");
      expect(block).not.toContain("autoDeployTrigger: commit");
      expect(block).toContain("plan: free");
    }
  });

  it("leaves the API disk and sales lock unchanged", () => {
    const api = serviceBlock("buzzard-api");
    expect(api).toContain("mountPath: /var/data");
    expect(api).toContain('value: "0"');
    expect(api).toContain("autoDeployTrigger: commit");
    const guardian = serviceBlock("buzzard-guardian");
    expect(guardian).toContain("/tmp/buzzard_guardian.sqlite3");
    expect(guardian).toContain("/tmp/guardian_backups");
    expect(serviceBlock("buzzard-orchestrator")).toContain("/tmp/buzzard_orchestrator.db");
  });
});
