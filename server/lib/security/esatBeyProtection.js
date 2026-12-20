/**
 * System protection helpers for Esat Bey.
 * Sales lock and stock-buy block stay intact. No production restore.
 */
const { envelope } = require("./esatBeyEnvelope");

function salesLocked() {
  return process.env.BUZZARD_SALES_ENABLED !== "1";
}

function protectSystem({ action } = {}) {
  const requested = String(action || "").trim().toUpperCase();
  const salesEnabled = false;
  const stockBuy = "BLOCKED";
  if (requested === "SALES_UNLOCK" || requested === "STOCK_BUY" || requested === "PRODUCTION_RESTORE") {
    return envelope(false, {
      allowed: false,
      hold: true,
      code: requested === "STOCK_BUY" ? "STOCK_BUY_BLOCKED" : "SYSTEM_PROTECTION_HOLD",
      action: requested,
      salesEnabled,
      salesLocked: true,
      stockBuy,
      purchased: false,
      productionChange: false,
    });
  }
  return envelope(true, {
    allowed: true,
    salesEnabled,
    salesLocked: true,
    envSalesFlag: process.env.BUZZARD_SALES_ENABLED || "0",
    envWouldOpenSales: process.env.BUZZARD_SALES_ENABLED === "1",
    stockBuy,
    purchased: false,
    productionChange: false,
    note: "Local protection report. Sales stay closed in this wave even if a flag is inspected.",
  });
}

function refuseStockBuy() {
  return envelope(false, {
    allowed: false,
    code: "STOCK_BUY_BLOCKED",
    action: "STOCK_BUY",
    purchased: false,
    stockBuy: "BLOCKED",
    salesEnabled: false,
    hold: true,
  });
}

function refuseSalesUnlock() {
  return envelope(false, {
    allowed: false,
    code: "SALES_LOCKED",
    action: "SALES_UNLOCK",
    salesEnabled: false,
    salesLocked: true,
    hold: true,
  });
}

module.exports = {
  salesLocked,
  protectSystem,
  refuseStockBuy,
  refuseSalesUnlock,
};
