/**
 * Rule-based anomaly detection for Esat Bey.
 * Not an ML product and not a live SIEM.
 */
const { envelope } = require("./esatBeyEnvelope");

const THRESHOLDS = Object.freeze({
  failedAuthPerMinute: 12,
  apiCallsPerMinute: 80,
  deniedAccessPerMinute: 20,
  sanctionsHoldsPerMinute: 15,
  alertBurstPerMinute: 10,
});

const windows = new Map();

function observeAnomaly(metric, increment = 1) {
  const name = String(metric || "unknown");
  const now = Date.now();
  const list = (windows.get(name) || []).filter((stamp) => now - stamp < 60_000);
  const steps = Math.max(1, Number(increment) || 1);
  for (let i = 0; i < steps; i += 1) list.push(now);
  windows.set(name, list);
  const threshold = THRESHOLDS[name] || 50;
  const count = list.length;
  const anomalous = count > threshold;
  return envelope(!anomalous, {
    metric: name,
    count,
    threshold,
    anomalous,
    hold: anomalous,
    code: anomalous ? "ANOMALY_DETECTED" : "ANOMALY_NORMAL",
    ml: false,
    ruleBased: true,
    liveSiem: false,
  });
}

function resetAnomalies() {
  windows.clear();
}

module.exports = {
  THRESHOLDS,
  observeAnomaly,
  resetAnomalies,
};
