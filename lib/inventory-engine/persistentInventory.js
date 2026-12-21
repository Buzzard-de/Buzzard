/**
 * Persistent local/dry-run inventory runtime for the final completion wave.
 * live stays false. STOCK_BUY stays BLOCKED. No real supplier purchase.
 */
const { envelope, fail } = module.require("../../server/lib/finalWave/envelope");
const {
  openPersistentStore,
  closePersistentStore,
  getPersistentStorePath,
  withImmediateTransaction,
} = module.require("./persistentStore");

const STOCK_BUY_STATUS = "BLOCKED";
const DEFAULT_BUFFER = 5;
const DEFAULT_STALE_AFTER_MS = 14_400_000;
const DEFAULT_TTL_MS = 900_000;
const MAX_RESERVATION_QTY = 99;
const LOW_STOCK_THRESHOLD = 5;
const FIXTURE_SKU_MAP = Object.freeze({
  "TSA-TIRE-225-45-17": "reifen-pilot-sport",
  "TSA-OIL-5W30-5L": "motoroel-5w30",
  "TSA-DISC-280": "bremsscheibe-280",
  "TSA-PADS-FRONT": "bremsbelaege-vorder",
});

let reservationSeq = 0;
let ledgerSeq = 0;
let linkSeq = 0;
let syncSeq = 0;

function nowIso() {
  return new Date().toISOString();
}

function db() {
  return openPersistentStore();
}

function bool(value) {
  return Number(value) === 1;
}

function applyBuffer(quantity, bufferType, bufferValue) {
  const qty = Math.max(0, Number(quantity) || 0);
  const value = Math.max(0, Number(bufferValue) || 0);
  if (bufferType === "percentage") {
    return Math.max(0, qty - Math.floor(qty * value));
  }
  return Math.max(0, qty - Math.floor(value));
}

function deriveStatus(quantity, flags) {
  if (flags.manuallyDiscontinued) return "DISCONTINUED";
  if (flags.isStale) return "STALE";
  if (quantity <= 0) return "OUT_OF_STOCK";
  if (quantity <= LOW_STOCK_THRESHOLD) return "LOW_STOCK";
  return "IN_STOCK";
}

function isStale(lastSuccessfulSyncAt, staleAfterMs) {
  if (!lastSuccessfulSyncAt) return true;
  const last = new Date(lastSuccessfulSyncAt).getTime();
  if (Number.isNaN(last)) return true;
  return Date.now() - last > (staleAfterMs || DEFAULT_STALE_AFTER_MS);
}

