"use strict";

const fs = require("fs");

const SECRET_KEY = /token|password|secret|api[-_]?key|authorization|cookie|credential/i;
const IDENTITY_KEY = /e-?mail|phone|telephone|mobile|street|postal|zipcode|iban|bic|cardnumber|accountnumber|customername|customerid|fullname|firstname|lastname|recipientname|orderid|ordernumber|paymentid|transactionid|sessionid|address/i;
const EXACT_KEY = /^(pan|zip|card|cvv|cvc|fax|city)$/i;
const SCOPE_KEY = /^(customer|order|payment|billing|shipping|recipient)$/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const IBAN = /\b[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]{4}){4}(?:[\s-]?[A-Z0-9]{1,4})?\b/gi;
const CARD = /\b(?:\d{4}[\s-]){3}\d{1,4}\b/g;
const SECRET_TEXT = /bearer\s+[a-z0-9._=-]+|(?<![a-z0-9])sk-[a-z0-9][a-z0-9._-]{2,}|(?:(?:password|passwd|token|api[_-]?key|secret)\s*[:=]\s*)\S+/gi;
const CUSTOMER_TEXT_KEY = /^(text|note|body|question|message|reply|description|comment|complaint)$/i;
const PHONE = /(?:\+|00)\d{8,15}\b|(?:\+|00)\d{1,3}[\s.-](?:\(?\d{1,5}\)?[\s.-]?){1,4}\d{2,}|\b0\d{2,4}[\s./-]\d{5,}\b/g;
const STREET = /\b[\p{L}.'-]{3,}(?:straße|strasse|str\.|street|avenue|ave\.|road|rd\.|cadde|sokak|boulevard|blvd\.?)\s+\d{1,4}[a-z]?\b|\b\d{1,4}[a-z]?\s+[\p{L}.'-]{3,}(?:straße|strasse|str\.|street|avenue|cadde|sokak)\b/giu;
const ORDER_TEXT = /\b(?:order|bestellung|bestellnummer|auftrag|sipariş|siparis)\s*[#:]?\s*(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,}\b/gi;
const CUSTOMER_TEXT = /\b(?:customer|kunde|müşteri|musteri)[\s#:.-]*\d{3,}\b/gi;

function scrubString(value) {
  return String(value)
    .replace(EMAIL, "[redacted-email]")
    .replace(IBAN, "[redacted-iban]")
    .replace(CARD, "[redacted-card]")
    .replace(SECRET_TEXT, "[redacted]")
    .replace(PHONE, "[redacted-phone]")
    .replace(STREET, "[redacted-address]")
    .replace(ORDER_TEXT, "[redacted-order]")
    .replace(CUSTOMER_TEXT, "[redacted-customer]");
}

function sensitiveKey(key) {
  const compact = String(key || "").replace(/[_-]/g, "");
  return SECRET_KEY.test(key) || IDENTITY_KEY.test(compact) || EXACT_KEY.test(compact);
}

function customerRecord(value) {
  const marker = String(value.department || value.specialty || value.kind || "").toLowerCase();
  return marker === "customer";
}

function redactValue(value, depth = 0, customerScope = false) {
  if (depth > 12) return "[truncated]";
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1, customerScope));
  if (value && typeof value === "object") {
    const scope = customerScope || customerRecord(value);
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (sensitiveKey(key)) out[key] = "[redacted]";
      else if (SCOPE_KEY.test(key) && item && typeof item === "object") out[key] = "[redacted]";
      else if (scope && CUSTOMER_TEXT_KEY.test(key) && typeof item === "string") out[key] = "[redacted]";
      else out[key] = redactValue(item, depth + 1, scope);
    }
    return out;
  }
  if (typeof value === "string") return scrubString(value);
  return value;
}

function appendRedactedLine(file, row) {
  fs.appendFileSync(file, `${JSON.stringify(redactValue(row))}\n`);
}

function writeRedactedFile(file, value, pretty = false) {
  const body = redactValue(value);
  fs.writeFileSync(file, pretty ? `${JSON.stringify(body, null, 2)}\n` : `${JSON.stringify(body)}\n`);
}

module.exports = { redactValue, scrubString, appendRedactedLine, writeRedactedFile };
