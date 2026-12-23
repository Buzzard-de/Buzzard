import type { CartLineItem } from "@/lib/cart/types";

export const INQUIRY_PREFIX = "Produktanfrage:";

export function buildInquiryMessage(items: CartLineItem[]): string {
  const lines = items
    .filter((item) => item.sku && item.name && Number.isInteger(item.qty) && item.qty > 0)
    .map((item) => `${item.qty}x ${item.name} (${item.sku})`);
  if (!lines.length) return "";
  return `${INQUIRY_PREFIX}\n${lines.join("\n")}`;
}

export function buildInquiryHref(items: CartLineItem[]): string {
  const message = buildInquiryMessage(items);
  if (!message) return "/hilfe/#kontakt";
  const params = new URLSearchParams();
  params.set("anfrage", "1");
  params.set("message", message);
  return `/hilfe/?${params.toString()}#kontakt`;
}

function decodeMessage(value: string | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function messageFromHash(hash: string): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const marker = "message=";
  const index = raw.indexOf(marker);
  if (index < 0) return "";
  return decodeMessage(raw.slice(index + marker.length));
}

export function readInquiryRequest(location: { search: string; hash: string }): {
  required: boolean;
  message: string;
} {
  const params = new URLSearchParams(location.search.startsWith("?") ? location.search.slice(1) : location.search);
  const required = params.get("anfrage") === "1";
  const fromQuery = params.get("message") || "";
  const message = fromQuery || messageFromHash(location.hash);
  return { required, message };
}

export function inquiryMessageIsComplete(message: string): boolean {
  const text = message.trim();
  if (!text.startsWith(INQUIRY_PREFIX)) return false;
  const lines = text
    .slice(INQUIRY_PREFIX.length)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return false;
  return lines.every((line) => /^\d+x .+ \([^)]+\)$/.test(line));
}

export function inquiryDraftMatches(draft: string, expected: string): boolean {
  if (!inquiryMessageIsComplete(expected)) return false;
  const text = draft.trim();
  const wanted = expected.trim();
  return text === wanted || text.startsWith(`${wanted}\n`);
}