function rowToRecord(row) {
  if (!row) return null;
  return {
    productId: row.product_id,
    supplierId: row.supplier_id,
    supplierOfferId: row.supplier_offer_id,
    supplierSku: row.supplier_sku,
    ean: row.ean || undefined,
    quantity: row.quantity,
    availableQuantity: row.available_quantity,
    saleableQuantity: row.saleable_quantity,
    reservedQuantity: row.reserved_quantity,
    stockBuffer: { type: row.buffer_type, value: row.buffer_value },
    stockStatus: row.stock_status,
    lastSyncedAt: row.last_synced_at,
    lastSuccessfulSyncAt: row.last_successful_sync_at,
    lastSyncFailed: bool(row.last_sync_failed),
    manuallyPaused: bool(row.manually_paused),
    manuallyDiscontinued: bool(row.manually_discontinued),
    isStale: bool(row.is_stale),
    staleAfterMs: row.stale_after_ms,
    stalePolicy: row.stale_policy,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToReservation(row) {
  if (!row) return null;
  return {
    reservationId: row.reservation_id,
    productId: row.product_id,
    supplierId: row.supplier_id,
    supplierOfferId: row.supplier_offer_id,
    quantity: row.quantity,
    orderId: row.order_id || undefined,
    status: row.status,
    isSupplierConfirmed: false,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function holdingSql() {
  return `(status = 'ACTIVE' OR (status = 'CONSUMED' AND reconciled = 0))`;
}

function getRecordRow(store, productId, supplierId, supplierOfferId) {
  return store
    .prepare(
      `SELECT * FROM stock_records
       WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
    )
    .get(productId, supplierId, supplierOfferId);
}

function listRecordRows(store, filter = {}) {
  const clauses = [];
  const params = [];
  if (filter.productId) {
    clauses.push("product_id = ?");
    params.push(filter.productId);
  }
  if (filter.supplierId) {
    clauses.push("supplier_id = ?");
    params.push(filter.supplierId);
  }
  if (filter.sku) {
    clauses.push("supplier_sku = ?");
    params.push(filter.sku);
  }
  if (filter.ean) {
    clauses.push("ean = ?");
    params.push(filter.ean);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return store.prepare(`SELECT * FROM stock_records ${where}`).all(...params);
}

function reservedQuantity(store, productId, supplierId, supplierOfferId) {
  const row = store
    .prepare(
      `SELECT COALESCE(SUM(quantity), 0) AS total FROM reservations
       WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?
         AND ${holdingSql()}`
    )
    .get(productId, supplierId, supplierOfferId);
  return Number(row?.total || 0);
}

function expireReservations(store) {
  const now = nowIso();
  const expired = store
    .prepare(
      `SELECT * FROM reservations WHERE status = 'ACTIVE' AND expires_at <= ?`
    )
    .all(now);
  if (!expired.length) return [];
  const update = store.prepare(
    `UPDATE reservations SET status = 'EXPIRED', updated_at = ? WHERE reservation_id = ?`
  );
  for (const row of expired) {
    update.run(now, row.reservation_id);
    recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    appendLedger(store, {
      changeType: "EXPIRE",
      productId: row.product_id,
      supplierId: row.supplier_id,
      supplierOfferId: row.supplier_offer_id,
      reservationId: row.reservation_id,
      orderId: row.order_id,
      source: "reservation-ttl",
      reason: "RESERVATION_EXPIRED",
    });
  }
  return expired;
}

function computeQuantities(row, reserved) {
  const stale = isStale(row.last_successful_sync_at, row.stale_after_ms);
  const discontinued = bool(row.manually_discontinued);
  const paused = bool(row.manually_paused);
  let available = row.quantity;
  if (discontinued) available = 0;
  else if (stale && row.stale_policy === "BLOCK_SALE") available = 0;
  else if (!row.last_successful_sync_at) available = 0;

  const status = deriveStatus(row.quantity, {
    manuallyDiscontinued: discontinued,
    isStale: stale,
  });

  let saleable = 0;
  if (!discontinued && !paused && status !== "OUT_OF_STOCK") {
    if (!(stale && row.stale_policy === "BLOCK_SALE")) {
      saleable = Math.max(0, applyBuffer(available, row.buffer_type, row.buffer_value) - reserved);
    }
  }

  return {
    availableQuantity: available,
    saleableQuantity: saleable,
    reservedQuantity: reserved,
    stockStatus: status,
    isStale: stale,
  };
}

function recomputeRecord(store, productId, supplierId, supplierOfferId) {
  const row = getRecordRow(store, productId, supplierId, supplierOfferId);
  if (!row) return null;
  const reserved = reservedQuantity(store, productId, supplierId, supplierOfferId);
  const next = computeQuantities(row, reserved);
  const updatedAt = nowIso();
  store
    .prepare(
      `UPDATE stock_records SET
         available_quantity = ?,
         saleable_quantity = ?,
         reserved_quantity = ?,
         stock_status = ?,
         is_stale = ?,
         updated_at = ?
       WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
    )
    .run(
      next.availableQuantity,
      next.saleableQuantity,
      next.reservedQuantity,
      next.stockStatus,
      next.isStale ? 1 : 0,
      updatedAt,
      productId,
      supplierId,
      supplierOfferId
    );
  return rowToRecord(getRecordRow(store, productId, supplierId, supplierOfferId));
}

function nextId(prefix, seqName) {
  if (seqName === "reservation") reservationSeq += 1;
  if (seqName === "ledger") ledgerSeq += 1;
  if (seqName === "link") linkSeq += 1;
  if (seqName === "sync") syncSeq += 1;
  const seq =
    seqName === "reservation"
      ? reservationSeq
      : seqName === "ledger"
        ? ledgerSeq
        : seqName === "link"
          ? linkSeq
          : syncSeq;
  return `${prefix}_${Date.now()}_${seq}_${Math.random().toString(36).slice(2, 8)}`;
}

function appendLedger(store, entry) {
  const createdAt = nowIso();
  const record = entry.productId && entry.supplierId && entry.supplierOfferId
    ? getRecordRow(store, entry.productId, entry.supplierId, entry.supplierOfferId)
    : null;
  const reservedAfter = record
    ? reservedQuantity(store, entry.productId, entry.supplierId, entry.supplierOfferId)
    : entry.reservedAfter ?? null;
  store
    .prepare(
      `INSERT INTO stock_ledger (
         ledger_id, change_type, product_id, supplier_id, supplier_offer_id,
         previous_quantity, new_quantity, delta, reserved_before, reserved_after,
         reservation_id, order_id, source, reason, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nextId("led", "ledger"),
      entry.changeType,
      entry.productId,
      entry.supplierId || null,
      entry.supplierOfferId || null,
      entry.previousQuantity ?? record?.quantity ?? null,
      entry.newQuantity ?? record?.quantity ?? null,
      entry.delta ??
        (entry.previousQuantity != null && entry.newQuantity != null
          ? entry.newQuantity - entry.previousQuantity
          : null),
      entry.reservedBefore ?? null,
      reservedAfter,
      entry.reservationId || null,
      entry.orderId || null,
      entry.source || "local-dry-run",
      entry.reason || entry.changeType,
      createdAt
    );
}

function upsertIdentityLink(store, link) {
  store
    .prepare(
      `INSERT OR IGNORE INTO identity_links (
         link_id, link_type, product_id, sku, ean, supplier_id, supplier_offer_id,
         order_id, reservation_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nextId("lnk", "link"),
      link.linkType,
      link.productId || null,
      link.sku || null,
      link.ean || null,
      link.supplierId || null,
      link.supplierOfferId || null,
      link.orderId || null,
      link.reservationId || null,
      nowIso()
    );
}

function linkProductIdentity(store, record) {
  upsertIdentityLink(store, {
    linkType: "PRODUCT_OFFER",
    productId: record.productId,
    sku: record.supplierSku,
    ean: record.ean,
    supplierId: record.supplierId,
    supplierOfferId: record.supplierOfferId,
  });
  if (record.supplierSku) {
    upsertIdentityLink(store, {
      linkType: "PRODUCT_SKU",
      productId: record.productId,
      sku: record.supplierSku,
    });
  }
  if (record.ean) {
    upsertIdentityLink(store, {
      linkType: "PRODUCT_EAN",
      productId: record.productId,
      ean: record.ean,
    });
  }
}

function resolveProductId(store, query) {
  if (query.productId && String(query.productId).trim()) return String(query.productId).trim();
  if (query.sku && String(query.sku).trim()) {
    const sku = String(query.sku).trim();
    if (FIXTURE_SKU_MAP[sku]) return FIXTURE_SKU_MAP[sku];
    const bySku = store.prepare(`SELECT product_id FROM stock_records WHERE supplier_sku = ? LIMIT 1`).get(sku);
    if (bySku) return bySku.product_id;
    const link = store.prepare(`SELECT product_id FROM identity_links WHERE sku = ? AND product_id IS NOT NULL LIMIT 1`).get(sku);
    if (link) return link.product_id;
  }
  if (query.ean && String(query.ean).trim()) {
    const ean = String(query.ean).trim();
    const byEan = store.prepare(`SELECT product_id FROM stock_records WHERE ean = ? LIMIT 1`).get(ean);
    if (byEan) return byEan.product_id;
    const link = store.prepare(`SELECT product_id FROM identity_links WHERE ean = ? AND product_id IS NOT NULL LIMIT 1`).get(ean);
    if (link) return link.product_id;
  }
  return undefined;
}

function findOffer(store, input) {
  if (input.productId && input.supplierId && input.supplierOfferId) {
    return getRecordRow(store, input.productId, input.supplierId, input.supplierOfferId);
  }
  const productId = resolveProductId(store, input);
  if (!productId) return null;
  const rows = listRecordRows(store, {
    productId,
    supplierId: input.supplierId,
  }).filter((row) => !input.supplierOfferId || row.supplier_offer_id === input.supplierOfferId);
  return rows[0] || null;
}

function parseQuantity(rawQuantity) {
  if (rawQuantity == null || rawQuantity === "") {
    return { valid: false, error: "MISSING_STOCK" };
  }
  if (typeof rawQuantity === "string" && rawQuantity.trim() !== "" && Number.isNaN(Number(rawQuantity))) {
    return { valid: false, error: "INVALID_STOCK" };
  }
  const parsed = Number(rawQuantity);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, error: "INVALID_STOCK" };
  }
  return { valid: true, quantity: Math.floor(parsed) };
}

function safetyExtra(extra = {}) {
  return {
    stockBuy: STOCK_BUY_STATUS,
    purchased: false,
    supplierPurchase: false,
    realMoneyMovement: false,
    ...extra,
  };
}

function ok(extra = {}) {
  return envelope(true, safetyExtra(extra));
}

function bad(code, extra = {}) {
  return fail(code, safetyExtra(extra));
}

function getInventorySafetyState() {
  return ok({
    code: "SAFETY_OK",
    data: {
      live: false,
      dryRun: true,
      stockBuy: STOCK_BUY_STATUS,
      salesEnabled: false,
      purchased: false,
      supplierPurchase: false,
      realMoneyMovement: false,
      storePath: getPersistentStorePath(),
    },
  });
}

function requestStockBuy() {
  return bad("STOCK_BUY_BLOCKED", {
    error: "STOCK_BUY stays BLOCKED. No real supplier stock purchase.",
    purchased: false,
    data: { purchased: false, stockBuy: STOCK_BUY_STATUS },
  });
}

function syncSupplierStockLocal(input = {}) {
  const store = db();
  const supplierId = String(input.supplierId || "").trim();
  if (!supplierId) {
    return bad("SUPPLIER_ID_MISSING", { error: "supplierId is required for local stock sync." });
  }
  const records = Array.isArray(input.records) ? input.records : [];
  const syncType = input.syncType || "FULL_STOCK_SYNC";
  const startedAt = nowIso();
  const result = {
    syncType,
    supplierId,
    productsProcessed: 0,
    productsUpdated: 0,
    productsFailed: 0,
    errors: [],
    live: false,
    dryRun: true,
    purchased: false,
    startedAt,
    completedAt: startedAt,
  };

  withImmediateTransaction(store, () => {
    expireReservations(store);
    for (const rec of records) {
      result.productsProcessed += 1;
      const supplierSku = String(rec.supplierSku || rec.sku || "").trim();
      const productId =
        String(rec.productId || "").trim() || FIXTURE_SKU_MAP[supplierSku] || resolveProductId(store, { sku: supplierSku, ean: rec.ean });
      if (!productId) {
        result.productsFailed += 1;
        result.errors.push({ code: "UNKNOWN_SKU", message: `No product mapping for ${supplierSku || "(missing sku)"}` });
        continue;
      }
      const supplierOfferId = String(rec.supplierOfferId || supplierSku || productId).trim();
      if (rec.syncFailed) {
        const existing = getRecordRow(store, productId, supplierId, supplierOfferId);
        if (!existing) {
          result.productsFailed += 1;
          result.errors.push({ productId, code: "STOCK_RECORD_NOT_FOUND", message: "Sync failure with no last known stock." });
          continue;
        }
        store
          .prepare(
            `UPDATE stock_records SET last_synced_at = ?, last_sync_failed = 1, updated_at = ?
             WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
          )
          .run(nowIso(), nowIso(), productId, supplierId, supplierOfferId);
        recomputeRecord(store, productId, supplierId, supplierOfferId);
        appendLedger(store, {
          changeType: "SYNC_FAILURE",
          productId,
          supplierId,
          supplierOfferId,
          previousQuantity: existing.quantity,
          newQuantity: existing.quantity,
          source: rec.source || supplierId,
          reason: rec.error || "SUPPLIER_UNAVAILABLE",
        });
        result.productsUpdated += 1;
        continue;
      }

      if (rec.discontinued) {
        upsertStockFromSync(store, {
          productId,
          supplierId,
          supplierOfferId,
          supplierSku: supplierSku || supplierOfferId,
          ean: rec.ean,
          quantity: 0,
          bufferType: rec.bufferType,
          bufferValue: rec.bufferValue,
          source: rec.source || supplierId,
          discontinued: true,
        });
        result.productsUpdated += 1;
        continue;
      }

      const parsed = parseQuantity(rec.rawQuantity);
      if (!parsed.valid) {
        result.productsFailed += 1;
        result.errors.push({ productId, code: parsed.error, message: parsed.error });
        appendLedger(store, {
          changeType: "STOCK_INVALID",
          productId,
          supplierId,
          supplierOfferId,
          source: rec.source || supplierId,
          reason: parsed.error,
        });
        continue;
      }

      upsertStockFromSync(store, {
        productId,
        supplierId,
        supplierOfferId,
        supplierSku: supplierSku || supplierOfferId,
        ean: rec.ean,
        quantity: parsed.quantity,
        bufferType: rec.bufferType,
        bufferValue: rec.bufferValue,
        source: rec.source || supplierId,
        discontinued: false,
      });
      result.productsUpdated += 1;
    }

    result.completedAt = nowIso();
    store
      .prepare(
        `INSERT INTO sync_runs (
           sync_id, supplier_id, sync_type, products_processed, products_updated, products_failed,
           live, dry_run, purchased, started_at, completed_at
         ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, 0, ?, ?)`
      )
      .run(
        nextId("sync", "sync"),
        supplierId,
        syncType,
        result.productsProcessed,
        result.productsUpdated,
        result.productsFailed,
        result.startedAt,
        result.completedAt
      );
  });

  return ok({
    code: result.productsFailed > 0 ? "SYNC_PARTIAL" : "SYNC_OK",
    data: result,
  });
}

function reconcileConsumed(store, productId, supplierId, supplierOfferId, previousQuantity, newQuantity) {
  let remainingDrop = Math.max(0, previousQuantity - newQuantity);
  if (remainingDrop <= 0) return 0;
  const pending = store
    .prepare(
      `SELECT * FROM reservations
       WHERE status = 'CONSUMED' AND reconciled = 0
         AND product_id = ? AND supplier_id = ? AND supplier_offer_id = ?
       ORDER BY created_at ASC`
    )
    .all(productId, supplierId, supplierOfferId);
  let released = 0;
  const mark = store.prepare(`UPDATE reservations SET reconciled = 1, updated_at = ? WHERE reservation_id = ?`);
  for (const reservation of pending) {
    if (remainingDrop < reservation.quantity) break;
    mark.run(nowIso(), reservation.reservation_id);
    remainingDrop -= reservation.quantity;
    released += reservation.quantity;
  }
  return released;
}

function upsertStockFromSync(store, input) {
  const existing = getRecordRow(store, input.productId, input.supplierId, input.supplierOfferId);
  const previousQuantity = existing?.quantity ?? 0;
  const reservedBefore = existing
    ? reservedQuantity(store, input.productId, input.supplierId, input.supplierOfferId)
    : 0;
  const now = nowIso();
  const bufferType = input.bufferType || existing?.buffer_type || "absolute";
  const bufferValue =
    input.bufferValue != null ? Number(input.bufferValue) : existing?.buffer_value ?? DEFAULT_BUFFER;

  if (!existing) {
    store
      .prepare(
        `INSERT INTO stock_records (
           product_id, supplier_id, supplier_offer_id, supplier_sku, ean,
           quantity, available_quantity, saleable_quantity, reserved_quantity,
           buffer_type, buffer_value, stock_status, last_synced_at, last_successful_sync_at,
           last_sync_failed, manually_paused, manually_discontinued, is_stale,
           stale_after_ms, stale_policy, source, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, 'UNKNOWN', ?, ?, 0, 0, ?, 0, ?, 'BLOCK_SALE', ?, ?, ?)`
      )
      .run(
        input.productId,
        input.supplierId,
        input.supplierOfferId,
        input.supplierSku,
        input.ean || null,
        input.quantity,
        bufferType,
        bufferValue,
        now,
        now,
        input.discontinued ? 1 : 0,
        DEFAULT_STALE_AFTER_MS,
        input.source,
        now,
        now
      );
  } else {
    store
      .prepare(
        `UPDATE stock_records SET
           supplier_sku = ?,
           ean = COALESCE(?, ean),
           quantity = ?,
           buffer_type = ?,
           buffer_value = ?,
           last_synced_at = ?,
           last_successful_sync_at = ?,
           last_sync_failed = 0,
           manually_discontinued = ?,
           source = ?,
           updated_at = ?
         WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
      )
      .run(
        input.supplierSku,
        input.ean || null,
        input.quantity,
        bufferType,
        bufferValue,
        now,
        now,
        input.discontinued ? 1 : 0,
        input.source,
        now,
        input.productId,
        input.supplierId,
        input.supplierOfferId
      );
  }

  reconcileConsumed(store, input.productId, input.supplierId, input.supplierOfferId, previousQuantity, input.quantity);
  const record = recomputeRecord(store, input.productId, input.supplierId, input.supplierOfferId);
  linkProductIdentity(store, record);
  appendLedger(store, {
    changeType: existing ? "STOCK_SYNC" : "STOCK_CREATE",
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    previousQuantity,
    newQuantity: input.quantity,
    reservedBefore,
    source: input.source,
    reason: input.discontinued ? "SUPPLIER_DISCONTINUED" : "LOCAL_SUPPLIER_SYNC",
  });
  return record;
}

function getStockAvailability(query = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const requestedQuantity = query.quantity == null || query.quantity === "" ? 1 : Number(query.quantity);
    if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
      return bad("INVALID_QUANTITY", { error: "Availability quantity must be a positive integer." });
    }

    let rows = [];
    if (query.productId && query.supplierId && query.supplierOfferId) {
      const row = getRecordRow(store, query.productId, query.supplierId, query.supplierOfferId);
      if (!row) return bad("STOCK_RECORD_NOT_FOUND", { error: "No local stock record for the requested offer." });
      rows = [row];
    } else {
      const productId = resolveProductId(store, query);
      if (!productId) {
        return bad("PRODUCT_ID_MISSING", { error: "Provide productId, sku, or ean to read stock availability." });
      }
      rows = listRecordRows(store, { productId, supplierId: query.supplierId });
    }

    const offers = rows.map((row) => {
      const live = recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
      let saleable = live.saleableQuantity > 0 && !live.manuallyPaused && !live.manuallyDiscontinued;
      let reason;
      if (live.manuallyPaused) {
        saleable = false;
        reason = "OFFER_PAUSED";
      } else if (live.manuallyDiscontinued || live.stockStatus === "DISCONTINUED") {
        saleable = false;
        reason = "DISCONTINUED";
      } else if (live.isStale && live.stalePolicy === "BLOCK_SALE") {
        saleable = false;
        reason = "STALE_STOCK";
      } else if (live.saleableQuantity <= 0) {
        saleable = false;
        reason = "NO_SALEABLE_STOCK";
      }
      return {
        productId: live.productId,
        supplierId: live.supplierId,
        supplierOfferId: live.supplierOfferId,
        supplierSku: live.supplierSku,
        quantity: live.quantity,
        availableQuantity: live.availableQuantity,
        saleableQuantity: live.saleableQuantity,
        reservedQuantity: live.reservedQuantity,
        stockStatus: live.stockStatus,
        isStale: live.isStale,
        saleable,
        reason,
      };
    });

    const saleableQuantity = offers.filter((offer) => offer.saleable).reduce((sum, offer) => sum + offer.saleableQuantity, 0);
    const snapshot = {
      productId: offers[0]?.productId || resolveProductId(store, query),
      sku: query.sku || offers[0]?.supplierSku,
      ean: query.ean,
      requestedQuantity,
      saleableQuantity,
      available: saleableQuantity >= requestedQuantity,
      offers,
    };
    return ok({
      code: snapshot.available ? "AVAILABLE" : "UNAVAILABLE",
      data: snapshot,
    });
  });
}

function reserveStock(input = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const quantity = Number(input.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return bad("INVALID_QUANTITY", { error: "Reservation quantity must be a positive integer." });
    }
    if (quantity > MAX_RESERVATION_QTY) {
      return bad("QUANTITY_TOO_HIGH", { error: "Reservation quantity exceeds the local maximum." });
    }

    const row = findOffer(store, input);
    if (!row) return bad("STOCK_RECORD_NOT_FOUND", { error: "Inventory record not found." });
    const live = recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    if (live.manuallyPaused) return bad("OFFER_PAUSED", { error: "Paused offers cannot be reserved." });
    if (live.manuallyDiscontinued || live.stockStatus === "DISCONTINUED") {
      return bad("OFFER_DISCONTINUED", { error: "Discontinued offers cannot be reserved." });
    }
    if (live.isStale && live.stalePolicy === "BLOCK_SALE") {
      return bad("STALE_STOCK", { error: "Stale stock cannot be reserved." });
    }

    const orderId = input.orderId ? String(input.orderId).trim() : "";
    if (orderId) {
      const existing = store
        .prepare(
          `SELECT * FROM reservations
           WHERE status = 'ACTIVE' AND order_id = ?
             AND product_id = ? AND supplier_id = ? AND supplier_offer_id = ?`
        )
        .get(orderId, live.productId, live.supplierId, live.supplierOfferId);
      if (existing) {
        if (existing.quantity === quantity) {
          return ok({ code: "RESERVED_REPLAY", data: rowToReservation(existing) });
        }
        return bad("ORDER_RESERVATION_CONFLICT", { error: "The same order already holds a different quantity." });
      }
    }

    const reservedBefore = reservedQuantity(store, live.productId, live.supplierId, live.supplierOfferId);
    const saleable = Math.max(
      0,
      applyBuffer(live.availableQuantity, live.stockBuffer.type, live.stockBuffer.value) - reservedBefore
    );
    if (quantity > saleable) {
      return bad("INSUFFICIENT_SALEABLE_STOCK", {
        error: "Reservation would oversell local saleable stock.",
        data: { saleableQuantity: saleable, requested: quantity },
      });
    }

    const now = nowIso();
    const reservation = {
      reservationId: nextId(`res_${live.productId}`, "reservation"),
      productId: live.productId,
      supplierId: live.supplierId,
      supplierOfferId: live.supplierOfferId,
      quantity,
      orderId: orderId || undefined,
      status: "ACTIVE",
      isSupplierConfirmed: false,
      createdAt: now,
      expiresAt: new Date(Date.now() + DEFAULT_TTL_MS).toISOString(),
    };

    store
      .prepare(
        `INSERT INTO reservations (
           reservation_id, product_id, supplier_id, supplier_offer_id, quantity, order_id,
           status, is_supplier_confirmed, reconciled, created_at, expires_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', 0, 0, ?, ?, ?)`
      )
      .run(
        reservation.reservationId,
        reservation.productId,
        reservation.supplierId,
        reservation.supplierOfferId,
        reservation.quantity,
        reservation.orderId || null,
        reservation.createdAt,
        reservation.expiresAt,
        reservation.createdAt
      );

    recomputeRecord(store, live.productId, live.supplierId, live.supplierOfferId);
    appendLedger(store, {
      changeType: "RESERVE",
      productId: live.productId,
      supplierId: live.supplierId,
      supplierOfferId: live.supplierOfferId,
      previousQuantity: live.quantity,
      newQuantity: live.quantity,
      reservedBefore,
      reservationId: reservation.reservationId,
      orderId: reservation.orderId,
      source: "reservation",
      reason: "LOCAL_RESERVE",
    });
    if (orderId) {
      upsertIdentityLink(store, {
        linkType: "PRODUCT_ORDER",
        productId: live.productId,
        sku: live.supplierSku,
        supplierId: live.supplierId,
        supplierOfferId: live.supplierOfferId,
        orderId,
        reservationId: reservation.reservationId,
      });
      upsertIdentityLink(store, {
        linkType: "ORDER_RESERVATION",
        productId: live.productId,
        orderId,
        reservationId: reservation.reservationId,
      });
    }

    return ok({ code: "RESERVED", data: reservation });
  });
}

function getPersistentReservation(reservationId) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const id = String(reservationId || "").trim();
    if (!id) return bad("RESERVATION_ID_MISSING", { error: "reservationId is required." });
    const row = store.prepare(`SELECT * FROM reservations WHERE reservation_id = ?`).get(id);
    if (!row) return bad("RESERVATION_NOT_FOUND", { error: "Reservation not found." });
    return ok({ code: "RESERVATION_FOUND", data: rowToReservation(row) });
  });
}

