const crypto = require("crypto");
const { db } = require("./db");
const marketCountries = require("../../data/buzzard_europe_countries.json");
const { EU27, evaluateCountrySupportGate, SUPPORTED_STOREFRONT_LOCALES } = require("./commerce/eu27ReadinessGates");

const HUMAN_CATEGORIES = new Set([
  "refund",
  "return",
  "deletion",
  "privacy",
  "legal",
  "payment",
  "complaint",
]);

function isEnabled() {
  return process.env.BUZZARD_CUSTOMER_SUPPORT !== "0" && process.env.BUZZARD_DB_ENABLED !== "0";
}

function supportUnavailable() {
  return {
    error: "support_unavailable",
    code: "support_unavailable",
    status: 503,
    liveStaff: false,
    responseSla: "UNKNOWN",
  };
}

function withSupport(handler) {
  if (!isEnabled()) return supportUnavailable();
  try {
    return handler();
  } catch {
    return {
      error: "support_error",
      code: "support_unavailable",
      status: 503,
      liveStaff: false,
      responseSla: "UNKNOWN",
    };
  }
}

function routeSupportRequest({ country, language } = {}) {
  const code = String(country || "").trim().toUpperCase();
  if (!code) {
    return {
      country: "UNKNOWN",
      language: language || "UNKNOWN",
      routed: false,
      officialLocaleMissing: false,
    liveStaff: false,
    hours: "UNKNOWN",
    owner: "UNKNOWN",
    staff: "UNKNOWN",
    supportAddress: "UNKNOWN",
    responseSla: "UNKNOWN",
    requiresHuman: true,
    reason: "country_missing",
    };
  }
  if (!EU27.includes(code)) {
    return {
      country: code,
      language: language || "UNKNOWN",
      routed: false,
      officialLocaleMissing: false,
      liveStaff: false,
      hours: "UNKNOWN",
      owner: "UNKNOWN",
      staff: "UNKNOWN",
      supportAddress: "UNKNOWN",
      responseSla: "UNKNOWN",
      requiresHuman: true,
      reason: "country_not_eu27",
    };
  }
  const market = marketCountries.find((row) => row.code === code) || null;
  const gate = evaluateCountrySupportGate(code);
  const requested = String(language || market?.language || "").trim().toLowerCase();
  const localePresent = Boolean(requested && SUPPORTED_STOREFRONT_LOCALES.includes(requested));
  return {
    country: code,
    language: localePresent ? requested : market?.language || "UNKNOWN",
    marketLanguage: market?.language || null,
    routed: Boolean(market?.language),
    localePresent,
    officialLocaleMissing: gate.officialLocaleMissing,
    liveStaff: false,
    hours: "UNKNOWN",
    owner: "UNKNOWN",
    staff: "UNKNOWN",
    supportAddress: "UNKNOWN",
    responseSla: "UNKNOWN",
    requiresHuman: gate.officialLocaleMissing || !localePresent,
    reason: gate.officialLocaleMissing ? "official_locale_missing" : localePresent ? null : "requested_locale_missing",
  };
}

function customerOwnsOrder(userId, orderNumber) {
  if (!userId || !orderNumber) return false;
  const uid = String(userId);
  try {
    const oms = db.prepare("SELECT customer_id FROM oms_orders WHERE order_number = ?").get(orderNumber);
    if (oms && oms.customer_id != null && String(oms.customer_id) === uid) return true;
  } catch {
    /* table may be empty */
  }
  try {
    const commerce = db.prepare("SELECT customer_id FROM commerce_orders WHERE id = ?").get(orderNumber);
    if (commerce && commerce.customer_id != null && String(commerce.customer_id) === uid) return true;
  } catch {
    /* table may be empty */
  }
  const ticket = db
    .prepare("SELECT id FROM tickets WHERE order_number = ? AND user_id = ?")
    .get(orderNumber, userId);
  return Boolean(ticket);
}

