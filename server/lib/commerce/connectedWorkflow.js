/**
 * Local dry connected-workflow simulator for the Pusat worktree.
 * Synthetic scenarios only. No live order, payment, cargo, stock, or supplier I/O.
 * Temporary SQLite only. Main catalog database paths are refused, including symlink aliases.
 */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SCENARIOS = Object.freeze([
  "happy",
  "duplicate_order",
  "failed_payment",
  "partial_refund",
  "supplier_unavailable",
  "stock_change",
  "insufficient_profit",
  "shipment_delay",
  "customer_cancel",
  "supplier_refuses_reimbursement",
  "timeout",
  "partial_delivery",
  "cargo_loss",
  "financial_mismatch",
]);

const MAX_SYMLINK_HOPS = 32;

function catalogPathStrings() {
  return [
    path.resolve(__dirname, "..", "..", "data", "buzzard.db"),
    path.resolve(process.cwd(), "server", "data", "buzzard.db"),
    "/workspace/server/data/buzzard.db",
    path.resolve("/workspace/server/data/buzzard.db"),
  ];
}

function catalogDirStrings() {
  return catalogPathStrings().map((candidate) => path.dirname(candidate));
}

function forbiddenBase(filePath) {
  const base = path.basename(String(filePath || ""));
  return !filePath || base === "buzzard.db" || base.startsWith("buzzard_guardian");
}

