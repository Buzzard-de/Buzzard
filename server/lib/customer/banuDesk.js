/**
 * Banu Hanım desk — classifies inquiries; money actions stay gated.
 */
const { reply, refund, HIGH_RISK } = require("../buzzardNative/core/specialists/banuEngine");
const { track } = require("../logistics/carrierAdapter");
const { send } = require("../comms/whatsappSandbox");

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
  },
  en: {
    faq: "We received your message and will review it locally.",
    tracking: "The shipment is reviewed locally. There is no live tracking.",
    order_status: "The order is reviewed locally.",
    return_status: "The return is waiting for human approval.",
    refund_status: "The refund is waiting for human approval.",
    complaint: "The complaint is waiting for human approval.",
  },
  tr: {
    faq: "Mesajiniz alindi ve yerel olarak incelenecek.",
    tracking: "Gonderi yerel olarak incelenir. Canli takip yoktur.",
    order_status: "Siparis yerel olarak incelenir.",
    return_status: "Iade insan onayini bekler.",
    refund_status: "Geri odeme insan onayini bekler.",
    complaint: "Sikayet insan onayini bekler.",
  },
  ar: {
    faq: "تم استلام رسالتك وستراجع محليا.",
    tracking: "تراجع الشحنة محليا. لا يوجد تتبع مباشر.",
    order_status: "يراجع الطلب محليا.",
    return_status: "الإرجاع بانتظار موافقة بشرية.",
    refund_status: "الاسترداد بانتظار موافقة بشرية.",
    complaint: "الشكوى بانتظار موافقة بشرية.",
  },
});

function classify(text = "") {
  const t = String(text).toLowerCase();
  if (t.includes("refund") || t.includes("erstatt") || t.includes("geri ödeme") || t.includes("geri odeme") || t.includes("استرداد")) return "refund_status";
  if (t.includes("return") || t.includes("retoure") || t.includes("iade") || t.includes("إرجاع")) return "return_status";
  if (t.includes("track") || t.includes("sendung") || t.includes("kargo") || t.includes("teslimat") || t.includes("شحن")) return "tracking";
  if (t.includes("order") || t.includes("bestell") || t.includes("sipariş") || t.includes("siparis") || t.includes("طلب")) return "order_status";
  if (t.includes("complaint") || t.includes("beschwer") || t.includes("şikayet") || t.includes("sikayet") || t.includes("شكوى")) return "complaint";
  return "faq";
}

function detectLocale(text = "") {
  const value = String(text);
  if (/[\u0600-\u06FF]/.test(value)) return "ar";
  const lower = value.toLowerCase();
  if (/[ğüşöçıİ]/.test(value) || /iade|kargo|teslimat|sipariş|siparis|şikayet|sikayet/.test(lower)) return "tr";
  if (/[äöüß]/.test(lower) || /bestell|retoure|sendung|erstatt|beschwer/.test(lower)) return "de";
  if (/[a-z]/i.test(value)) return "en";
  return "und";
}

function draftEmail({ locale = "de", intent = "faq", facts = {} } = {}) {
  const handled = handle({ text: intent, locale, facts });
  const localeKey = TEMPLATES[locale] ? locale : "de";
  const template = TEMPLATES[localeKey][intent] || TEMPLATES[localeKey].faq;
  return {
    ...handled,
    channel: "email_draft",
    sent: false,
    autoSendAuthorized: false,
    locale: localeKey,
    template,
    body: template,
  };
}

function handle({ text, locale = "de", facts = {} } = {}) {
  if (!String(text || "").trim()) {
    return { ok: false, code: "EMPTY_INPUT", sent: false, text: "" };
  }
  const intent = classify(text);
  if (intent === "complaint") {
    return {
      ok: true,
      intent,
      escalated: true,
      sent: false,
      locale,
      code: "HUMAN_ESCALATION",
    };
  }
  if (HIGH_RISK.includes(intent) || intent === "refund_status") {
    return { ...refund(), intent, sent: false, whatsapp: send() };
  }
  if (intent === "tracking") {
    const shipment = track();
    return reply({
      actorId: "banu_hanim",
      intent: "tracking",
      locale,
      verifiedFacts: { trackingId: facts.trackingId, answer: shipment.ok ? "events" : "no_live_tracking" },
    });
  }
  return reply({
    actorId: "banu_hanim",
    intent: intent === "faq" ? "order_status" : intent,
    locale,
    verifiedFacts: { orderId: facts.orderId || (intent === "faq" ? "SYN-1" : facts.orderId), answer: "desk_reply" },
  });
}

module.exports = { classify, detectLocale, handle, draftEmail, INTENTS, TEMPLATES };
