/**
 * Local AI communication bus for Pusat.
 * Durable records stay on a temp JSON file. Messages never approve commercial actions.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { assertTempDurablePath } = require("./isolation");
const { pusatOk, pusatFail } = require("./result");

function createCommunicationBus({ filePath } = {}) {
  const resolved = assertTempDurablePath(filePath);
  const messages = [];

  function persist() {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, JSON.stringify(messages, null, 2));
  }

  function load() {
    if (!fs.existsSync(resolved)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(resolved, "utf8"));
      if (Array.isArray(parsed)) {
        messages.length = 0;
        for (const row of parsed) messages.push(row);
      }
    } catch {
      messages.length = 0;
    }
  }

  load();

  function send({ from, to, kind = "NOTE", body, correlationId = null, taskId = null } = {}) {
    const sender = String(from || "").trim();
    const recipient = String(to || "").trim();
    const text = String(body || "").trim();
    if (!sender || !recipient) return pusatFail("COMMUNICATION_IDENTITY_REQUIRED", "from and to are required");
    if (!text) return pusatFail("COMMUNICATION_BODY_REQUIRED", "message body is required");
    const message = {
      messageId: `msg_${crypto.randomBytes(6).toString("hex")}`,
      from: sender,
      to: recipient,
      kind: String(kind || "NOTE"),
      body: text,
      correlationId: correlationId || `corr_${crypto.randomBytes(4).toString("hex")}`,
      taskId: taskId || null,
      createdAt: new Date().toISOString(),
      live: false,
      dryRun: true,
    };
    messages.push(message);
    persist();
    return pusatOk(message, "MESSAGE_RECORDED");
  }

  function inbox(agentId) {
    const id = String(agentId || "").trim();
    if (!id) return pusatFail("COMMUNICATION_IDENTITY_REQUIRED", "agentId is required");
    return pusatOk(messages.filter((row) => row.to === id || row.from === id));
  }

  function thread(correlationId) {
    const id = String(correlationId || "").trim();
    if (!id) return pusatFail("CORRELATION_REQUIRED", "correlationId is required");
    return pusatOk(messages.filter((row) => row.correlationId === id));
  }

  return {
    send,
    inbox,
    thread,
    list: () => messages.slice(),
    filePath: resolved,
    close: () => persist(),
    live: false,
  };
}

module.exports = { createCommunicationBus };