function hasPersistentStockRecord(query = {}) {
  const store = db();
  const productId = String(query.productId || "").trim();
  const supplierId = String(query.supplierId || "").trim();
  const supplierOfferId = String(query.supplierOfferId || query.supplierSku || query.sku || "").trim();
  if (productId && supplierId && supplierOfferId) {
    return Boolean(getRecordRow(store, productId, supplierId, supplierOfferId));
  }
  if (!productId && !query.sku && !query.ean) return false;
  const resolved = productId || resolveProductId(store, query);
  if (!resolved) return false;
  return listRecordRows(store, { productId: resolved, supplierId: query.supplierId }).length > 0;
}

function consumeStock(reservationId) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const id = String(reservationId || "").trim();
    if (!id) return bad("RESERVATION_ID_MISSING", { error: "reservationId is required." });
    const row = store.prepare(`SELECT * FROM reservations WHERE reservation_id = ?`).get(id);
    if (!row) return bad("RESERVATION_NOT_FOUND", { error: "Reservation not found." });
    if (row.status !== "ACTIVE") return bad("RESERVATION_NOT_ACTIVE", { error: "Reservation is not active." });

    store
      .prepare(`UPDATE reservations SET status = 'CONSUMED', updated_at = ? WHERE reservation_id = ?`)
      .run(nowIso(), id);
    recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    appendLedger(store, {
      changeType: "CONSUME",
      productId: row.product_id,
      supplierId: row.supplier_id,
      supplierOfferId: row.supplier_offer_id,
      reservationId: id,
      orderId: row.order_id,
      source: "reservation",
      reason: "LOCAL_CONSUME",
    });
    return ok({ code: "CONSUMED", data: { ...rowToReservation(row), status: "CONSUMED" } });
  });
}

