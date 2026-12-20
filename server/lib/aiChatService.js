const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const productStore = require("./productStore");
const recommendationService = require("./recommendationService");
const { CONTACT_EMAIL } = require("./siteContact");

const dataDir = path.join(__dirname, "..", "data");
const ordersFile = path.join(dataDir, "orders.json");
const sessionsFile = path.join(dataDir, "ai-chat-sessions.json");

const RESPONSES = {
  greeting: {
    de: "Hallo! Ich bin der Buzzard KI-Assistent. Ich helfe bei Produkten, Bestellungen, Versand und Rückgaben. Wie kann ich Ihnen helfen?",
    en: "Hello! I'm the Buzzard AI assistant. I can help with products, orders, shipping, and returns. How can I help?",
    tr: "Merhaba! Ben Buzzard yapay zeka asistanıyım. Ürünler, siparişler, kargo ve iadeler konusunda yardımcı olabilirim.",
    ar: "مرحبًا! أنا مساعد Buzzard الذكي. يمكنني المساعدة في المنتجات والطلبات والشحن والإرجاع.",
  },
  escalation: {
    de: `Dazu kann ich leider keine sichere Antwort geben. Bitte kontaktieren Sie unseren Kundenservice unter ${CONTACT_EMAIL} oder nutzen Sie das Kontaktformular.`,
    en: `I cannot safely answer that. Please contact our support team at ${CONTACT_EMAIL} or use the contact form.`,
    tr: `Buna güvenli bir yanıt veremiyorum. Lütfen ${CONTACT_EMAIL} adresinden destek ekibimizle iletişime geçin.`,
    ar: `لا يمكنني الإجابة بأمان على ذلك. يرجى التواصل مع الدعم على ${CONTACT_EMAIL}.`,
  },
  orderNotFound: {
    de: "Ich konnte keine Bestellung mit diesen Angaben finden. Bitte prüfen Sie Bestellnummer und E-Mail.",
    en: "I could not find an order with those details. Please verify order number and email.",
    tr: "Bu bilgilerle sipariş bulunamadı. Lütfen sipariş numarasını ve e-postayı kontrol edin.",
    ar: "لم أجد طلبًا بهذه البيانات. يرجى التحقق من رقم الطلب والبريد الإلكتروني.",
  },
  returns: {
    de: "Die EU-Grundlage nennt 14 Tage Widerruf. Nationale Zusatzregeln und die Rückgabefrist sind UNKNOWN. Ohne Verkauf und ohne bestätigte Lieferquelle wird keine Rückgabe angenommen.",
    en: "The EU baseline records a 14-day withdrawal right. National extras and the return window are UNKNOWN. No return is accepted while sales and a confirmed carrier path are missing.",
    tr: "AB tabanı 14 gün cayma hakkını kaydeder. Ulusal ek kurallar ve iade süresi UNKNOWN. Satış ve doğrulanmış taşıyıcı yokken iade kabul edilmez.",
    ar: "يسجّل الإطار الأوروبي حق التراجع خلال 14 يومًا. القواعد الوطنية الإضافية ومهلة الإرجاع UNKNOWN. لا يُقبل أي إرجاع دون بيع ومسار ناقل مؤكد.",
  },
  shipping: {
    de: "Versandpreis, Methode und Lieferzeit sind UNKNOWN, solange keine belegte Ländertabelle und kein echter Carrier verbunden sind. Es wird keine Zustellung zugesagt.",
    en: "Shipping price, method, and delivery time stay UNKNOWN until a sourced country table and a live carrier exist. No delivery is promised.",
    tr: "Kaynaklı ülke tablosu ve canlı taşıyıcı yokken kargo ücreti, yöntem ve teslim süresi UNKNOWN kalır. Teslimat taahhüdü verilmez.",
    ar: "يبقى سعر الشحن والطريقة ومدة التسليم UNKNOWN ما لم يتوفر جدول دولة موثّق وناقل حي. لا يتم وعد بالتسليم.",
  },
  aiDisclaimer: {
    de: "Ich bin ein KI-Assistent, kein menschlicher Mitarbeiter.",
    en: "I am an AI assistant, not a human employee.",
    tr: "Ben bir yapay zeka asistanıyım, insan çalışan değilim.",
    ar: "أنا مساعد ذكاء اصطناعي ولست موظفًا بشريًا.",
  },
};

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function salesEnabled() {
  return process.env.BUZZARD_SALES_ENABLED === "1";
}