function ticketNumber() {
  return `BZ-SUP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function notify(userId, channel, type, subject, body) {
  const status = channel === "in_app" ? "unread" : "queued";
  db.prepare(
    `INSERT INTO notifications(user_id, type, title, message, channel, status, subject, body)
     VALUES(?,?,?,?,?,?,?,?)`
  ).run(userId, type, subject, body, channel, status, subject, body);
}

function createTicket(userId, body = {}) {
  return withSupport(() => {
    if (!body.subject || !body.message) {
      return { error: "Subject and message required", status: 400 };
    }
    const routing = routeSupportRequest({ country: body.country || body.countryCode, language: body.language });
    const category = String(body.category || "general").toLowerCase();
    const requiresHuman = HUMAN_CATEGORIES.has(category) || routing.requiresHuman === true;
    const number = ticketNumber();
    const info = db
      .prepare(
        `INSERT INTO tickets(ticket_number, user_id, order_number, subject, category, priority, country_code, language, requires_human, auto_reply_limited)
         VALUES(?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        number,
        userId,
        body.orderNumber || null,
        body.subject,
        category,
        body.priority || "normal",
        routing.country,
        routing.language,
        requiresHuman ? 1 : 0,
        1
      );
    db.prepare(
      `INSERT INTO ticket_messages(ticket_id, user_id, sender_type, message) VALUES(?,?,?,?)`
    ).run(info.lastInsertRowid, userId, "customer", body.message);
    notify(
      userId,
      "in_app",
      "ticket_created",
      "Support request received",
      `Ticket ${number} was recorded. This automatic receipt is not a live staff reply and does not promise a response time.`
    );
    return {
      id: info.lastInsertRowid,
      ticketNumber: number,
      status: "open",
      country: routing.country,
      language: routing.language,
      routing,
      requiresHuman,
      autoReplyLimited: true,
      liveStaff: false,
      hours: "UNKNOWN",
      owner: "UNKNOWN",
      staff: "UNKNOWN",
      supportAddress: "UNKNOWN",
      responseSla: "UNKNOWN",
    };
  });
}

function listUserTickets(userId) {
  return withSupport(() => db.prepare("SELECT * FROM tickets WHERE user_id = ? ORDER BY id DESC").all(userId));
}

function getUserTicket(userId, ticketId) {
  return withSupport(() => {
    const ticket = db
      .prepare("SELECT * FROM tickets WHERE id = ? AND user_id = ?")
      .get(ticketId, userId);
    if (!ticket) return null;
    const messages = db
      .prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id")
      .all(ticket.id);
    return { ticket, messages };
  });
}

function addCustomerMessage(userId, ticketId, message) {
  return withSupport(() => {
    if (!message) return { error: "Message required", status: 400 };
    const ticket = db
      .prepare("SELECT * FROM tickets WHERE id = ? AND user_id = ?")
      .get(ticketId, userId);
    if (!ticket) return { error: "Ticket not found", status: 404 };
    db.prepare(
      `INSERT INTO ticket_messages(ticket_id, user_id, sender_type, message) VALUES(?,?,?,?)`
    ).run(ticket.id, userId, "customer", message);
    db.prepare("UPDATE tickets SET status = 'open', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
      ticket.id
    );
    return { ok: true, liveStaff: false, autoReplyLimited: true };
  });
}

function listOrderTracking(userId, orderNumber) {
  return withSupport(() => {
    if (!customerOwnsOrder(userId, orderNumber)) {
      return { error: "Order not found", status: 404, events: [] };
    }
    const events = db
      .prepare(
        "SELECT * FROM tracking_events WHERE order_number = ? ORDER BY event_time DESC, id DESC"
      )
      .all(orderNumber);
    return {
      orderNumber,
      events,
      liveTracking: false,
      trackingNumber: events.find((row) => row.tracking_number)?.tracking_number || null,
    };
  });
}

function listTicketsAdmin() {
  return db
    .prepare(
      `SELECT * FROM tickets
       ORDER BY CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, id DESC`
    )
    .all();
}

function getTicketAdmin(ticketId) {
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId);
  if (!ticket) return null;
  const messages = db
    .prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id")
    .all(ticket.id);
  return { ticket, messages };
}