function releaseStock(reservationId) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const id = String(reservationId || "").trim();
    if (!id) return bad("RESERVATION_ID_MISSING", { error: "reservationId is required." });
    const row = store.prepare(`SELECT * FROM reservations WHERE reservation_id = ?`).get(id);
    if (!row) return bad("RESERVATION_NOT_FOUND", { error: "Reservation not found." });
    if (row.status !== "ACTIVE") return bad("RESERVATION_NOT_ACTIVE", { error: "Reservation is not active." });

    const reservedBefore = reservedQuantity(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    store
      .prepare(`UPDATE reservations SET status = 'RELEASED', updated_at = ? WHERE reservation_id = ?`)
      .run(nowIso(), id);
    recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    appendLedger(store, {
      changeType: "RELEASE",
      productId: row.product_id,
      supplierId: row.supplier_id,
      supplierOfferId: row.supplier_offer_id,
      reservedBefore,
      reservationId: id,
      orderId: row.order_id,
      source: "reservation",
      reason: "LOCAL_RELEASE",
    });
    return ok({ code: "RELEASED", data: { ...rowToReservation(row), status: "RELEASED" } });
  });
}

function inspectRecord(store, row) {
  const issues = [];
  const identity = {
    productId: row.product_id,
    supplierId: row.supplier_id,
    supplierOfferId: row.supplier_offer_id,
  };
  const held = reservedQuantity(store, row.product_id, row.supplier_id, row.supplier_offer_id);
  const expected = computeQuantities(row, held);

  if (row.reserved_quantity !== held) {
    issues.push({
      ...identity,
      code: "RESERVED_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "Record reservedQuantity does not match holding reservations.",
      expected: held,
      actual: row.reserved_quantity,
    });
  }
  if (row.available_quantity !== expected.availableQuantity) {
    issues.push({
      ...identity,
      code: "AVAILABLE_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "availableQuantity does not match supplier quantity and safety flags.",
      expected: expected.availableQuantity,
      actual: row.available_quantity,
    });
  }
  if (row.saleable_quantity !== expected.saleableQuantity) {
    issues.push({
      ...identity,
      code: "SALEABLE_QUANTITY_MISMATCH",
      severity: "ERROR",
      message: "saleableQuantity does not match buffer, reservations, and safety flags.",
      expected: expected.saleableQuantity,
      actual: row.saleable_quantity,
    });
  }
  if (row.quantity < 0 || row.available_quantity < 0 || row.saleable_quantity < 0 || row.reserved_quantity < 0) {
    issues.push({
      ...identity,
      code: "NEGATIVE_QUANTITY",
      severity: "ERROR",
      message: "Inventory quantities must not be negative.",
    });
  }
  const afterBuffer = applyBuffer(expected.availableQuantity, row.buffer_type, row.buffer_value);
  if (held > afterBuffer && !bool(row.manually_discontinued)) {
    issues.push({
      ...identity,
      code: "OVER_RESERVED",
      severity: "ERROR",
      message: "Holding reservations exceed buffered supplier quantity.",
      expected: afterBuffer,
      actual: held,
    });
  }
  if (bool(row.manually_paused) && row.saleable_quantity > 0) {
    issues.push({
      ...identity,
      code: "PAUSED_BUT_SALEABLE",
      severity: "ERROR",
      message: "Paused offers must not remain saleable.",
      expected: 0,
      actual: row.saleable_quantity,
    });
  }
  return issues;
}

