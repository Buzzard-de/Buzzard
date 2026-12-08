"use strict";

const MAX_CONCURRENT = 6;

const ROLES = Object.freeze([
  { id: "command", title: "Central Command AI", permissions: ["task.assign", "task.scan"] },
  { id: "dev_worker", title: "Software Development AI", permissions: ["task.execute", "test.run"] },
  { id: "architecture", title: "Architecture AI", permissions: ["task.review"] },
  { id: "category", title: "Category AI", permissions: ["task.execute"] },
  { id: "product", title: "Product AI", permissions: ["task.execute"] },
  { id: "translation", title: "Translation AI", permissions: ["translation.propose"] },
  { id: "language_reviewer", title: "Language Reviewer", permissions: ["translation.review"] },
  { id: "seo", title: "SEO AI", permissions: ["task.execute"] },
  { id: "marketing", title: "Marketing AI", permissions: ["task.execute"] },
  { id: "customer", title: "Customer Service AI", permissions: ["task.execute"] },
  { id: "supplier", title: "Supplier AI", permissions: ["task.execute"] },
  { id: "price", title: "Price AI", permissions: ["task.execute"] },
  { id: "stock", title: "Stock AI", permissions: ["task.execute"] },
  { id: "customs", title: "Customs AI", permissions: ["task.execute"] },
  { id: "analytics", title: "Sales Analysis AI", permissions: ["task.execute"] },
  { id: "security", title: "Security AI — Esat Bey", permissions: ["security.audit"] },
  { id: "research", title: "Research AI — Doğu Bey", permissions: ["task.scan"] },
  { id: "qa_independent", title: "Independent QA AI", permissions: ["qa.review"] },
]);

const FORBIDDEN = new Set(["catalog.write", "commercial.execute", "agent.elevate", "sales.start"]);

function role(id) {
  return ROLES.find((item) => item.id === id) || null;
}

function grant(actorId, permission) {
  if (FORBIDDEN.has(permission)) return { ok: false, code: "GRANT_FORBIDDEN", catalogWrite: false };
  if (actorId !== "command") return { ok: false, code: "SELF_ESCALATION_DENIED" };
  return { ok: true };
}

module.exports = { ROLES, MAX_CONCURRENT, FORBIDDEN, role, grant };
