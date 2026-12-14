"use strict";

const { createArmyDesk } = require("./armies");
const { createHub, reviewHub } = require("../comms/centralHub");
const { createLaneBook, tokenFor } = require("../comms/laneIdentity");
const { assembleLocal } = require("../film/studio");
const { LIVE_HOME } = require("./runtime/autonomyBridge");

function census(factory, steps) {
  const rows = {};
  for (const agent of factory.list()) {
    const lane = rows[agent.department] || { defined: 0, runnable: 0, active: 0, waiting: 0, completedTasks: 0, tasks: [] };
    lane.defined += 1;
    if (agent.active !== false && (agent.permissions || []).includes("task.execute")) lane.runnable += 1;
    rows[agent.department] = lane;
  }
  for (const step of steps) {
    const lane = rows[step.army] || { defined: 0, runnable: 0, active: 0, waiting: 0, completedTasks: 0, tasks: [] };
    if (step.passed) lane.completedTasks += 1;
    lane.tasks.push({ task: step.task, code: step.code, qa: step.qa, security: step.security, passed: step.passed });
    rows[step.army] = lane;
  }
  const busy = factory.busyCount();
  for (const lane of Object.values(rows)) {
    lane.active = 0;
    lane.waiting = lane.runnable;
  }
  return { rows, defined: factory.definedCount(), runnable: factory.list().filter((agent) => agent.active !== false && agent.permissions.includes("task.execute")).length, active: busy };
}

function runActiveDesk(workforce, { root = process.cwd(), storePath = null, waveCap = 4, filmDir = null } = {}) {
  if (storePath && storePath.startsWith(LIVE_HOME)) return { ok: false, code: "LIVE_HOME_LOCKED", catalogWrite: false };
  const desk = createArmyDesk({
    security: workforce.security,
    queue: workforce.queue,
    factory: workforce.factory,
    memory: workforce.memory,
    root,
  });
  const drained = desk.drain(workforce.human, { waveCap });
  const book = createLaneBook();
  const hub = createHub({
    storePath,
    safeCap: waveCap,
    workforce,
    identities: { secret: "hub-local-test", book },
    root,
  });
  const signed = {
    idempotencyKey: "desk:cursor:1",
    from: "cursor",
    to: "hub",
    kind: "status",
    body: { text: "desk" },
  };
  signed.token = tokenFor("hub-local-test", signed);
  const cursor = hub.accept(signed);
  if (cursor.ok) {
    hub.deliver(cursor.message.id);
    hub.process(cursor.message.id);
  }
  const remote = { idempotencyKey: "desk:chatgpt:1", from: "chatgpt", to: "cursor", kind: "task", body: {} };
  remote.token = tokenFor("hub-local-test", remote);
  const chatgpt = hub.accept(remote);
  const held = hub.holdOutbound({ idempotencyKey: "desk:wa:1", body: { text: "rapor" } });
  const retried = hub.retryOutbound(held.row.id);
  const film = assembleLocal({ title: "Buzzard", root, outDir: filmDir });
  const steps = drained.steps.slice();
  if (drained.translation?.ok) {
    steps.push({
      army: "translation",
      task: "translation-guard",
      code: drained.translation.code,
      qa: drained.translation.qa,
      security: drained.translation.security,
      passed: true,
    });
  }
  const counts = census(workforce.factory, steps);
  const review = reviewHub({
    whatsappSent: 0,
    chatgptConnected: false,
    cursorLive: false,
    filmRendered: false,
    paid: false,
  });
  return {
    ok: drained.ok === true && cursor.ok === true && chatgpt.code === "BLOCKED_EXTERNAL_DEPENDENCY" && held.sent === false && retried.held === true && film.rendered === true && film.charactersComposited === false && counts.active === 0 && review.qa === "PASS" && review.security === "ESAT_PASS",
    code: drained.code,
    drained,
    counts,
    parallel: drained.peakConcurrent,
    queued: workforce.queue.list().filter((task) => task.state === "QUEUED" || task.state === "FAILED"),
    cursor: { code: cursor.code, networkConnected: false },
    chatgpt: { code: chatgpt.code, networkConnected: false, backgroundSession: false },
    whatsapp: { code: retried.code, sent: false, state: retried.row.state },
    film: { code: film.code, rendered: film.rendered, music: film.music, voiceover: film.voiceover, edit: film.edit, blocked: film.blocked, charactersComposited: false, spend: false },
    review,
    liveRunner: false,
    catalogWrite: false,
    paid: false,
  };
}

module.exports = { runActiveDesk, census };