function checkStockConsistency(filter = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const rows = listRecordRows(store, filter);
    const issues = rows.flatMap((row) => inspectRecord(store, row));
    const errorCount = issues.filter((issue) => issue.severity === "ERROR").length;
    const warningCount = issues.filter((issue) => issue.severity === "WARNING").length;
    const report = {
      ok: errorCount === 0,
      checkedRecords: rows.length,
      issueCount: issues.length,
      errorCount,
      warningCount,
      issues,
    };
    return ok({ code: report.ok ? "CONSISTENT" : "INCONSISTENT", data: report });
  });
}

function repairStockConsistency(filter = {}) {
  const store = db();
  withImmediateTransaction(store, () => {
    expireReservations(store);
    for (const row of listRecordRows(store, filter)) {
      recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
    }
  });
  return checkStockConsistency(filter);
}

function getInventoryMonitoringSnapshot(filter = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const rows = listRecordRows(store, filter).map((row) =>
      rowToRecord({
        ...row,
        ...(() => {
          const live = recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id);
          return {
            available_quantity: live.availableQuantity,
            saleable_quantity: live.saleableQuantity,
            reserved_quantity: live.reservedQuantity,
            stock_status: live.stockStatus,
            is_stale: live.isStale ? 1 : 0,
          };
        })(),
      })
    );
    const statusCounts = {
      IN_STOCK: 0,
      LOW_STOCK: 0,
      OUT_OF_STOCK: 0,
      PREORDER: 0,
      DISCONTINUED: 0,
      UNKNOWN: 0,
      STALE: 0,
    };
    for (const record of rows) statusCounts[record.stockStatus] = (statusCounts[record.stockStatus] || 0) + 1;
    const reservations = store.prepare(`SELECT * FROM reservations`).all();
    const consistency = checkStockConsistencyUnlocked(store, filter);
    const snapshot = {
      live: false,
      dryRun: true,
      stockBuy: STOCK_BUY_STATUS,
      generatedAt: nowIso(),
      recordCount: rows.length,
      statusCounts,
      staleCount: rows.filter((record) => record.isStale).length,
      lowStockCount: rows.filter((record) => record.stockStatus === "LOW_STOCK").length,
      outOfStockCount: rows.filter((record) => record.stockStatus === "OUT_OF_STOCK").length,
      syncFailedCount: rows.filter((record) => record.lastSyncFailed).length,
      pausedCount: rows.filter((record) => record.manuallyPaused).length,
      discontinuedCount: rows.filter((record) => record.manuallyDiscontinued || record.stockStatus === "DISCONTINUED").length,
      activeReservationCount: reservations.filter((row) => row.status === "ACTIVE").length,
      consumedHoldCount: reservations.filter((row) => row.status === "CONSUMED" && row.reconciled === 0).length,
      reservedUnits: rows.reduce((sum, record) => sum + record.reservedQuantity, 0),
      saleableUnits: rows.reduce((sum, record) => sum + record.saleableQuantity, 0),
      consistencyErrorCount: consistency.errorCount,
      consistencyWarningCount: consistency.warningCount,
      healthPercent:
        rows.length === 0
          ? 100
          : Math.round(
              (rows.filter((record) => {
                const issues = consistency.issues.filter(
                  (issue) =>
                    issue.productId === record.productId &&
                    issue.supplierId === record.supplierId &&
                    issue.supplierOfferId === record.supplierOfferId &&
                    issue.severity === "ERROR"
                );
                return issues.length === 0 && !record.lastSyncFailed;
              }).length /
                rows.length) *
                100
            ),
      storePath: getPersistentStorePath(),
    };
    return ok({
      code: snapshot.consistencyErrorCount > 0 ? "MONITORING_DEGRADED" : "MONITORING_OK",
      data: snapshot,
    });
  });
}

