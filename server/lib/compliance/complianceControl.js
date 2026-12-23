/**
 * Shared local sanctions/compliance checkpoints.
 * Reuses sanctionsAdapter. Never reports CLEAR without a live list.
 */
const crypto = require("crypto");
const { screen } = require("./sanctionsAdapter");

const CHECKPOINTS = Object.freeze(["country", "customer", "order"]);

function historyId() {
  return `cscr_${crypto.randomBytes(8).toString("hex")}`;
}

function failClosed(reason, extra = {}) {
  return {
    ok: false,
    decision: "UNKNOWN",
    clear: false,
    hold: true,
    liveLists: false,
    checkSucceeded: false,
    saleAllowed: false,
    code: reason,
    ...extra,
  };
}

function persistHistory(record) {
  try {
    const { db } = require("../db");
    db.prepare(`
      INSERT INTO compliance_screen_history(
        id, checkpoint, country, customer_id, order_id, decision, hold, clear_flag,
        live_lists, evidence_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      record.id,
      record.checkpoint,
      record.country || null,
      record.customerId || null,
      record.orderId || null,
      record.decision,
      record.hold ? 1 : 0,
      0,
      0,
      JSON.stringify(record.evidence || {})
    );
    return true;
  } catch {
    return false;
  }
}

function listHistory({ checkpoint, country, customerId, orderId, limit = 50 } = {}) {
  try {
    const { db } = require("../db");
    const clauses = [];
    const args = [];
    if (checkpoint) {
      clauses.push("checkpoint = ?");
      args.push(checkpoint);
    }
    if (country) {
      clauses.push("country = ?");
      args.push(String(country).toUpperCase());
    }
    if (customerId) {
      clauses.push("customer_id = ?");
      args.push(String(customerId));
    }
    if (orderId) {
      clauses.push("order_id = ?");
      args.push(String(orderId));
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return db
      .prepare(`SELECT * FROM compliance_screen_history ${where} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(...args, Math.min(Number(limit) || 50, 200));
  } catch {
    return [];
  }
}

function evaluateCheckpoint({
  checkpoint = "order",
  origin = "DE",
  destination,
  country,
  customer,
  customerId,
  orderId,
  product,
  endUser,
} = {}) {
  const point = CHECKPOINTS.includes(checkpoint) ? checkpoint : "order";
  const dest = destination || country || null;
  const party = endUser || customer || customerId || null;
  const productRef = product || (point === "country" ? "country-checkpoint" : null);

  let screened;
  try {
    screened = screen({
      origin,
      destination: dest,
      product: productRef,
      endUser: party,
    });
  } catch {
    const failed = failClosed("sanctions_check_unavailable", { checkpoint: point });
    persistHistory({
      id: historyId(),
      checkpoint: point,
      country: dest,
      customerId,
      orderId,
      decision: failed.decision,
      hold: true,
      evidence: { code: failed.code, liveLists: false },
    });
    return failed;
  }

  const listed = screened.decision === "BLOCKED";
  const result = {
    ok: false,
    checkpoint: point,
    country: dest ? String(dest).toUpperCase() : null,
    customerId: customerId || null,
    orderId: orderId || null,
    decision: listed ? "BLOCKED" : "UNKNOWN",
    clear: false,
    hold: true,
    liveLists: false,
    checkSucceeded: false,
    saleAllowed: false,
    sanctionsChecked: false,
    code: listed ? "LISTED_PARTY" : "sanctions_check_unavailable",
    adapter: {
      decision: screened.decision,
      clear: false,
      hold: true,
      liveLists: false,
    },
  };

  const stored = persistHistory({
    id: historyId(),
    checkpoint: point,
    country: result.country,
    customerId,
    orderId,
    decision: result.decision,
    hold: true,
    evidence: {
      code: result.code,
      liveLists: false,
      adapterDecision: screened.decision,
    },
  });
  result.historyRecorded = stored;
  if (!stored) {
    result.code = "sanctions_history_unavailable";
    result.hold = true;
    result.clear = false;
  }
  return result;
}

function evaluateCountryCheckpoint(country, extra = {}) {
  return evaluateCheckpoint({ checkpoint: "country", country, destination: country, ...extra });
}

function evaluateCustomerCheckpoint({ customerId, country, customer, endUser } = {}) {
  return evaluateCheckpoint({
    checkpoint: "customer",
    country,
    destination: country,
    customerId,
    customer,
    endUser: endUser || customer || customerId,
    product: "customer-checkpoint",
  });
}

function evaluateOrderCheckpoint({ orderId, country, customerId, customer, product, endUser } = {}) {
  return evaluateCheckpoint({
    checkpoint: "order",
    country,
    destination: country,
    orderId,
    customerId,
    customer,
    product: product || "order-checkpoint",
    endUser: endUser || customer || customerId || "UNKNOWN",
  });
}

function assertCheckpointClear(result) {
  if (!result || result.clear === true || result.checkSucceeded === true || result.liveLists === true) {
    return failClosed("sanctions_success_without_live_list");
  }
  return {
    allowed: false,
    blocked: true,
    hold: true,
    clear: false,
    code: result.code || "sanctions_check_unavailable",
    status: 403,
    decision: result.decision || "UNKNOWN",
    liveLists: false,
    checkSucceeded: false,
  };
}

module.exports = {
  CHECKPOINTS,
  evaluateCheckpoint,
  evaluateCountryCheckpoint,
  evaluateCustomerCheckpoint,
  evaluateOrderCheckpoint,
  assertCheckpointClear,
  listHistory,
};
