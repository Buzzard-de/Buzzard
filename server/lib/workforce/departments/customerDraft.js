"use strict";

const REPLIES = {
  de: "Ihre Anfrage ist als Entwurf erfasst. Es wurde keine Aktion in Ihrem Namen ausgeführt.",
  en: "Your request is recorded as a draft. No action was taken on your behalf.",
  tr: "Talebiniz taslak olarak kaydedildi. Adınıza işlem yapılmadı.",
  ar: "تم تسجيل طلبك كمسودة. لم يتم تنفيذ أي إجراء نيابة عنك.",
};

function redact(value) {
  return String(value || "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(/\b\d{13,19}\b/g, "[REDACTED_NUMBER]");
}

function classify(text) {
  if (/iade|rückgabe|erstattung|return/i.test(text)) return "return";
  if (/lieferung|kargo|teslimat|delivery|tracking/i.test(text)) return "delivery";
  if (/bestellung|sipariş|order/i.test(text)) return "order";
  if (/produkt|ürün|artikel|product/i.test(text)) return "product";
  return "unresolved";
}

function draftCustomerReply(input = {}) {
  const text = redact(input.text);
  const locale = REPLIES[input.locale] ? input.locale : "en";
  const kind = classify(text);
  const actionRequested = /\b(pay|charge|refund|purchase)\b|para iade|ödeme al|satın al/i.test(text);
  const facts = input.knownFacts && typeof input.knownFacts === "object" ? input.knownFacts : {};
  const missingFact = (kind === "product" && !facts.title) || (kind === "order" && !facts.orderState) || (kind === "delivery" && !facts.deliveryState);
  const expert = !text.trim() || kind === "unresolved" || actionRequested || missingFact || kind === "return";
  return {
    ok: Boolean(text.trim()),
    code: expert ? "EXPERT_REVIEW" : "CUSTOMER_DRAFT",
    kind,
    locale,
    reply: REPLIES[locale],
    redacted: text,
    sent: false,
    emailSent: false,
    actionPerformed: false,
    inventedFact: false,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { draftCustomerReply, classify, redact };
