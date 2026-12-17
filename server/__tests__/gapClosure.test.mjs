import { describe, it, expect, beforeAll } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const submissionsDir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-contact-"));
process.env.CONTACT_SUBMISSIONS_PATH = path.join(submissionsDir, "submissions.json");

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function postContact(handler, body, ip = "203.0.113.10") {
  const res = mockRes();
  handler({ body, headers: { "x-forwarded-for": ip }, socket: {} }, res);
  return res;
}

describe("contact time trap", () => {
  let handler;

  beforeAll(() => {
    const plugin = require("../plugins/contactStoragePlugin.js");
    const routes = {};
    plugin.register({
      post(route, fn) {
        routes[route] = fn;
      },
      get() {},
    });
    handler = routes["/api/contact"];
  });

  it("rejects a missing timestamp and a filled honeypot without storing the honeypot", () => {
    const missing = postContact(handler, { name: "Ada", email: "ada@example.com", message: "Hallo" }, "203.0.113.21");
    expect(missing.statusCode).toBe(400);
    expect(missing.body.code).toBe("time_trap");

    const bot = postContact(
      handler,
      { name: "Bot", email: "bot@example.com", message: "spam", _honey: "filled", _formStarted: Date.now() - 5000 },
      "203.0.113.22"
    );
    expect(bot.statusCode).toBe(200);
    const stored = fs.existsSync(process.env.CONTACT_SUBMISSIONS_PATH)
      ? JSON.parse(fs.readFileSync(process.env.CONTACT_SUBMISSIONS_PATH, "utf8"))
      : [];
    expect(stored.some((row) => row.email === "bot@example.com")).toBe(false);
  });

  it("accepts a person who spent long enough on the form", () => {
    const res = postContact(
      handler,
      {
        name: "Ada Lovelace",
        email: "ada@example.com",
        message: "Bitte um Beratung zur Bremsscheibe.",
        _formStarted: Date.now() - 4000,
      },
      "203.0.113.23"
    );
    expect(res.statusCode).toBe(200);
    const stored = JSON.parse(fs.readFileSync(process.env.CONTACT_SUBMISSIONS_PATH, "utf8"));
    expect(stored.some((row) => row.email === "ada@example.com")).toBe(true);
  });

  it("does not write the person's name, email, or message to the log", () => {
    const lines = [];
    const original = console.log;
    console.log = (...args) => {
      lines.push(args.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(" "));
    };
    const name = "Mia Muster";
    const email = "mia.muster@example.invalid";
    const message = "Nur ein lokaler Formularcheck.";
    try {
      const res = postContact(
        handler,
        { name, email, message, _formStarted: Date.now() - 4000 },
        "203.0.113.25"
      );
      expect(res.statusCode).toBe(200);
    } finally {
      console.log = original;
    }
    const blob = lines.join("\n");
    expect(blob).not.toContain(name);
    expect(blob).not.toContain(email);
    expect(blob).not.toContain(message);
    const stored = JSON.parse(fs.readFileSync(process.env.CONTACT_SUBMISSIONS_PATH, "utf8"));
    expect(stored.some((row) => row.email === email)).toBe(true);
  });

  it("rejects a submission that arrives too fast", () => {
    const res = postContact(
      handler,
      { name: "Ada", email: "fast@example.com", message: "Schnell", _formStarted: Date.now() },
      "203.0.113.24"
    );
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe("time_trap");
  });
});

describe("webhook signatures", () => {
  const secret = "test-webhook-secret";
  const webhookFoundation = require("../lib/commerce/webhookFoundation.js");

  function sign(body) {
    return crypto.createHmac("sha256", secret).update(body).digest("hex");
  }

  it("rejects a missing or invalid signature and creates no payment", () => {
    const missing = webhookFoundation.handleWebhook({
      provider: "stripe",
      eventId: `evt_missing_${Date.now()}`,
      eventType: "payment_intent.succeeded",
      rawBody: "{}",
      signature: "",
      secret,
    });
    expect(missing.status).toBe(401);
    expect(missing.orderCreated).toBe(false);
    expect(missing.paymentCreated).toBe(false);

    const invalid = webhookFoundation.handleWebhook({
      provider: "stripe",
      eventId: `evt_bad_${Date.now()}`,
      eventType: "payment_intent.succeeded",
      rawBody: "{}",
      signature: "deadbeef",
      secret,
    });
    expect(invalid.code).toBe("invalid_signature");
    expect(invalid.paymentCreated).toBe(false);
  });

  it("accepts a valid signature as mock while sales stay locked and ignores the replay", () => {
    const rawBody = JSON.stringify({ type: "payment_intent.succeeded" });
    const eventId = `evt_ok_${crypto.randomBytes(4).toString("hex")}`;
    const first = webhookFoundation.handleWebhook({
      provider: "stripe",
      eventId,
      eventType: "payment_intent.succeeded",
      rawBody,
      signature: sign(rawBody),
      secret,
    });
    expect(first.verified).toBe(true);
    expect(first.orderCreated).toBe(false);
    expect(first.paymentCreated).toBe(false);
    expect(first.live).toBe(false);
    expect(first.code).toBe("webhook_blocked");

    const replay = webhookFoundation.handleWebhook({
      provider: "stripe",
      eventId,
      eventType: "payment_intent.succeeded",
      rawBody,
      signature: sign(rawBody),
      secret,
    });
    expect(replay.duplicate).toBe(true);
    expect(replay.paymentCreated).toBe(false);
  });

  it("rejects a stale provider timestamp", () => {
    const rawBody = "{}";
    const stamp = Math.floor(Date.now() / 1000) - 600;
    const v1 = crypto.createHmac("sha256", secret).update(`${stamp}.${rawBody}`).digest("hex");
    const result = webhookFoundation.handleWebhook({
      provider: "stripe",
      eventId: `evt_stale_${Date.now()}`,
      eventType: "test",
      rawBody,
      signature: `t=${stamp},v1=${v1}`,
      secret,
    });
    expect(result.code).toBe("invalid_signature");
  });
});

describe("rate limit store", () => {
  it("denies the request when the counter store is unavailable", () => {
    const { takeSlot, getStoreInfo } = require("../lib/rateLimitStore.js");
    const denied = takeSlot(null, Date.now(), 1000, 5);
    expect(denied.limited).toBe(true);
    expect(denied.reason).toBe("store_unavailable");
    const info = getStoreInfo();
    expect(info.live).toBe(false);
    expect(info.restartRisk === "MEMORY_RESETS_ON_RESTART" || info.restartRisk === "FILE_PERSISTED").toBe(true);
  });
});

describe("carrier label purchase", () => {
  it("does not buy a label or call a carrier while sales are locked", () => {
    const { purchaseLabel, CARRIER_IDS } = require("../lib/logistics/shippingConnectorRegistry.js");
    for (const carrierId of CARRIER_IDS) {
      const result = purchaseLabel({ carrierId, salesEnabled: false });
      expect(result.code).toBe("SALES_LOCKED");
      expect(result.requestSent).toBe(false);
      expect(result.labelPurchased).toBe(false);
      expect(result.live).toBe(false);
    }
    const open = purchaseLabel({ carrierId: "dhl", salesEnabled: true });
    expect(open.requestSent).toBe(false);
    expect(open.labelPurchased).toBe(false);
    expect(open.live).toBe(false);
    expect(open.mode === "MOCK" || open.mode === "CONFIGURED_NOT_LIVE").toBe(true);
  });
});
