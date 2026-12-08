"use strict";

const crypto = require("crypto");

const ARMY_LANES = Object.freeze([
  "product", "supplier", "price", "stock", "order", "finance",
  "logistics", "customs", "customer", "marketing", "security", "website",
]);

function createLaneBook() {
  const lanes = {
    suleyman: { kind: "human", networkConnected: false },
    whatsapp: { kind: "gateway", networkConnected: false, send: false },
    cursor: { kind: "bridge", networkConnected: false, liveSession: false },
    chatgpt: { kind: "bridge", networkConnected: false, backgroundSession: false },
    pusat: { kind: "avatar", networkConnected: false, photoreal: false },
    translation: { kind: "army", networkConnected: false, local: true },
    film: { kind: "workflow", networkConnected: false, local: true },
    hub: { kind: "hub", networkConnected: false, local: true },
  };
  for (const army of ARMY_LANES) lanes[army] = { kind: "army", networkConnected: false, local: true };
  return Object.freeze(lanes);
}

function tokenFor(secret, message) {
  return crypto.createHmac("sha256", String(secret)).update([message.from, message.to, message.kind, message.idempotencyKey].join("|")).digest("hex");
}

function identify(secret, message, book = createLaneBook()) {
  const lane = book[message.from];
  if (!lane) return { ok: false, code: "UNKNOWN_LANE", networkConnected: false };
  const expected = tokenFor(secret, message);
  const given = String(message.token || "");
  const match = given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!match) return { ok: false, code: "IDENTITY_MISMATCH", networkConnected: false };
  return { ok: true, code: "IDENTIFIED", lane, networkConnected: false };
}

module.exports = { createLaneBook, tokenFor, identify };
