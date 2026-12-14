"use strict";

const { inspectFeeds, buyStock } = require("../../buzzardNative/core/specialists/stockEngine");

const DAY_MS = 24 * 60 * 60 * 1000;

function draftStock(input = {}) {
  const now = Number.isFinite(input.now) ? input.now : Date.now();
  const sku = input.sku ? String(input.sku) : "";
  const feeds = (Array.isArray(input.feeds) ? input.feeds : []).filter((row) => !sku || row.sku === sku);
  const buy = buyStock();
  if (!feeds.length) {
    return {
      ok: true,
      code: "STOCK_NOT_FOUND",
      definitive: false,
      shownAsExact: false,
      purchaseStarted: false,
      reservation: { supported: true, committed: false },
      buy,
      catalogWrite: false,
      commercialStarted: false,
    };
  }
  const quantities = [...new Set(feeds.map((row) => Number(row.qty)).filter((qty) => Number.isFinite(qty)))];
  const inconsistent = quantities.length > 1;
  const fresh = feeds.filter((row) => Number.isFinite(Number(row.updatedAt)) && now - Number(row.updatedAt) <= DAY_MS && now >= Number(row.updatedAt));
  const inspected = inspectFeeds({ feeds });
  const verified = input.verified === true && fresh.length === feeds.length && !inconsistent;
  return {
    ok: true,
    code: inconsistent ? "STOCK_INCONSISTENT" : fresh.length ? "STOCK_DRAFT" : "STOCK_NOT_DEFINITIVE",
    inspected,
    history: feeds.map((row) => ({
      supplier: row.supplier || null,
      sku: row.sku,
      qty: Number.isFinite(Number(row.qty)) ? Number(row.qty) : null,
      updatedAt: row.updatedAt || null,
    })),
    definitive: false,
    verified,
    shownAsExact: verified,
    sellableCandidate: inspected.sellable === true && !inconsistent && fresh.length > 0,
    reservation: { supported: true, units: fresh[0] ? Number(fresh[0].qty) : 0, committed: false },
    purchaseStarted: false,
    buy,
    catalogWrite: false,
    commercialStarted: false,
  };
}

module.exports = { draftStock };
