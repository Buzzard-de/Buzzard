"use strict";

const http = require("http");

const DECISIONS = [
  ["ONAYLANDI", "ONAYLA"],
  ["RED", "REDDET"],
  ["DUZELTME", "DÜZELTME İSTE"],
  ["UZMAN", "UZMAN İNCELEMESİNE GÖNDER"],
];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function berlin(iso) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(iso));
}

function seedFixtures(approval) {
  approval.submit({
    categoryId: "cat-99-01",
    categoryName: "Test yağı filtresi",
    locale: "en",
    sourceText: "Ölfilter",
    previousText: "",
    nextText: "Oil filter",
    alternatives: ["Engine oil filter"],
    origin: "TEST_FIXTURE",
    quality: { status: "HUMAN_APPROVAL_REQUIRED", code: "MEANING_NOT_COMPARED", score: 40, scoreIsHumanDecision: false },
    agentReviews: [
      { role: "grammar", agentId: "grammar_1", verdict: "PASS", method: "DETERMINISTIC_GRAMMAR" },
      { role: "meaning", agentId: "meaning_1", verdict: "HUMAN_APPROVAL_REQUIRED", method: "MEANING_NOT_COMPARED" },
    ],
  });
  approval.submit({
    categoryId: "cat-99-02",
    categoryName: "Test fren balatası",
    locale: "tr",
    sourceText: "Bremsbelag",
    previousText: "Eski metin",
    nextText: "Fren balatası",
    alternatives: ["Fren pabucu"],
    origin: "TEST_FIXTURE",
    quality: { status: "HUMAN_APPROVAL_REQUIRED", code: "MEANING_NOT_COMPARED", score: 40, scoreIsHumanDecision: false },
    agentReviews: [{ role: "quality", agentId: "quality_1", verdict: "PASS", method: "INDEPENDENT_STRUCTURE" }],
  });
  approval.protect({
    categoryId: "cat-99-03",
    categoryName: "Korunan kayıt",
    locale: "mt",
    sourceText: "Batterie",
    mevcutMetin: "Batterija",
    origin: "PROTECTED_FIXTURE",
  });
}

