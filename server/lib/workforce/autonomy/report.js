"use strict";

const EXTERNAL_LIMITS = Object.freeze([
  "Makine uyurken veya kapalıyken işlemci ilerlemez.",
  "İşletim sistemi süreci sonlandırırsa yalnızca diske yazılmış kuyruk kalır.",
  "Ağ kesilirse yerel kuyruk sürer; uzaktaki Cursor turu gelmeyebilir.",
  "Model ağırlığı yokken çeviri MODEL_NOT_INSTALLED olarak kalır.",
  "Bellek sınırı aşılırsa yeni görev başlatılmaz.",
]);

function writeReport(snapshot) {
  const events = snapshot.events || [];
  const development = events.filter((event) => event.type !== "HEARTBEAT");
  const completed = (snapshot.tasks || []).filter((task) => task.status === "COMPLETED");
  const tested = completed.filter((task) => Array.isArray(task.tests) && task.tests.every((item) => item.passed === true));
  return {
    completed: completed.map((task) => ({
      id: task.id,
      title: task.title,
      startedAt: task.startedAt || null,
      finishedAt: task.finishedAt || null,
      files: task.files || [],
      tests: task.tests || [],
      qa: task.qa || null,
      humanRequired: false,
    })),
    failed: (snapshot.human || []).filter((task) => task.code === "TEST_FAILED"),
    pending: (snapshot.tasks || []).filter((task) => task.status === "READY").map((task) => task.id),
    running: (snapshot.tasks || []).filter((task) => task.status === "RUNNING").map((task) => task.id),
    human: (snapshot.human || []).map((task) => ({ id: task.id, code: task.code, attempts: task.attempts || 0, rootCause: task.rootCause || null })),
    scans: snapshot.scans || 0,
    testPassRate: completed.length ? Math.round((tested.length / completed.length) * 100) : 0,
    developmentEvents: development.length,
    heartbeatEvents: events.filter((event) => event.type === "HEARTBEAT").length,
    externalLimits: EXTERNAL_LIMITS,
    calendarLimit: null,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { writeReport, EXTERNAL_LIMITS };
