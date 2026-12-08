"use strict";

function group(rows, field) {
  const counts = {};
  for (const row of rows) {
    const key = String(row[field] || "unknown");
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

function analyzeScenarios(input = {}) {
  const rows = Array.isArray(input.scenarios) ? input.scenarios : [];
  const sum = (field) => rows.reduce((total, row) => total + (Number(row[field]) || 0), 0);
  return {
    ok: true,
    code: "ANALYTICS_SIMULATION",
    source: "SIMULATION",
    realSalesConnected: false,
    sales: sum("sales"),
    profit: sum("profit"),
    returns: sum("returns"),
    byCategory: group(rows, "category"),
    byCountry: group(rows, "country"),
    bySupplier: group(rows, "supplier"),
    stock: group(rows, "stockState"),
    customer: group(rows, "customerOutcome"),
    tasks: group(rows, "task"),
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { analyzeScenarios };
