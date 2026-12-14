export type GlossaryKind = "brand" | "payment" | "logistics" | "technical";

export type GlossaryEntry = {
  term: string;
  kind: GlossaryKind;
};

/** Exact strings that stay in the source language. A match is not a human approval. */
export const GLOSSARY: GlossaryEntry[] = [
  { term: "Buzzard", kind: "brand" },
  { term: "Buzzard24", kind: "brand" },
  { term: "Buzzard Services", kind: "brand" },
  { term: "Trusted Shops", kind: "brand" },
  { term: "PayPal", kind: "payment" },
  { term: "Stripe", kind: "payment" },
  { term: "Klarna", kind: "payment" },
  { term: "SEPA", kind: "payment" },
  { term: "Visa, Mastercard, Amex", kind: "payment" },
  { term: "Visa, Mastercard", kind: "payment" },
  { term: "EUR", kind: "technical" },
  { term: "SKU", kind: "technical" },
  { term: "GDPR", kind: "technical" },
  { term: "DSGVO", kind: "technical" },
  { term: "IBAN", kind: "technical" },
  { term: "BIC", kind: "technical" },
  { term: "DHL", kind: "logistics" },
  { term: "UPS", kind: "logistics" },
  { term: "GLS", kind: "logistics" },
  { term: "DPD", kind: "logistics" },
];

const ALLOWED_LATIN = new Set([
  "buzzard",
  "buzzard24",
  "trusted",
  "shops",
  "paypal",
  "stripe",
  "klarna",
  "sepa",
  "visa",
  "mastercard",
  "amex",
  "eur",
  "sku",
  "gdpr",
  "dsgvo",
  "iban",
  "services",
]);

export function glossaryExact(value: string): GlossaryEntry | null {
  return GLOSSARY.find((entry) => entry.term === value) || null;
}

export function unexpectedLatinTokens(value: string): string[] {
  const stripped = value
    .replace(/\{[^}]+\}/g, " ")
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, " ");
  const tokens = stripped.match(/[A-Za-z]{4,}/g) || [];
  return tokens.filter((token) => !ALLOWED_LATIN.has(token.toLowerCase()));
}