function replyTicketAdmin(adminUserId, ticketId, message) {
  if (!message) return { error: "Message required", status: 400 };
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId);
  if (!ticket) return { error: "Ticket not found", status: 404 };
  db.prepare(
    `INSERT INTO ticket_messages(ticket_id, user_id, sender_type, message) VALUES(?,?,?,?)`
  ).run(ticket.id, adminUserId, "admin", message);
  db.prepare(
    "UPDATE tickets SET status = 'waiting_customer', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(ticket.id);
  if (ticket.user_id) {
    notify(
      ticket.user_id,
      "in_app",
      "ticket_reply",
      "Buzzard Support",
      `A new reply was added to ticket ${ticket.ticket_number}.`
    );
  }
  return { ok: true };
}

function updateTicketAdmin(ticketId, body = {}) {
  db.prepare(
    `UPDATE tickets
     SET status = COALESCE(?, status),
         priority = COALESCE(?, priority),
         category = COALESCE(?, category),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(body.status || null, body.priority || null, body.category || null, ticketId);
  return { ok: true };
}

function createTrackingEvent(body = {}) {
  return withSupport(() => {
    if (!body.orderNumber || !body.status) {
      return { error: "orderNumber and status required", status: 400 };
    }
    return {
      error: "Live tracking is not available",
      code: "tracking_not_live",
      status: 403,
      created: false,
      trackingNumber: null,
      liveCarrier: false,
      fakeTrackingGenerated: false,
    };
  });
}

function applyAutomaticSupportAction(ticketId, action) {
  return withSupport(() => {
    const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId);
    if (!ticket) return { error: "Ticket not found", status: 404 };
    const blockedActions = new Set(["refund", "delete", "close_legal", "promise_sla", "claim_staff"]);
    if (ticket.requires_human || blockedActions.has(String(action || ""))) {
      return {
        error: "human_approval_required",
        code: "human_approval_required",
        status: 403,
        applied: false,
        liveStaff: false,
        autoReplyLimited: true,
      };
    }
    return {
      applied: false,
      code: "auto_action_limited",
      liveStaff: false,
      responseSla: "UNKNOWN",
    };
  });
}

function queueEmailNotification(body = {}) {
  if (!body.userId || !body.subject || !body.body) {
    return { error: "userId, subject and body required", status: 400 };
  }
  notify(body.userId, "email", body.type || "general", body.subject, body.body);
  return { queued: true, providerConfigured: Boolean(process.env.EMAIL_PROVIDER_URL) };
}

function queueWhatsAppNotification(body = {}) {
  if (!body.userId || !body.body) {
    return { error: "userId and body required", status: 400 };
  }
  notify(body.userId, "whatsapp", body.type || "general", "Buzzard WhatsApp", body.body);
  return { queued: true, providerConfigured: Boolean(process.env.WHATSAPP_API_URL) };
}

function listSupportTemplates() {
  return db.prepare("SELECT * FROM support_templates WHERE active = 1 ORDER BY id").all();
}

function getCustomerSupportStatus() {
  if (!isEnabled()) return supportUnavailable();
  return {
    version: "1.2.0",
    enabled: isEnabled(),
    liveStaff: false,
    responseSla: "UNKNOWN",
    autoReplyLimited: true,
    totals: {
      tickets: db.prepare("SELECT COUNT(*) n FROM tickets").get().n,
      openTickets: db.prepare("SELECT COUNT(*) n FROM tickets WHERE status = 'open'").get().n,
      ticketMessages: db.prepare("SELECT COUNT(*) n FROM ticket_messages").get().n,
      trackingEvents: db.prepare("SELECT COUNT(*) n FROM tracking_events").get().n,
      supportTemplates: db.prepare("SELECT COUNT(*) n FROM support_templates WHERE active = 1").get().n,
      queuedNotifications: db
        .prepare("SELECT COUNT(*) n FROM notifications WHERE status = 'queued'")
        .get().n,
    },
  };
}

module.exports = {
  isEnabled,
  routeSupportRequest,
  createTicket,
  listUserTickets,
  getUserTicket,
  addCustomerMessage,
  listOrderTracking,
  listTicketsAdmin,
  getTicketAdmin,
  replyTicketAdmin,
  updateTicketAdmin,
  createTrackingEvent,
  applyAutomaticSupportAction,
  queueEmailNotification,
  queueWhatsAppNotification,
  listSupportTemplates,
  getCustomerSupportStatus,
};