function matchesCatalogString(filePath) {
  const resolved = path.resolve(String(filePath || ""));
  if (catalogPathStrings().includes(resolved) || catalogPathStrings().includes(String(filePath))) return true;
  if (resolved.includes(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) return true;
  if (catalogDirStrings().includes(resolved)) return true;
  return false;
}

function refuse(code = "PRODUCTION_DB_LOCKED") {
  const err = new Error(code);
  err.code = code;
  throw err;
}

function inspectExisting(current) {
  try {
    return fs.lstatSync(current);
  } catch (err) {
    if (err && err.code === "ENOENT") return null;
    refuse("PRODUCTION_DB_LOCKED");
  }
}

function resolveWithoutOpeningCatalog(dbPath) {
  if (!dbPath) refuse("PRODUCTION_DB_LOCKED");
  let current = path.resolve(String(dbPath));
  const seen = new Set();

  for (let hop = 0; hop < MAX_SYMLINK_HOPS; hop += 1) {
    if (seen.has(current)) refuse("PRODUCTION_DB_LOCKED");
    seen.add(current);
    if (forbiddenBase(current) || matchesCatalogString(current)) refuse("PRODUCTION_DB_LOCKED");

    const stat = inspectExisting(current);
    if (!stat) {
      const parent = path.dirname(current);
      const parentStat = inspectExisting(parent);
      if (parentStat) {
        let parentReal = parent;
        try {
          parentReal = fs.realpathSync(parent);
        } catch {
          refuse("PRODUCTION_DB_LOCKED");
        }
        if (matchesCatalogString(parentReal) || catalogDirStrings().includes(parentReal)) {
          refuse("PRODUCTION_DB_LOCKED");
        }
        const projected = path.join(parentReal, path.basename(current));
        if (forbiddenBase(projected) || matchesCatalogString(projected)) refuse("PRODUCTION_DB_LOCKED");
        return projected;
      }
      return current;
    }

    if (stat.isSymbolicLink()) {
      const target = fs.readlinkSync(current);
      current = path.resolve(path.dirname(current), target);
      continue;
    }

    let real = current;
    try {
      real = fs.realpathSync(current);
    } catch {
      refuse("PRODUCTION_DB_LOCKED");
    }
    if (forbiddenBase(real) || matchesCatalogString(real)) refuse("PRODUCTION_DB_LOCKED");
    return real;
  }

  refuse("PRODUCTION_DB_LOCKED");
}

function isForbiddenDbPath(dbPath) {
  try {
    resolveWithoutOpeningCatalog(dbPath);
    return false;
  } catch (err) {
    if (err && err.code === "PRODUCTION_DB_LOCKED") return true;
    return true;
  }
}

function loadSqlite() {
  try {
    return require("better-sqlite3");
  } catch {
    return require(path.join(__dirname, "..", "..", "node_modules", "better-sqlite3"));
  }
}

function createStore({ dbPath } = {}) {
  const requested =
    dbPath === undefined || dbPath === null
      ? path.join(os.tmpdir(), `buzzard-connected-${crypto.randomBytes(4).toString("hex")}.sqlite`)
      : dbPath;
  const resolved = resolveWithoutOpeningCatalog(requested);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const Database = loadSqlite();
  const db = new Database(resolved);
  db.exec(`
    CREATE TABLE IF NOT EXISTS connected_orders (
      order_id TEXT PRIMARY KEY,
      scenario TEXT NOT NULL,
      live INTEGER NOT NULL,
      body_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  function put(order) {
    db.prepare(
      `INSERT INTO connected_orders (order_id, scenario, live, body_json, updated_at)
       VALUES (?, ?, 0, ?, ?)
       ON CONFLICT(order_id) DO UPDATE SET
         scenario = excluded.scenario,
         live = 0,
         body_json = excluded.body_json,
         updated_at = excluded.updated_at`
    ).run(order.orderId, order.scenario, JSON.stringify(order), new Date().toISOString());
    return order;
  }

  function get(orderId) {
    const row = db.prepare(`SELECT body_json FROM connected_orders WHERE order_id = ?`).get(orderId);
    return row ? JSON.parse(row.body_json) : null;
  }

  function close() {
    db.close();
  }

  return { put, get, close, dbPath: resolved, live: false, durable: true };
}

function buyStock({ humanApproved = false } = {}) {
  return {
    ok: false,
    code: "BLOCKED",
    action: "STOCK_BUY",
    purchased: false,
    live: false,
    humanApprovedAccepted: false,
    humanApprovedRequested: humanApproved === true,
  };
}

function blockedBuy() {
  return buyStock();
}

function baseOrder({ orderId, scenario }) {
  return {
    orderId,
    productId: "SYN-PAD",
    supplierId: "SYN-SUP",
    customerId: "SYN-CUST",
    scenario,
    live: false,
    reachedNetwork: false,
    realOrder: false,
    stages: {},
    events: [],
    ledger: [],
    consistent: true,
  };
}

function runIsolatedOrder({ scenario = "happy", store = null, orderId } = {}) {
  const owned = !store;
  const active = store || createStore();
  const id = orderId || (scenario === "duplicate_order" ? "SYN-DUP" : `SYN-${crypto.randomBytes(4).toString("hex")}`);

  if (scenario === "duplicate_order") {
    const existing = active.get(id);
    if (!existing) {
      runIsolatedOrder({ scenario: "happy", store: active, orderId: id });
    }
    const duplicate = {
      ...baseOrder({ orderId: id, scenario }),
      events: [
        { ok: true, orderId: id, live: false, realOrder: false },
        { ok: false, code: "DUPLICATE_ORDER", live: false },
      ],
    };
    const saved = active.put(duplicate);
    if (owned) active.close();
    return saved;
  }

  const order = baseOrder({ orderId: id, scenario });
  order.stages.product = { sku: "SYN-PAD", name: "Synthetic pad", live: false };
  order.stages.inventory = { qty: scenario === "stock_change" ? 0 : 1, warehouse: false, buy: blockedBuy().code };

  if (scenario === "stock_change") {
    const purchase = buyStock({ humanApproved: true });
    order.events.push({
      step: "stock",
      qty: 0,
      buy: purchase.code,
      purchased: purchase.purchased,
      live: false,
      humanApprovalAccepted: purchase.humanApprovedAccepted,
    });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  if (scenario === "failed_payment") {
    order.stages.payment = { sent: false, moneyMoved: false, live: false };
    order.events.push({ step: "payment", sent: false, moneyMoved: false, live: false });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  if (scenario === "timeout") {
    order.events.push({ step: "timeout", code: "ISOLATED_TIMEOUT", reachedNetwork: false, live: false });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  if (scenario === "partial_delivery") {
    order.events.push({ step: "delivery", qtyOrdered: 2, qtyDelivered: 1, live: false, liveShipment: false });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  if (scenario === "cargo_loss") {
    order.events.push({ step: "carrier", status: "LOST", liveShipment: false, live: false });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  if (scenario === "financial_mismatch") {
    order.ledger.push({ kind: "CUSTOMER_REFUND", amount: 5, assumedSupplierCredit: false });
    order.ledger.push({ kind: "SUPPLIER_CREDIT", amount: 5, assumedSupplierCredit: true });
    order.consistent = false;
    order.events.push({ step: "reconciliation", consistent: false, live: false });
    const saved = active.put(order);
    if (owned) active.close();
    return saved;
  }

  order.stages.payment = { sent: false, moneyMoved: false, live: false };
  order.events.push({ orderId: id, ok: true, live: false, realOrder: false, reachedNetwork: false });
  const saved = active.put(order);
  if (owned) active.close();
  return saved;
}

function runConnected(scenario = "happy") {
  const store = createStore();
  const orderId = scenario === "duplicate_order" ? "SYN-DUP" : undefined;
  const order = runIsolatedOrder({ scenario, store, orderId });
  store.close();
  return {
    ...order,
    live: false,
    reachedNetwork: false,
    realOrder: false,
    engines: 11,
    events: order.events,
    scenario: order.scenario,
    consistent: order.consistent,
  };
}

function runAll() {
  const store = createStore();
  const result = Object.fromEntries(
    SCENARIOS.map((name) => [name, runIsolatedOrder({ scenario: name, store, orderId: `SYN-${name}` })])
  );
  store.close();
  return result;
}

module.exports = {
  runConnected,
  runAll,
  runIsolatedOrder,
  createStore,
  buyStock,
  SCENARIOS,
  isForbiddenDbPath,
};
