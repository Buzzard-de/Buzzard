"use strict";

const os = require("os");
const path = require("path");

function assertIsolatedEnv(env) {
  const sales = env.BUZZARD_SALES_ENABLED;
  const payment = env.BUZZARD_PAYMENT_LIVE;
  const price = env.BUZZARD_PRICE_WRITE_ARMED;
  const db = env.BUZZARD_DB_PATH ? path.resolve(env.BUZZARD_DB_PATH) : "";
  const tmp = path.resolve(os.tmpdir());
  if (sales === "1") {
    const error = new Error("SALES_LOCK_REFUSED");
    error.code = "SALES_LOCK_REFUSED";
    throw error;
  }
  if (payment === "1") {
    const error = new Error("PAYMENT_LOCK_REFUSED");
    error.code = "PAYMENT_LOCK_REFUSED";
    throw error;
  }
  if (price === "1") {
    const error = new Error("PRICE_WRITE_REFUSED");
    error.code = "PRICE_WRITE_REFUSED";
    throw error;
  }
  if (db && (db === tmp || !db.startsWith(`${tmp}${path.sep}`))) {
    const error = new Error("DB_NOT_TEMP");
    error.code = "DB_NOT_TEMP";
    throw error;
  }
  if (db.includes(`${path.sep}eight-day${path.sep}`) || db.endsWith(`${path.sep}eight-day`)) {
    const error = new Error("LIVE_HOME_REFUSED");
    error.code = "LIVE_HOME_REFUSED";
    throw error;
  }
  return {
    BUZZARD_SALES_ENABLED: "0",
    BUZZARD_PAYMENT_LIVE: "0",
    BUZZARD_PAYMENT_ENABLED: "0",
    BUZZARD_PRICE_WRITE_ARMED: "0",
    BUZZARD_DB_PATH: db,
    catalogWrite: false,
    liveShipment: false,
  };
}

module.exports = { assertIsolatedEnv };
