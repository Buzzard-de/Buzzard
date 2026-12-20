/**
 * G08 final-wave Pusat HTTP plugin.
 * Local dry-run status and report only. Never LIVE.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { envelope } = require("../lib/finalWave/envelope");
const { createFinalWavePusat } = require("../lib/pusat/finalWave");

let runtime = null;

function getRuntime() {
  if (runtime) return runtime;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-g08-http-"));
  runtime = createFinalWavePusat({ dir });
  return runtime;
}

function send(res, statusCode, body) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(statusCode).json(body);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

function statusPayload() {
  const wave = getRuntime();
  const status = wave.status();
  return envelope(true, {
    group: "G08",
    route: "/api/final-wave/pusat",
    mode: "status-report-only",
    hostedFactory: false,
    humanApprovalRequired: true,
    sessionAuthRequired: true,
    status: status,
  });
}

function reportPayload() {
  const wave = getRuntime();
  return envelope(true, {
    group: "G08",
    route: "/api/final-wave/pusat/report",
    mode: "status-report-only",
    report: wave.report(),
  });
}

function register(app) {
  app.get("/api/final-wave/pusat", (_req, res) => {
    send(res, 200, statusPayload());
  });
  app.get("/api/final-wave/pusat/status", (_req, res) => {
    send(res, 200, statusPayload());
  });
  app.get("/api/final-wave/pusat/report", (_req, res) => {
    send(res, 200, reportPayload());
  });
}

function closeRuntime() {
  if (runtime) {
    runtime.close();
    runtime = null;
  }
}

module.exports = {
  register,
  statusPayload,
  reportPayload,
  closeRuntime,
  live: false,
  dryRun: true,
};
