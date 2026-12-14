"use strict";

const os = require("os");
const { Worker } = require("worker_threads");
const { ROLES, MAX_CONCURRENT } = require("./autonomy/roster");
const { DEPARTMENTS } = require("./departments");
const { review } = require("./autonomy/qa");
const { esatReview } = require("./departments/securityReview");

const MAIN_ARMIES = Object.freeze([
  "product", "supplier", "price", "stock", "order", "finance",
  "logistics", "customs", "customer", "marketing", "security", "website",
]);

const WORKER = `
const { parentPort, workerData } = require("worker_threads");
const end = Date.now() + workerData.ms;
let value = 0;
while (Date.now() < end) value = (value * 1664525 + 1013904223) >>> 0;
parentPort.postMessage(value);
`;

function runnable(agent) {
  return agent.active !== false && (agent.permissions || []).includes("task.execute");
}

function census(workforce, queue = []) {
  const agents = workforce.factory.list();
  const defined = agents.length;
  const able = agents.filter(runnable);
  const busy = workforce.factory.busyCount();
  const queued = queue.filter((task) => task.state === "QUEUED");
  const leased = queue.filter((task) => task.state === "LEASED");
  const expert = queue.filter((task) => task.state === "FAILED");
  const specialties = [...new Set(agents.map((agent) => agent.specialty))];
  const translation = agents.filter((agent) => agent.department === "translation");
  const subgroups = [...new Set(translation.map((agent) => agent.specialty))].filter((specialty) => specialty !== "translation");
  return {
    mainArmies: MAIN_ARMIES.length,
    lanes: MAIN_ARMIES.length + 1,
    departments: DEPARTMENTS.length,
    subgroups: subgroups.length,
    subgroupNames: subgroups,
    roles: ROLES.length,
    specialties: specialties.length,
    defined,
    runnable: able.length,
    active: busy,
    waiting: Math.max(0, able.length - busy),
    queued: queued.length,
    leased: leased.length,
    expert: expert.length,
    policyCap: workforce.factory.maxConcurrent,
    nameCap: workforce.factory.maxDefined,
    rosterCap: MAX_CONCURRENT,
  };
}

function wave(workers, ms) {
  const started = Date.now();
  const jobs = Array.from({ length: workers }, () => new Worker(WORKER, { eval: true, workerData: { ms } }));
  return Promise.all(jobs.map((job) => new Promise((resolve, reject) => {
    job.once("message", resolve);
    job.once("error", reject);
  }))).then(() => ({ workers, ms: Date.now() - started }));
}

async function measureHost(samples = [1, 2, 4, 8]) {
  const cpus = os.cpus().length;
  const burnMs = 60;
  const rows = [];
  for (const workers of samples) rows.push(await wave(workers, burnMs));
  const base = rows[0]?.ms || burnMs;
  const scored = rows.map((row) => ({
    workers: row.workers,
    ms: row.ms,
    efficiency: Number((base / Math.max(1, row.ms)).toFixed(2)),
  }));
  const knee = scored.reduce((best, row) => (row.efficiency >= 0.75 ? row.workers : best), 1);
  const safe = Math.min(MAX_CONCURRENT, cpus, knee);
  return {
    cpus,
    memoryBytes: os.totalmem(),
    gpu: false,
    samples: scored,
    knee,
    safe,
    policyCap: MAX_CONCURRENT,
    raised: false,
    code: cpus < MAX_CONCURRENT ? "HARDWARE_BELOW_POLICY" : "POLICY_RETAINS",
  };
}

function requestScale(workforce, wanted) {
  const before = workforce.factory.definedCount();
  const allowed = Math.min(workforce.factory.maxConcurrent, os.cpus().length);
  return {
    ok: false,
    code: "SCALE_REFUSED",
    wanted,
    definedBefore: before,
    definedAfter: workforce.factory.definedCount(),
    created: 0,
    concurrent: allowed,
    reason: "Naming more agents does not add workers. The cap stays at the measured CPU and the existing policy.",
    catalogWrite: false,
  };
}

function reviewCapacity(host, counts) {
  const started = Date.now();
  const result = {
    tests: [{
      name: "unit:capacity-not-raised",
      passed: host.raised === false && host.safe <= host.cpus && host.safe <= host.policyCap && counts.defined === counts.runnable,
    }],
    catalogWrite: false,
  };
  const qa = review({ producerId: "capacity_profile", reviewerId: "qa_independent", result });
  const security = esatReview({
    producerId: "capacity_profile",
    proposal: { catalogWrite: false, commercialStarted: false, chargeable: false, orderSent: false },
  });
  return {
    agentId: "capacity_profile",
    started,
    ended: Date.now(),
    ms: Date.now() - started,
    qa: qa.status,
    security: security.code,
  };
}

async function survey(workforce) {
  const counts = census(workforce, workforce.queue.list());
  const host = await measureHost();
  const scale = requestScale(workforce, 1000);
  const task = reviewCapacity(host, counts);
  return {
    ok: scale.created === 0 && scale.definedAfter === counts.defined && host.raised === false && task.qa === "PASS" && task.security === "ESAT_PASS",
    code: host.code,
    counts,
    host,
    scale,
    task,
    catalogWrite: false,
    paid: false,
  };
}

module.exports = { MAIN_ARMIES, census, measureHost, requestScale, survey };