function checkStockConsistencyUnlocked(store, filter = {}) {
  const rows = listRecordRows(store, filter);
  const issues = rows.flatMap((row) => inspectRecord(store, row));
  return {
    ok: issues.every((issue) => issue.severity !== "ERROR"),
    checkedRecords: rows.length,
    issueCount: issues.length,
    errorCount: issues.filter((issue) => issue.severity === "ERROR").length,
    warningCount: issues.filter((issue) => issue.severity === "WARNING").length,
    issues,
  };
}

function detectInventoryAnomalies(filter = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const anomalies = [];
    const rows = listRecordRows(store, filter);
    for (const row of rows) {
      for (const issue of inspectRecord(store, row)) {
        anomalies.push({
          ...issue,
          source: "consistency",
        });
      }
      if (row.last_sync_failed) {
        anomalies.push({
          productId: row.product_id,
          supplierId: row.supplier_id,
          supplierOfferId: row.supplier_offer_id,
          code: "SYNC_FAILED",
          severity: "WARNING",
          message: "Last local supplier sync failed; last known quantity retained.",
          source: "sync",
        });
      }
      const lastLedger = store
        .prepare(
          `SELECT * FROM stock_ledger
           WHERE product_id = ? AND supplier_id = ? AND supplier_offer_id = ?
             AND new_quantity IS NOT NULL
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(row.product_id, row.supplier_id, row.supplier_offer_id);
      if (lastLedger && lastLedger.new_quantity !== row.quantity && ["STOCK_SYNC", "STOCK_CREATE"].includes(lastLedger.change_type)) {
        anomalies.push({
          productId: row.product_id,
          supplierId: row.supplier_id,
          supplierOfferId: row.supplier_offer_id,
          code: "LEDGER_QUANTITY_DRIFT",
          severity: "ERROR",
          message: "Latest stock ledger quantity does not match the persisted stock record.",
          expected: lastLedger.new_quantity,
          actual: row.quantity,
          source: "ledger",
        });
      }
    }

    const drops = store
      .prepare(
        `SELECT * FROM stock_ledger
         WHERE change_type IN ('STOCK_SYNC', 'STOCK_CREATE')
           AND previous_quantity IS NOT NULL
           AND new_quantity IS NOT NULL
           AND previous_quantity > 0
           AND new_quantity <= previous_quantity * 0.5
         ORDER BY created_at DESC LIMIT 50`
      )
      .all();
    for (const drop of drops) {
      if (filter.productId && drop.product_id !== filter.productId) continue;
      anomalies.push({
        productId: drop.product_id,
        supplierId: drop.supplier_id,
        supplierOfferId: drop.supplier_offer_id,
        code: "SUDDEN_STOCK_DROP",
        severity: "WARNING",
        message: "Supplier quantity dropped by at least half in a local sync.",
        expected: drop.previous_quantity,
        actual: drop.new_quantity,
        source: "ledger",
      });
    }

    const orphanReservations = store
      .prepare(
        `SELECT r.* FROM reservations r
         LEFT JOIN stock_records s
           ON s.product_id = r.product_id
          AND s.supplier_id = r.supplier_id
          AND s.supplier_offer_id = r.supplier_offer_id
         WHERE s.product_id IS NULL AND r.status IN ('ACTIVE', 'CONSUMED')`
      )
      .all();
    for (const reservation of orphanReservations) {
      if (filter.productId && reservation.product_id !== filter.productId) continue;
      anomalies.push({
        productId: reservation.product_id,
        supplierId: reservation.supplier_id,
        supplierOfferId: reservation.supplier_offer_id,
        code: "ORPHAN_RESERVATION",
        severity: "ERROR",
        message: "Holding reservation has no matching stock record.",
        reservationId: reservation.reservation_id,
        source: "reservation",
      });
    }

    const duplicateOrders = store
      .prepare(
        `SELECT order_id, product_id, supplier_id, supplier_offer_id, COUNT(*) AS total
         FROM reservations
         WHERE status = 'ACTIVE' AND order_id IS NOT NULL
         GROUP BY order_id, product_id, supplier_id, supplier_offer_id
         HAVING COUNT(*) > 1`
      )
      .all();
    for (const dup of duplicateOrders) {
      if (filter.productId && dup.product_id !== filter.productId) continue;
      anomalies.push({
        productId: dup.product_id,
        supplierId: dup.supplier_id,
        supplierOfferId: dup.supplier_offer_id,
        orderId: dup.order_id,
        code: "DUPLICATE_ORDER_RESERVATION",
        severity: "ERROR",
        message: "More than one active reservation exists for the same order and offer.",
        actual: dup.total,
        source: "reservation",
      });
    }

    const errorCount = anomalies.filter((item) => item.severity === "ERROR").length;
    return ok({
      code: errorCount > 0 ? "ANOMALY_DETECTED" : "ANOMALY_CLEAR",
      data: {
        live: false,
        dryRun: true,
        stockBuy: STOCK_BUY_STATUS,
        anomalyCount: anomalies.length,
        errorCount,
        warningCount: anomalies.filter((item) => item.severity === "WARNING").length,
        anomalies,
      },
    });
  });
}

function listStockLedger(filter = {}) {
  const store = db();
  const clauses = [];
  const params = [];
  if (filter.productId) {
    clauses.push("product_id = ?");
    params.push(filter.productId);
  }
  if (filter.orderId) {
    clauses.push("order_id = ?");
    params.push(filter.orderId);
  }
  if (filter.changeType) {
    clauses.push("change_type = ?");
    params.push(filter.changeType);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = Math.min(Number(filter.limit) || 100, 500);
  const rows = store
    .prepare(`SELECT * FROM stock_ledger ${where} ORDER BY created_at DESC LIMIT ?`)
    .all(...params, limit);
  return ok({
    code: "LEDGER_OK",
    data: rows.map((row) => ({
      ledgerId: row.ledger_id,
      changeType: row.change_type,
      productId: row.product_id,
      supplierId: row.supplier_id,
      supplierOfferId: row.supplier_offer_id,
      previousQuantity: row.previous_quantity,
      newQuantity: row.new_quantity,
      delta: row.delta,
      reservedBefore: row.reserved_before,
      reservedAfter: row.reserved_after,
      reservationId: row.reservation_id,
      orderId: row.order_id,
      source: row.source,
      reason: row.reason,
      createdAt: row.created_at,
    })),
  });
}

function listIdentityLinks(filter = {}) {
  const store = db();
  const clauses = [];
  const params = [];
  if (filter.productId) {
    clauses.push("product_id = ?");
    params.push(filter.productId);
  }
  if (filter.orderId) {
    clauses.push("order_id = ?");
    params.push(filter.orderId);
  }
  if (filter.sku) {
    clauses.push("sku = ?");
    params.push(filter.sku);
  }
  if (filter.linkType) {
    clauses.push("link_type = ?");
    params.push(filter.linkType);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = store.prepare(`SELECT * FROM identity_links ${where} ORDER BY created_at DESC`).all(...params);
  return ok({
    code: "LINKS_OK",
    data: rows.map((row) => ({
      linkId: row.link_id,
      linkType: row.link_type,
      productId: row.product_id,
      sku: row.sku,
      ean: row.ean,
      supplierId: row.supplier_id,
      supplierOfferId: row.supplier_offer_id,
      orderId: row.order_id,
      reservationId: row.reservation_id,
      createdAt: row.created_at,
    })),
  });
}

function listPersistentRecords(filter = {}) {
  const store = db();
  return withImmediateTransaction(store, () => {
    expireReservations(store);
    const records = listRecordRows(store, filter).map((row) =>
      recomputeRecord(store, row.product_id, row.supplier_id, row.supplier_offer_id)
    );
    return ok({ code: "RECORDS_OK", data: records });
  });
}

function resetPersistentRuntime(options = {}) {
  const store = db();
  withImmediateTransaction(store, () => {
    store.exec(`
      DELETE FROM reservations;
      DELETE FROM stock_ledger;
      DELETE FROM identity_links;
      DELETE FROM sync_runs;
      DELETE FROM stock_records;
    `);
  });
  reservationSeq = 0;
  ledgerSeq = 0;
  linkSeq = 0;
  syncSeq = 0;
  if (options.close) closePersistentStore();
  return ok({ code: "RESET_OK", data: { reset: true } });
}

function openInventoryStore(filePath) {
  if (filePath) process.env.BUZZARD_FINAL_WAVE_G03_DB = filePath;
  openPersistentStore(filePath);
  return ok({
    code: "STORE_OPEN",
    data: { storePath: getPersistentStorePath(), isolated: true },
  });
}

module.exports = {
  STOCK_BUY_STATUS,
  FIXTURE_SKU_MAP,
  getInventorySafetyState,
  requestStockBuy,
  syncSupplierStockLocal,
  getStockAvailability,
  reserveStock,
  releaseStock,
  consumeStock,
  getPersistentReservation,
  hasPersistentStockRecord,
  checkStockConsistency,
  repairStockConsistency,
  getInventoryMonitoringSnapshot,
  detectInventoryAnomalies,
  listStockLedger,
  listIdentityLinks,
  listPersistentRecords,
  resetPersistentRuntime,
  openInventoryStore,
  closePersistentStore,
  getPersistentStorePath,
};
