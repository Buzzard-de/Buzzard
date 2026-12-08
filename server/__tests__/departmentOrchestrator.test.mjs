import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { sampleChain } = require("../lib/workforce/departments/flow");
const { review } = require("../lib/workforce/autonomy/qa");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "data/vat-rate-status.json",
];

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));

function readyChain() {
  const sample = sampleChain();
  return {
    ...sample,
    customs: {
      ...sample.customs,
      documents: ["invoice", "packing_list", "origin_certificate"],
    },
  };
}

describe("department orchestrator", () => {
  it("routes the chain through factory agents, verified memory, qa, and esat", () => {
    const workforce = createWorkforce();
    const human = workforce.human;
    const chain = readyChain();
    const stale = workforce.memory.write(human, {
      scope: "department.chain",
      key: "happy:category",
      value: { categoryId: "bz.99", note: "ada@example.com" },
      department: "category",
      source: "stale-draft",
      confidence: 0.1,
    });
    expect(stale.entry.klass).toBe("TEMPORARY");
    expect(JSON.stringify(stale.entry.value)).not.toContain("ada@example.com");
    expect(workforce.memory.recall(workforce.factory.pick("product"), { scope: "department.chain", key: "happy:category" }).code).toBe("NOT_VERIFIED");

    const first = workforce.command.runChain(human, { chainId: "happy", chain });
    expect(first.code).toBe("CHAIN_READY");
    expect(first.qa.status).toBe("PASS");
    expect(first.security.code).toBe("ESAT_PASS");
    expect(first.catalogWrite).toBe(false);
    expect(first.chargeable).toBe(false);
    expect(first.steps.map((step) => step.department)).toEqual([
      "category", "product", "supplier", "seo", "marketing", "price", "stock", "customs", "customer", "locale", "order_simulation", "security", "analytics",
    ]);
    expect(workforce.factory.busyCount()).toBe(0);
    expect(workforce.memory.recall({ ...workforce.factory.pick("product"), kind: "agent" }, {
      scope: "department.chain",
      key: "happy:category",
    }).entry.value.categoryId).toBe("bz.01");
    expect(workforce.memory.read(human, { scope: "department.chain", key: "happy:category" }).code).toBe("NOT_PUBLISHED");
    expect(JSON.stringify(workforce.memory.versions)).not.toContain("@");
    expect(workforce.memory.write(human, { scope: "customer.private", key: "msg", value: "ada@example.com" }).code).toBe("CUSTOMER_PRIVATE_BLOCKED");

    const completed = workforce.factory.pick("product").performance.completed;
    const second = workforce.command.runChain(human, { chainId: "happy", chain });
    expect(second.code).toBe("CHAIN_READY");
    expect(second.steps.every((step) => step.skipped === true)).toBe(true);
    expect(workforce.factory.pick("product").performance.completed).toBe(completed);

    const weak = workforce.memory.write(human, {
      scope: "department.chain",
      key: "low",
      value: { categoryId: "bz.02" },
      retention: "VERIFIED",
      confidence: 0.1,
      department: "category",
      source: "weak",
    });
    expect(weak.entry.klass).toBe("VERIFIED");
    expect(workforce.memory.recall(human, { scope: "department.chain", key: "low" }).code).toBe("LOW_CONFIDENCE");
    const lesson = workforce.memory.recordFailure(human, { scope: "department.chain", key: "price-mismatch", reason: "MARKET_IDENTITY_MISMATCH", department: "price" });
    expect(lesson.ok).toBe(true);
    expect(workforce.memory.repeatBlocked(human, { scope: "department.chain", key: "price-mismatch" }).code).toBe("REPEAT_BLOCKED");
    expect(review({ producerId: "product_profile", reviewerId: "product_profile", result: { tests: [{ name: "unit", passed: true }] } }).code).toBe("SELF_APPROVAL_FORBIDDEN");
  });

  it("stops a broken contract, keeps an independent task runnable, and reaches the expert queue", () => {
    const workforce = createWorkforce();
    const human = workforce.human;
    const broken = readyChain();
    broken.product = { ...broken.product, categoryId: "bz.20" };
    const beside = { id: "beside-product", department: "product", specialty: "product", payload: { sku: "X", title: "Yan", categoryId: "bz.01" } };
    const stopped = workforce.command.runChain(human, { chainId: "retired", chain: broken, beside });
    expect(stopped.code).toBe("CHAIN_STOPPED");
    expect(stopped.stopped.department).toBe("category");
    expect(stopped.steps.map((step) => step.department)).toEqual(["category"]);
    const independent = workforce.queue.list().find((task) => task.idempotencyKey === "beside-product");
    expect(independent.state).toBe("QUEUED");
    const leased = workforce.queue.lease({ agentId: "product_profile", taskId: independent.id });
    expect(leased.ok).toBe(true);
    expect(workforce.queue.runningCount()).toBe(1);

    const again = workforce.command.runChain(human, { chainId: "retired", chain: broken });
    const third = workforce.command.runChain(human, { chainId: "retired", chain: broken });
    expect(third.code).toBe("EXPERT_QUEUE");
    expect(again.code).toBe("CHAIN_STOPPED");
    const held = workforce.queue.list().find((task) => task.idempotencyKey === "retired:category");
    expect(held.state).toBe("FAILED");
    expect(held.attempts).toBe(3);
    expect(workforce.command.runChain(human, { chainId: "retired", chain: broken }).code).toBe("EXPERT_QUEUE");
  });

  it("caps concurrent agents, scans gaps once, and recovers a crashed lease", () => {
    const workforce = createWorkforce();
    const human = workforce.human;
    expect(workforce.factory.planConcurrency(20)).toBe(6);
    for (let index = 0; index < 6; index += 1) {
      expect(workforce.factory.create(human, {
        id: `load_${index}`,
        specialty: "load",
        department: "product",
        permissions: ["task.execute", "memory.read"],
        scopes: ["department.chain"],
        temporary: true,
      }).ok).toBe(true);
    }
    const held = [];
    for (let index = 0; index < 6; index += 1) {
      const assigned = workforce.factory.assign({ specialty: "load", department: "product", taskKind: "load" });
      expect(assigned.ok).toBe(true);
      held.push(assigned.agent.id);
    }
    expect(workforce.factory.assign({ specialty: "load", department: "product" }).code).toBe("CAPACITY");
    expect(workforce.factory.release(held[0]).code).toBe("RELEASED");
    expect(workforce.factory.assign({ specialty: "load", department: "product" }).ok).toBe(true);
    for (const id of workforce.factory.list({ specialty: "load" }).map((agent) => agent.id)) workforce.factory.release(id);
    expect(workforce.factory.busyCount()).toBe(0);

    const gaps = [
      { id: "gap-order", priority: 9, human: true, commercial: true, acceptance: "Sales stay closed", department: "security" },
      { id: "gap-seo", priority: 5, acceptance: "SEO draft test passes", department: "seo", specialty: "seo" },
      { id: "gap-stock", priority: 1, acceptance: "Stock draft test passes", department: "stock", specialty: "stock" },
      { id: "gap-open", priority: 0, department: "product" },
    ];
    const scanned = workforce.command.scanGaps(human, gaps);
    expect(scanned.created.map((item) => item.id)).toEqual(["gap-order", "gap-seo", "gap-stock"]);
    expect(scanned.skipped.map((item) => item.code)).toContain("ACCEPTANCE_REQUIRED");
    const repeat = workforce.command.scanGaps(human, gaps);
    expect(repeat.created).toHaveLength(0);
    expect(repeat.skipped.every((item) => item.code === "ALREADY_PRESENT" || item.code === "ACCEPTANCE_REQUIRED")).toBe(true);

    const directory = mkdtempSync(path.join(tmpdir(), "buzzard-orch-"));
    const store = path.join(directory, "queue.json");
    try {
      const first = createWorkforce({ queueStore: store });
      const submitted = first.command.submit(first.human, { department: "category", payload: { categoryId: "bz.01", sourceText: "Bremsbelag" } });
      const agent = first.factory.pick("category");
      expect(first.queue.lease({ agentId: agent.id, taskId: submitted.task.id, ttlMs: 1 }).ok).toBe(true);
      const restarted = createWorkforce({ queueStore: store });
      expect(restarted.factory.busyCount()).toBe(0);
      expect(restarted.queue.recover(Date.now() + 1000).recovered).toBe(1);
      expect(restarted.queue.get(submitted.task.id).state).toBe("QUEUED");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }

    for (const file of protectedFiles) expect(hash(file)).toBe(before[file]);
  });
});