const UI_LOCALES = new Set([
  "de", "en", "tr", "ar", "bg", "bs", "cs", "da", "el", "es", "et", "fi", "fr", "ga", "hr", "hu", "it",
  "lb", "lt", "lv", "mk", "mt", "nl", "no", "pl", "pt", "ro", "sk", "sl", "sq", "sr", "sv", "uk",
]);
const extraChat = require("./ai-chat-locale-responses.json");

function resolveLocale(locale) {
  return UI_LOCALES.has(locale) ? locale : "de";
}

function chatText(group, locale) {
  const text = RESPONSES[group][locale] || extraChat[locale]?.[group] || "";
  return String(text).replaceAll("service@buzzard24.de", CONTACT_EMAIL);
}

function readOrders() {
  if (!fs.existsSync(ordersFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(ordersFile, "utf8") || "[]");
  } catch {
    return [];
  }
}

function readSessions() {
  ensureDataDir();
  if (!fs.existsSync(sessionsFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(sessionsFile, "utf8") || "[]");
  } catch {
    return [];
  }
}

function writeSessions(sessions) {
  ensureDataDir();
  fs.writeFileSync(sessionsFile, JSON.stringify(sessions.slice(-500), null, 2), "utf8");
}

function getSession(sessionId) {
  return readSessions().find((s) => s.id === sessionId);
}

function saveSession(session) {
  const sessions = readSessions().filter((s) => s.id !== session.id);
  sessions.push(session);
  writeSessions(sessions);
}

function findOrder(orderNumber, email) {
  if (!orderNumber || !email) return null;
  const normalizedEmail = String(email).trim().toLowerCase();
  return readOrders().find(
    (o) => o.orderNumber === String(orderNumber).trim() && o.customer?.email === normalizedEmail
  );
}

function formatOrderStatus(order, locale) {
  const statusMap = {
    de: { paid: "Bezahlt", processing: "In Bearbeitung", shipped: "Versendet", delivered: "Zugestellt" },
    en: { paid: "Paid", processing: "Processing", shipped: "Shipped", delivered: "Delivered" },
    tr: { paid: "Ödendi", processing: "İşleniyor", shipped: "Kargoda", shipped_alt: "Gönderildi", delivered: "Teslim edildi" },
    ar: { paid: "مدفوع", processing: "قيد المعالجة", shipped: "تم الشحن", delivered: "تم التسليم" },
  };
  const labels = statusMap[locale] || extraChat[locale]?.status || statusMap.en;
  const status = order.status || "paid";
  const label = labels[status] || status;
  let text = `${order.orderNumber}: ${label}`;
  if (order.trackingNumber) {
    text += ` (${order.trackingCarrier || "Carrier"}: ${order.trackingNumber})`;
  }
  return text;
}

function detectIntent(message) {
  const text = String(message || "").toLowerCase();
  if (/bestell|order|sipariş|طلب/.test(text)) return "order";
  if (/versand|shipping|kargo|شحن/.test(text)) return "shipping";
  if (/rück|rückgabe|return|iade|إرجاع/.test(text)) return "returns";
  if (/produkt|product|ürün|منتج|suche|search|ara|بحث/.test(text)) return "product";
  if (/mensch|human|support|kontakt|contact|destek|دعم/.test(text)) return "escalation";
  if (/hallo|hello|merhaba|مرحب|hi\b/.test(text)) return "greeting";
  return "unknown";
}

