/**
 * Local XML/CSV/JSON parsers. No network, no XXE, no live import.
 */

export interface LocalParseResult {
  ok: boolean;
  records: Record<string, unknown>[];
  error?: string;
  code?: string;
}

function coerceValue(raw: string): unknown {
  const value = raw.trim();
  if (value === "") return "";
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function stripCdata(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("<![CDATA[") && trimmed.endsWith("]]>")) {
    return trimmed.slice(9, -3);
  }
  return trimmed;
}

/** Reject DTD/entity payloads before any tag extraction. */
export function assertXmlSafe(xml: string): void {
  if (/<!ENTITY/i.test(xml) || /<!DOCTYPE/i.test(xml) || /SYSTEM\s+["']/i.test(xml) || /PUBLIC\s+["']/i.test(xml)) {
    throw new Error("XXE_BLOCKED");
  }
}

function parseXmlAttributes(openTag: string): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  const attrPattern = /([A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrPattern.exec(openTag)) !== null) {
    const key = match[1].replace(/^.*:/, "");
    attrs[key] = coerceValue(decodeXmlEntities(match[3] ?? match[4] ?? ""));
  }
  return attrs;
}

function extractChildFields(block: string): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  const tagPattern = /<([A-Za-z_][\w:.-]*)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(block)) !== null) {
    const key = match[1].replace(/^.*:/, "");
    if (key === "product" || key === "item" || key === "article" || key === "row") continue;
    const inner = match[2];
    const stripped = stripCdata(inner);
    if (stripped === inner.trim() && /<[A-Za-z_]/.test(inner)) continue;
    record[key] = coerceValue(decodeXmlEntities(stripped));
  }
  return record;
}

const XML_ITEM_TAGS = ["product", "item", "article", "row", "offer"];

export function parseLocalXmlFeed(xml: string): LocalParseResult {
  if (!xml?.trim()) {
    return { ok: false, records: [], code: "FEED_EMPTY", error: "FEED_EMPTY" };
  }
  try {
    assertXmlSafe(xml);
  } catch (e) {
    return {
      ok: false,
      records: [],
      code: "XXE_BLOCKED",
      error: e instanceof Error ? e.message : "XXE_BLOCKED",
    };
  }

  const trimmed = xml.trim();
  if (!trimmed.startsWith("<") && !trimmed.startsWith("<?")) {
    return { ok: false, records: [], code: "MALFORMED_XML", error: "MALFORMED_XML" };
  }

  const records: Record<string, unknown>[] = [];
  for (const tag of XML_ITEM_TAGS) {
    const blockPattern = new RegExp(`<(${tag})(\\s[^>]*)?>([\\s\\S]*?)<\\/\\1>`, "gi");
    let blockMatch: RegExpExecArray | null;
    while ((blockMatch = blockPattern.exec(xml)) !== null) {
      const openTag = `<${blockMatch[1]}${blockMatch[2] || ""}>`;
      const record = {
        ...parseXmlAttributes(openTag),
        ...extractChildFields(blockMatch[3] || ""),
      };
      if (Object.keys(record).length) records.push(record);
    }
    if (records.length) break;
  }

  const looksLikeItemFeed = XML_ITEM_TAGS.some((tag) => new RegExp(`<${tag}[\\s>]`, "i").test(xml));
  if (looksLikeItemFeed && records.length === 0) {
    return { ok: false, records: [], code: "MALFORMED_XML", error: "MALFORMED_XML" };
  }
  if (!records.length) {
    return { ok: false, records: [], code: "FEED_EMPTY", error: "FEED_EMPTY" };
  }
  return { ok: true, records };
}

function detectDelimiter(line: string): string {
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && ch in counts) counts[ch as keyof typeof counts]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] || ",";
}

export function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && ch === delimiter) {
      cells.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current);
  return cells;
}

export function parseLocalCsvFeed(csv: string): LocalParseResult {
  if (!csv?.trim()) {
    return { ok: false, records: [], code: "FEED_EMPTY", error: "FEED_EMPTY" };
  }
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) {
    return { ok: false, records: [], code: "FEED_EMPTY", error: "FEED_EMPTY" };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter).map((h) => h.trim());
  if (!headers.length || headers.every((h) => !h)) {
    return { ok: false, records: [], code: "MALFORMED_CSV", error: "MALFORMED_CSV" };
  }

  const records: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i], delimiter);
    const record: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      if (!header) return;
      record[header] = coerceValue(values[idx] ?? "");
    });
    records.push(record);
  }
  return { ok: true, records };
}

export function parseLocalJsonFeed(body: string): LocalParseResult {
  try {
    const parsed = JSON.parse(body) as unknown;
    if (Array.isArray(parsed)) {
      return { ok: true, records: parsed.filter((row) => row && typeof row === "object") as Record<string, unknown>[] };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      const list =
        (Array.isArray(obj.products) && obj.products) ||
        (Array.isArray(obj.items) && obj.items) ||
        (Array.isArray(obj.data) && obj.data) ||
        (Array.isArray(obj.offers) && obj.offers) ||
        [];
      return {
        ok: true,
        records: (list as unknown[]).filter((row) => row && typeof row === "object") as Record<string, unknown>[],
      };
    }
    return { ok: false, records: [], code: "MALFORMED_JSON", error: "MALFORMED_JSON" };
  } catch {
    return { ok: false, records: [], code: "MALFORMED_JSON", error: "MALFORMED_JSON" };
  }
}

export function parseLocalSupplierFeed(
  body: string,
  format: "xml" | "csv" | "json" | "api"
): LocalParseResult {
  if (format === "xml") return parseLocalXmlFeed(body);
  if (format === "csv") return parseLocalCsvFeed(body);
  return parseLocalJsonFeed(body);
}