function render(approval, query) {
  const items = approval.list({
    locale: query.locale || "",
    categoryId: query.category || "",
    status: query.status || "",
  });
  const cards = items.map((item) => {
    const locked = item.protectedExisting;
    const buttons = DECISIONS.map(([decision, label]) => `
      <button type="submit" name="decision" value="${decision}" ${locked ? "disabled" : ""}>${label}</button>
    `).join("");
    const reviews = (item.agentReviews || []).map((review) =>
      `<li>${escapeHtml(review.role)}: ${escapeHtml(review.verdict)} <span>${escapeHtml(review.method || "")}</span></li>`
    ).join("");
    const history = item.history.map((entry) =>
      `<li>${escapeHtml(entry.recordId)} · ${escapeHtml(entry.actor)} · ${escapeHtml(berlin(entry.at))} · ${escapeHtml(entry.decision)} · ${escapeHtml(entry.note)}</li>`
    ).join("");
    return `<article>
      <header><strong>${escapeHtml(item.categoryId)}</strong> · ${escapeHtml(item.locale)} · ${escapeHtml(item.humanDecision || item.quality?.status || "BEKLIYOR")}</header>
      <p class="origin">${escapeHtml(item.origin || "TEST_FIXTURE")}. Katalog dosyasına yazılmaz.</p>
      <p>Kayıt kimliği: <code>${escapeHtml(item.id)}</code></p>
      <h3>Kaynak Almanca</h3>
      <p>${escapeHtml(item.sourceText)}</p>
      <h3>Önerilen çeviri</h3>
      <p>${escapeHtml(item.nextText)}</p>
      <h3>Alternatifler</h3>
      <ul>${(item.alternatives || []).map((alt) => `<li>${escapeHtml(alt)}</li>`).join("") || "<li>Yok</li>"}</ul>
      <h3>Kalite</h3>
      <p>Durum ${escapeHtml(item.quality?.status || "yok")}. Puan ${escapeHtml(item.quality?.score ?? "yok")}. Puan insan kararı değildir.</p>
      <ul>${reviews || "<li>Denetim kaydı yok</li>"}</ul>
      <h3>Eski ve yeni</h3>
      <div class="diff"><div><span>Eski</span><p>${escapeHtml(item.previousText)}</p></div><div><span>Yeni</span><p>${escapeHtml(item.nextText)}</p></div></div>
      <form method="post" action="/decide">
        <input type="hidden" name="itemId" value="${escapeHtml(item.id)}">
        <label>Kullanıcı kimliği <input name="actorId" required ${locked ? "disabled" : ""}></label>
        <label>Gerekçe <input name="note" required ${locked ? "disabled" : ""}></label>
        <div class="actions">${buttons}</div>
      </form>
      <h3>Karar geçmişi</h3>
      <ul>${history || "<li>Henüz karar yok</li>"}</ul>
    </article>`;
  }).join("");
  const notice = query.code ? `<p class="notice">Son işlem: ${escapeHtml(query.code)} ${escapeHtml(query.item || "")}</p>` : "";
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <title>İnsan onay merkezi</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #f4f1ea; color: #1d1a16; }
    header.top, main { width: min(960px, calc(100% - 32px)); margin: 0 auto; }
    header.top { padding: 28px 0 8px; }
    h1 { font-size: 32px; margin: 0 0 8px; }
    .banner { background: #fff8e8; border: 1px solid #e2d3a8; padding: 12px 14px; }
    form.filters, article { background: white; border: 1px solid #ddd6c8; padding: 16px; margin: 16px 0; }
    form.filters { display: flex; gap: 12px; flex-wrap: wrap; align-items: end; }
    label { display: grid; gap: 4px; font-size: 14px; }
    input, select, button { font: inherit; }
    button { background: #1d1a16; color: white; border: 0; padding: 8px 12px; cursor: pointer; }
    button[disabled] { background: #b9b3a8; cursor: not-allowed; }
    .diff { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .diff div { background: #f7f4ee; padding: 10px; }
    .origin, .notice { color: #6b4e16; }
    @media (max-width: 700px) { .diff { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="top">
    <h1>İnsan onay merkezi</h1>
    <p class="banner">Gerçek katalog yazma kapısı kapalı. Bu ekrandaki kayıtlar test verisidir. C-01 dosyası değiştirilmez.</p>
    ${notice}
  </header>
  <main>
    <form class="filters" method="get" action="/">
      <label>Dil <input name="locale" value="${escapeHtml(query.locale || "")}"></label>
      <label>Kategori <input name="category" value="${escapeHtml(query.category || "")}"></label>
      <label>Durum
        <select name="status">
          <option value="">Tümü</option>
          ${["BEKLIYOR", "ONAYLANDI", "RED", "DUZELTME", "UZMAN", "HUMAN_APPROVAL_REQUIRED", "EXPERT_REVIEW", "REJECTED"].map((status) =>
            `<option value="${status}" ${query.status === status ? "selected" : ""}>${status}</option>`
          ).join("")}
        </select>
      </label>
      <button type="submit">Filtrele</button>
    </form>
    ${cards || "<p>Bu filtrede kayıt yok.</p>"}
  </main>
</body>
</html>`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseForm(body) {
  const params = new URLSearchParams(body);
  return Object.fromEntries(params.entries());
}

function startApprovalServer({ workforce, port = 0 } = {}) {
  seedFixtures(workforce.approval);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(render(workforce.approval, Object.fromEntries(url.searchParams.entries())));
      return;
    }
    if (req.method === "POST" && url.pathname === "/decide") {
      const form = parseForm(await readBody(req));
      const actor = { id: form.actorId, kind: "human" };
      if (!workforce.security.can(actor, "approval.decide")) {
        res.writeHead(303, { location: `/?code=${encodeURIComponent("UNKNOWN_HUMAN")}&item=${encodeURIComponent(form.itemId || "")}` });
        res.end();
        return;
      }
      const result = workforce.approval.decide(actor, { itemId: form.itemId, decision: form.decision, note: form.note });
      const code = result.ok ? "KAYDEDILDI" : result.code;
      res.writeHead(303, { location: `/?code=${encodeURIComponent(code)}&item=${encodeURIComponent(form.itemId || "")}` });
      res.end();
      return;
    }
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Bulunamadı");
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, port: address.port, url: `http://127.0.0.1:${address.port}/` });
    });
  });
}

module.exports = { startApprovalServer, render, seedFixtures };
