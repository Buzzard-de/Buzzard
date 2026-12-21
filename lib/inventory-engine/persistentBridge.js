/**
 * Optional bridge from product/order engines to the G03 persistent inventory store.
 * Opens the isolated G03 SQLite file only when that store is already in use.
 * Never opens buzzard.db. STOCK_BUY stays BLOCKED.
 */
const fs = module.require("fs");
const path = module.require("path");

const DEFAULT_STORE_PATH = "/tmp/buzzard-final-c293/isolated-db/g03-inventory.sqlite";

function persistentStorePath() {
  return path.resolve(String(process.env.BUZZARD_FINAL_WAVE_G03_DB || DEFAULT_STORE_PATH));
}

function persistentStoreAvailable() {
  if (process.env.BUZZARD_FINAL_WAVE_G03_DB) return true;
  try {
    const inventory = module.require("./persistentInventory");
    const openPath = inventory.getPersistentStorePath && inventory.getPersistentStorePath();
    if (openPath && fs.existsSync(openPath)) return true;
  } catch {
    /* store module unavailable */
  }
  return fs.existsSync(DEFAULT_STORE_PATH);
}

function loadPersistentInventory() {
  if (!persistentStoreAvailable()) return null;
  return module.require("./persistentInventory");
}

function readPersistentAvailability(query = {}) {
  const inventory = loadPersistentInventory();
  if (!inventory) return null;
  if (!inventory.hasPersistentStockRecord(query)) return null;
  return inventory.getStockAvailability(query);
}

function hasPersistentOffer(query = {}) {
  const inventory = loadPersistentInventory();
  if (!inventory) return false;
  return inventory.hasPersistentStockRecord(query);
}

function reservePersistentStock(input = {}) {
  const inventory = loadPersistentInventory();
  if (!inventory) return null;
  return inventory.reserveStock(input);
}

function releasePersistentStock(reservationId) {
  const inventory = loadPersistentInventory();
  if (!inventory) return null;
  const found = inventory.getPersistentReservation(reservationId);
  if (!found || found.ok !== true) return null;
  return inventory.releaseStock(reservationId);
}

function consumePersistentStock(reservationId) {
  const inventory = loadPersistentInventory();
  if (!inventory) return null;
  const found = inventory.getPersistentReservation(reservationId);
  if (!found || found.ok !== true) return null;
  return inventory.consumeStock(reservationId);
}

function getPersistentReservation(reservationId) {
  const inventory = loadPersistentInventory();
  if (!inventory) return null;
  const found = inventory.getPersistentReservation(reservationId);
  if (!found || found.ok !== true) return null;
  return found.data;
}

module.exports = {
  persistentStoreAvailable,
  persistentStorePath,
  readPersistentAvailability,
  hasPersistentOffer,
  reservePersistentStock,
  releasePersistentStock,
  consumePersistentStock,
  getPersistentReservation,
};
