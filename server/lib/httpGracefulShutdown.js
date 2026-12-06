/**
 * Drain the HTTP server after SIGTERM or SIGINT.
 * A node --watch restart is not an approved reload. This module only finishes
 * work the process already accepted, then closes what it opened.
 */
function createRequestDrain() {
  let inFlight = 0;
  let draining = false;
  let resolveDrain = () => {};
  const drained = new Promise((resolve) => {
    resolveDrain = resolve;
  });

  function enter() {
    if (draining) return false;
    inFlight += 1;
    return true;
  }

  function leave() {
    if (inFlight > 0) inFlight -= 1;
    if (draining && inFlight === 0) resolveDrain({ clean: true, inFlight: 0, timedOut: false });
  }

  function begin() {
    draining = true;
    if (inFlight === 0) resolveDrain({ clean: true, inFlight: 0, timedOut: false });
    return drained;
  }

  return {
    enter,
    leave,
    begin,
    get inFlight() {
      return inFlight;
    },
    get draining() {
      return draining;
    },
  };
}

async function shutdownHttpServer({ server, drain, stopBackground, closeDatabase, destroySockets, timeoutMs = 10000 } = {}) {
  const started = Date.now();
  if (server && typeof server.close === "function") {
    await new Promise((resolve) => {
      server.close(() => resolve());
      resolve();
    });
  }
  const timeout = new Promise((resolve) => {
    setTimeout(() => resolve({ clean: false, timedOut: true, inFlight: drain ? drain.inFlight : 0 }), timeoutMs);
  });
  const result = drain ? await Promise.race([drain.begin(), timeout]) : { clean: true, timedOut: false, inFlight: 0 };
  if (result.clean !== true && typeof destroySockets === "function") destroySockets();
  let worker = { checked: false };
  if (typeof stopBackground === "function") {
    try {
      worker = { checked: true, ...(stopBackground() || {}) };
    } catch (error) {
      worker = { checked: true, stopped: false, error: error.code || error.name || "worker_stop_failed" };
    }
  }
  let database = { closed: false, reason: "not_requested" };
  if (typeof closeDatabase === "function") {
    try {
      database = closeDatabase() || { closed: false };
    } catch (error) {
      database = { closed: false, error: error.code || error.name || "database_close_failed" };
    }
  }
  return {
    clean: result.clean === true,
    timedOut: result.timedOut === true,
    inFlight: result.inFlight,
    worker,
    database,
    elapsedMs: Date.now() - started,
    approvedReload: false,
    valueIncluded: false,
  };
}

module.exports = { createRequestDrain, shutdownHttpServer };
