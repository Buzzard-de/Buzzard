/**
 * Local dry Banu desk. Drafts only. No email, WhatsApp, refund, or order mutation.
 * History stays in an isolated temporary SQLite file. Catalog databases are refused.
 * Raw customer contact data is not stored.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_SYMLINK_HOPS = 32;
const INTENTS = Object.freeze([
  "order_status",
  "tracking",
  "return_status",
  "refund_status",
  "complaint",
  "faq",
]);

const TEMPLATES = Object.freeze({
  de: {
    faq: "Wir haben Ihre Nachricht erhalten und pruefen sie lokal.",
    tracking: "Die Sendung wird lokal geprueft. Es gibt keine Live-Verfolgung.",
    order_status: "Die Bestellung wird lokal geprueft.",
    return_status: "Die Rueckgabe wartet auf menschliche Freigabe.",
    refund_status: "Die Erstattung wartet auf menschliche Freigabe.",
    complaint: "Die Beschwerde wartet auf menschliche Freigabe.",
    missing_info: "Fuer diese Anfrage fehlen Angaben. Es wird nichts gesendet.",
  },
  en: {
    faq: "We received your message and will review it locally.",
    tracking: "The shipment is reviewed locally. There is no live tracking.",
    order_status: "The order is reviewed locally.",
    return_status: "The return is waiting for human approval.",
    refund_status: "The refund is waiting for human approval.",
    complaint: "The complaint is waiting for human approval.",
    missing_info: "This request is missing details. Nothing will be sent.",
  },
  tr: {
    faq: "Mesajiniz alindi ve yerel olarak incelenecek.",
    tracking: "Gonderi yerel olarak incelenir. Canli takip yoktur.",
    order_status: "Siparis yerel olarak incelenir.",
    return_status: "Iade insan onayini bekler.",
    refund_status: "Geri odeme insan onayini bekler.",
    complaint: "Sikayet insan onayini bekler.",
    missing_info: "Bu talep icin bilgi eksik. Hicbir gonderim yapilmaz.",
  },
});

function safetyFlags() {
  return {
    sent: false,
    emailSent: false,
    autoSendAuthorized: false,
    whatsappSent: false,
    externalNetworkCalled: false,
    live: false,
    productionDatabaseAccessed: false,
    refundStarted: false,
    orderChanged: false,
  };
}

function fail(code, extra = {}) {
  return { ok: false, code, ...safetyFlags(), ...extra };
}

function catalogPathStrings() {
  return [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve(process.cwd(), "server", "data", "buzzard.db"),
    "/workspace/server/data/buzzard.db",
    path.resolve("/workspace/server/data/buzzard.db"),
  ];
}

function catalogDirStrings() {
  return catalogPathStrings().map((candidate) => path.dirname(candidate));
}

function forbiddenBase(filePath) {
  const base = path.basename(String(filePath || ""));
  return !filePath || base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function matchesCatalogString(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  if (catalogPathStrings().includes(resolved) || catalogPathStrings().includes(String(filePath))) return true;
  if (resolved.includes(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) return true;
  if (catalogDirStrings().includes(resolved)) return true;
  return false;
}

function refuseDb() {
  const err = new Error("PRODUCTION_DB_LOCKED");
  err.code = "PRODUCTION_DB_LOCKED";
  throw err;
}

function inspectExisting(current) {
  try {
    return fs.lstatSync(current);
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    refuseDb();
  }
}

function resolveIsolatedDbPath(dbPath) {
  if (dbPath === undefined || dbPath === null) {
    return path.join(os.tmpdir(), `buzzard-banu-desk-${process.pid}.sqlite`);
  }
  if (!dbPath) refuseDb();
  let current = path.resolve(String(dbPath));
  const seen = new Set();

  for (let hop = 0; hop < MAX_SYMLINK_HOPS; hop += 1) {
    if (seen.has(current)) refuseDb();
    seen.add(current);
    if (forbiddenBase(current) || matchesCatalogString(current)) refuseDb();

    const stat = inspectExisting(current);
    if (!stat) {
      const parent = path.dirname(current);
      const parentStat = inspectExisting(parent);
      if (parentStat) {
        let parentReal = parent;
        try {
          parentReal = fs.realpathSync(parent);
        } catch {
          refuseDb();
        }
        if (matchesCatalogString(parentReal) || catalogDirStrings().includes(parentReal)) refuseDb();
        const projected = path.join(parentReal, path.basename(current));
        if (forbiddenBase(projected) || matchesCatalogString(projected)) refuseDb();
        return projected;
      }
      return current;
    }

    if (stat.isSymbolicLink()) {
      current = path.resolve(path.dirname(current), fs.readlinkSync(current));
      continue;
    }

    let real = current;
    try {
      real = fs.realpathSync(current);
    } catch {
      refuseDb();
    }
    if (forbiddenBase(real) || matchesCatalogString(real)) refuseDb();
    return real;
  }

  refuseDb();
}

function loadSqlite() {
  try {
    return require("better-sqlite3");
  } catch {
    return require(path.join(__dirname, "..", "..", "node_modules", "better-sqlite3"));
  }
}

function openStore(dbPath) {
  const resolved = resolveIsolatedDbPath(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.exec(`
    CREATE TABLE IF NOT EXISTS banu_drafts (
      message_hash TEXT PRIMARY KEY,
      intent TEXT NOT NULL,
      locale TEXT NOT NULL,
      draft_body TEXT NOT NULL,
      missing_info INTEGER NOT NULL,
      at TEXT NOT NULL
    );
  `);
  return { db, dbPath: resolved };
}

function classify(text = "") {
  const t = String(text).toLowerCase();
  if (t.includes("refund") || t.includes("erstatt") || t.includes("geri ödeme") || t.includes("geri odeme") || t.includes("iade ucret") || t.includes("rückerstatt")) {
    return "refund_status";
  }
  if (t.includes("return") || t.includes("retoure") || t.includes("iade")) return "return_status";
  if (t.includes("track") || t.includes("sendung") || t.includes("kargo") || t.includes("teslimat") || t.includes("lieferung") || t.includes("delivery")) {
    return "tracking";
  }
  if (t.includes("order") || t.includes("bestell") || t.includes("sipariş") || t.includes("siparis")) return "order_status";
  if (t.includes("complaint") || t.includes("beschwer") || t.includes("şikayet") || t.includes("sikayet")) return "complaint";
  return "faq";
}

function detectLocale(text = "") {
  const value = String(text);
  const lower = value.toLowerCase();
  if (/[ğüşöçıİ]/.test(value) || /iade|kargo|teslimat|sipariş|siparis|şikayet|sikayet/.test(lower)) return "tr";
  if (/[äöüß]/.test(lower) || /bestell|retoure|sendung|erstatt|beschwer|lieferung/.test(lower)) return "de";
  if (/[a-z]/i.test(value)) return "en";
  return "und";
}

function localeKey(locale, text) {
  if (TEMPLATES[locale]) return locale;
  const detected = detectLocale(text);
  return TEMPLATES[detected] ? detected : "de";
}

function missingFields(intent, facts = {}) {
  if (intent === "order_status" && !facts.orderId) return ["orderId"];
  if (intent === "tracking" && !facts.trackingId && !facts.orderId) return ["trackingId"];
  if ((intent === "return_status" || intent === "refund_status") && !facts.orderId) return ["orderId"];
  return [];
}

function messageHash(text, locale, intent, facts = {}) {
  const factKey = `${facts.orderId || ""}|${facts.trackingId || ""}`;
  return crypto.createHash("sha256").update(`${locale}|${intent}|${String(text || "").trim().toLowerCase()}|${factKey}`).digest("hex");
}

function persistDraft({ dbPath, hash, intent, locale, body, missing }) {
  const opened = openStore(dbPath);
  try {
    const existing = opened.db.prepare(`SELECT message_hash FROM banu_drafts WHERE message_hash = ?`).get(hash);
    if (existing) return { duplicate: true, dbPath: opened.dbPath };
    opened.db
      .prepare(
        `INSERT INTO banu_drafts (message_hash, intent, locale, draft_body, missing_info, at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(hash, intent, locale, body, missing ? 1 : 0, new Date().toISOString());
    return { duplicate: false, dbPath: opened.dbPath };
  } finally {
    opened.db.close();
  }
}

function handle({ text, locale = "de", facts = {}, dbPath, humanApproved = false } = {}) {
  if (!String(text || "").trim()) {
    return fail("EMPTY_INPUT", { text: "" });
  }
  const intent = classify(text);
  const lang = localeKey(locale, text);
  const missing = missingFields(intent, facts);
  const templateKey = missing.length ? "missing_info" : intent;
  const body = TEMPLATES[lang][templateKey] || TEMPLATES[lang].faq;
  const hash = messageHash(text, lang, intent, facts);

  let stored;
  try {
    stored = persistDraft({ dbPath, hash, intent, locale: lang, body, missing: missing.length > 0 });
  } catch (err) {
    return fail(err.code || "PRODUCTION_DB_LOCKED");
  }
  if (stored.duplicate) {
    return fail("DUPLICATE_MESSAGE", { intent, locale: lang, messageHash: hash, dbPath: stored.dbPath });
  }

  const gated = intent === "complaint" || intent === "return_status" || intent === "refund_status" || missing.length > 0;
  return {
    ok: missing.length === 0,
    code: missing.length ? "MISSING_INFO" : gated ? "HUMAN_GATE_REQUIRED" : "DRAFT_ONLY",
    intent,
    locale: lang,
    body,
    template: body,
    missing,
    escalated: intent === "complaint",
    guessed: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
    messageHash: hash,
    dbPath: stored.dbPath,
    channel: "draft",
    ...safetyFlags(),
  };
}

function draftEmail({ locale = "de", intent = "faq", facts = {}, text, dbPath, humanApproved = false } = {}) {
  const sourceText = String(text || intent || "").trim();
  const handled = handle({ text: sourceText, locale, facts, dbPath, humanApproved });
  const lang = TEMPLATES[locale] ? locale : handled.locale || "de";
  const template = TEMPLATES[lang][intent] || handled.body || TEMPLATES[lang].faq;
  return {
    ...handled,
    channel: "email_draft",
    locale: lang,
    template,
    body: handled.body || template,
    ...safetyFlags(),
  };
}

function sendEmail() {
  return fail("EMAIL_SEND_BLOCKED", { channel: "email" });
}

function sendWhatsapp() {
  return fail("WHATSAPP_SEND_BLOCKED", { channel: "whatsapp" });
}

module.exports = {
  classify,
  detectLocale,
  handle,
  draftEmail,
  sendEmail,
  sendWhatsapp,
  INTENTS,
  TEMPLATES,
  resolveIsolatedDbPath,
};