function extractOrderQuery(message) {
  const orderMatch = message.match(/(?:BZ|BUZ|ORD|#)?[\-]?\d{4,}/i);
  const emailMatch = message.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  return {
    orderNumber: orderMatch ? orderMatch[0].replace(/^#/, "") : null,
    email: emailMatch ? emailMatch[0].toLowerCase() : null,
  };
}

function extractProductQuery(message) {
  const cleaned = String(message || "")
    .replace(/produkt|product|ürün|منتج|suche|search|find|zeig|show/gi, "")
    .trim();
  return cleaned.slice(0, 80);
}

function handleMessage(input) {
  const locale = resolveLocale(input.locale);
  const sessionId = input.sessionId || crypto.randomUUID();
  let session = getSession(sessionId) || {
    id: sessionId,
    locale,
    messages: [],
    createdAt: new Date().toISOString(),
  };

  const userMessage = String(input.message || "").trim().slice(0, 2000);
  if (!userMessage) {
    return { ok: false, errorKey: "ai.chat.emptyMessage" };
  }

  session.messages.push({ role: "user", content: userMessage, at: new Date().toISOString() });
  const intent = detectIntent(userMessage);
  let reply = "";
  let escalate = false;
  let products = [];
  let order = null;

  switch (intent) {
    case "greeting":
      reply = chatText("greeting", locale);
      break;
    case "shipping":
      reply = chatText("shipping", locale);
      break;
    case "returns":
      reply = chatText("returns", locale);
      break;
    case "order": {
      const { orderNumber, email } = extractOrderQuery(userMessage);
      const lookupEmail = email || input.customerEmail;
      if (orderNumber && lookupEmail) {
        order = findOrder(orderNumber, lookupEmail);
        if (order) {
          reply = formatOrderStatus(order, locale);
        } else {
          reply = chatText("orderNotFound", locale);
          escalate = true;
        }
      } else {
        reply =
          locale === "de"
            ? "Bitte nennen Sie Ihre Bestellnummer und die E-Mail-Adresse der Bestellung."
            : locale === "tr"
              ? "Lütfen sipariş numaranızı ve sipariş e-postasını belirtin."
              : locale === "ar"
                ? "يرجى ذكر رقم الطلب والبريد الإلكتروني للطلب."
                : chatText("orderPrompt", locale) || "Please provide your order number and the email used for the order.";
      }
      break;
    }
    case "product": {
      const query = extractProductQuery(userMessage) || input.productContext?.name;
      products = recommendationService.searchForRecommendations(query, 4);
      if (products.length) {
        const list = salesEnabled()
          ? products.map((p) => `${p.name} (${p.price?.toFixed(2)} €)`).join("; ")
          : products.map((p) => p.name).join("; ");
        const intro =
          locale === "de"
            ? "Hier sind passende Produkte aus unserem Katalog"
            : locale === "tr"
              ? "Katalogumuzdan eşleşen ürünler"
              : locale === "ar"
                ? "منتجات مطابقة من كatalogنا"
                : chatText("productIntro", locale) || "Matching products from our catalog";
        reply = `${intro}: ${list}`;
      } else {
        reply = chatText("escalation", locale);
        escalate = true;
      }
      break;
    }
    case "escalation":
      reply = chatText("escalation", locale);
      escalate = true;
      break;
    default:
      reply = chatText("escalation", locale);
      escalate = true;
  }

  reply += `\n\n(${chatText("aiDisclaimer", locale)})`;
  session.messages.push({ role: "assistant", content: reply, at: new Date().toISOString(), intent, escalate });
  session.updatedAt = new Date().toISOString();
  saveSession(session);

  return {
    ok: true,
    sessionId,
    reply,
    intent,
    escalate,
    products,
    order: order
      ? {
          orderNumber: order.orderNumber,
          status: order.status,
          trackingNumber: order.trackingNumber || null,
          trackingCarrier: order.trackingCarrier || null,
        }
      : null,
    rtl: locale === "ar",
  };
}

module.exports = {
  handleMessage,
  findOrder,
  RESPONSES,
};
