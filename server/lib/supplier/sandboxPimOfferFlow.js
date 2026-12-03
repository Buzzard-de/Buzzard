/**
 * Sandbox offer import. Writes only to a caller-supplied isolated database.
 * Does not call supplierImportPipeline or pim/importPipeline.runPipeline.
 * Those modules share the live catalog connection. runPipeline inserts stage
 * rows before it honors dry-run, so this file keeps productionPipelinesInvoked false.
 */
const crypto = require("crypto");

const PRICE_BASIS = new Set(["NET", "GROSS", "UNKNOWN"]);

function fail(code, extra = {}) {
  const error = new Error(code);
  error.code = code;
  Object.assign(error, extra);
  return error;
}

function correlationId(supplierId, idempotencyKey) {
  const hash = crypto.createHash("sha256").update(`${supplierId}|${idempotencyKey}`).digest("hex").slice(0, 16);
  return `sandbox_${supplierId || "unknown"}_${hash}`;
}

function normalizeOffer(raw) {
  const hasPurchase = raw.purchaseAmount != null || raw.purchase_amount != null || raw.supplier_price != null;
  let purchaseAmount = null;
  let purchaseCurrency = null;
  if (hasPurchase) {
    const source = raw.supplier_price != null ? raw.supplier_price : null;
    purchaseAmount = raw.purchaseAmount ?? raw.purchase_amount ?? (source && typeof source === "object" ? source.amount : source);
    purchaseCurrency = raw.purchaseCurrency ?? raw.purchase_currency ?? (source && typeof source === "object" ? source.currency : null);
  }
  if (hasPurchase) {
    if (typeof purchaseAmount !== "number" || !Number.isFinite(purchaseAmount) || purchaseAmount < 0) {
      throw fail("invalid_price");
    }
  }
  if (purchaseCurrency != null) {
    purchaseCurrency = String(purchaseCurrency).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(purchaseCurrency)) throw fail("invalid_currency");
  }
  const priceBasis = raw.priceBasis || raw.price_basis || "UNKNOWN";
  if (!PRICE_BASIS.has(priceBasis)) throw fail("invalid_price_basis");
  let recommendedAmount = raw.recommendedAmount ?? raw.recommended_amount ?? null;
  if (recommendedAmount != null) {
    if (typeof recommendedAmount !== "number" || !Number.isFinite(recommendedAmount) || recommendedAmount < 0) {
      throw fail("invalid_price");
    }
  }
  let recommendedCurrency = raw.recommendedCurrency || raw.recommended_currency || null;
  if (recommendedCurrency != null) {
    recommendedCurrency = String(recommendedCurrency).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(recommendedCurrency)) throw fail("invalid_currency");
  }
  return {
    supplierSku: raw.supplierSku || raw.supplier_sku || null,
    ean: raw.ean || raw.ean_gtin || null,
    brand: raw.brand || null,
    mpn: raw.mpn || null,
    name: raw.name || raw.title || null,
    purchaseAmount,
    purchaseCurrency,
    priceBasis,
    recommendedAmount,
    recommendedCurrency,
    vatStatus: raw.vatStatus || "UNKNOWN",
    vatRate: raw.vatRate,
  };
}

function matchOffer(db, supplierId, normalized) {
  if (!normalized.supplierSku && !normalized.ean && !(normalized.brand && normalized.mpn)) {
    return { ok: false, code: "missing_identifier", review: true };
  }
  const offer = normalized.supplierSku
    ? db.prepare("SELECT * FROM supplier_offers WHERE supplier_id = ? AND supplier_sku = ?").get(supplierId, normalized.supplierSku)
    : null;
  const eanRows = normalized.ean
    ? db.prepare("SELECT id, sku, ean, price, currency FROM pim_core_products WHERE ean = ?").all(normalized.ean)
    : [];
  if (eanRows.length > 1) return { ok: false, code: "ambiguous_ean" };
  const byEan = eanRows[0] || null;
  if (offer && byEan && offer.product_id && offer.product_id !== byEan.id) {
    return { ok: false, code: "conflicting_identifiers" };
  }
  if (offer) return { ok: true, by: "supplier_sku", productId: offer.product_id, offer };
  if (byEan) return { ok: true, by: "ean", productId: byEan.id, product: byEan };
  if (normalized.brand && normalized.mpn) {
    const candidates = db.prepare(
      "SELECT id, sku FROM pim_core_products WHERE manufacturer = ? AND mpn = ?"
    ).all(normalized.brand, normalized.mpn);
    return { ok: false, code: "candidate_brand_mpn", review: true, candidates };
  }
  return { ok: false, code: "unmatched", review: true };
}

function classifySupplier(supplierId, options) {
  const research = new Set(options.researchSupplierIds || []);
  const live = new Set(options.knownLiveSupplierIds || []);
  const authorized = new Set(options.authorizedSupplierIds || []);
  if (research.has(supplierId) || /^sup-\d{3}$/i.test(String(supplierId || ""))) {
    return "research_supplier_rejected";
  }
  if (live.has(supplierId) && !authorized.has(supplierId)) return "supplier_not_authorized";
  if (!authorized.has(supplierId)) return "unknown_supplier";
  return null;
}

function isRetryableLock(error) {
  return error?.code === "SQLITE_BUSY"
    || error?.code === "SQLITE_BUSY_SNAPSHOT"
    || error?.code === "SQLITE_LOCKED";
}

function retryPauseMs(attempt) {
  return 40 * attempt;
}

function offerSnapshot(offer) {
  if (!offer) return null;
  return {
    offerId: offer.id,
    supplierId: offer.supplier_id,
    supplierSku: offer.supplier_sku,
    purchaseAmount: offer.purchase_amount,
    purchaseCurrency: offer.purchase_currency,
    priceBasis: offer.price_basis,
    recommendedAmount: offer.recommended_amount,
    recommendedCurrency: offer.recommended_currency,
  };
}

function sameTerms(offer, normalized) {
  return offer.purchase_amount === normalized.purchaseAmount
    && (offer.purchase_currency || null) === (normalized.purchaseCurrency || null)
    && offer.price_basis === normalized.priceBasis
    && (offer.recommended_amount ?? null) === (normalized.recommendedAmount ?? null)
    && (offer.recommended_currency || null) === (normalized.recommendedCurrency || null);
}

function insertRevision(db, row) {
  db.prepare(`
    INSERT INTO sandbox_offer_revisions(
      id, offer_id, supplier_id, supplier_sku, version, purchase_amount, purchase_currency, price_basis,
      recommended_amount, recommended_currency, idempotency_key, change_reason, recorded_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    row.id,
    row.offerId,
    row.supplierId,
    row.supplierSku,
    row.version,
    row.purchaseAmount,
    row.purchaseCurrency,
    row.priceBasis,
    row.recommendedAmount,
    row.recommendedCurrency,
    row.idempotencyKey,
    row.changeReason,
    row.recordedAt
  );
}

function insertAudit(db, row) {
  db.prepare(`
    INSERT INTO sandbox_import_audit(
      id, correlation_id, idempotency_key, supplier_id, result, detail_json, created_at
    ) VALUES (?,?,?,?,?,?,?)
  `).run(
    `aud_${crypto.randomBytes(6).toString("hex")}`,
    row.correlationId,
    row.idempotencyKey || null,
    row.supplierId || null,
    row.result,
    JSON.stringify(row.detail || {}),
    new Date().toISOString()
  );
}

function runSandboxOfferImport(db, options) {
  if (options.sandboxAuthorization !== true) {
    return {
      ok: false,
      error: "sandbox_authorization_required",
      persisted: false,
      productionPipelinesInvoked: false,
    };
  }
  const supplierError = classifySupplier(options.supplierId, options);
  if (supplierError) {
    return { ok: false, error: supplierError, persisted: false, productionPipelinesInvoked: false };
  }
  if (!options.idempotencyKey) {
    return { ok: false, error: "idempotency_key_required", persisted: false, productionPipelinesInvoked: false };
  }

  const correlation = correlationId(options.supplierId, options.idempotencyKey);
  const raw = options.record || {};
  let result;
  const apply = db.transaction(() => {
    const existing = db.prepare("SELECT result_json FROM sandbox_idempotency WHERE idempotency_key = ?").get(options.idempotencyKey);
    if (existing) {
      result = { ...JSON.parse(existing.result_json), idempotent: true, productionPipelinesInvoked: false };
      return;
    }
    if (raw.simulateFailure) {
      insertAudit(db, {
        correlationId: correlation,
        idempotencyKey: options.idempotencyKey,
        supplierId: options.supplierId,
        result: "import_failed",
        detail: { recovered: false },
      });
      result = {
        ok: false,
        error: "import_failed",
        correlationId: correlation,
        persisted: false,
        productionPipelinesInvoked: false,
      };
      return;
    }
    const shelfBefore = db.prepare("SELECT id, price, currency, purchase_price FROM pim_core_products").all();
    const normalized = normalizeOffer(raw);
    const stageId = `stg_${crypto.randomBytes(6).toString("hex")}`;
    db.prepare(`
      INSERT INTO sandbox_offer_stage(id, idempotency_key, payload_json, status, created_at)
      VALUES (?,?,?,?,?)
    `).run(stageId, options.idempotencyKey, JSON.stringify(normalized), "VALIDATING", new Date().toISOString());

    const matched = matchOffer(db, options.supplierId, normalized);
    if (!matched.ok) {
      db.prepare("UPDATE sandbox_offer_stage SET status = ? WHERE id = ?").run("REVIEW", stageId);
      insertAudit(db, {
        correlationId: correlation,
        idempotencyKey: options.idempotencyKey,
        supplierId: options.supplierId,
        result: matched.code,
        detail: { review: matched.review === true, candidates: matched.candidates || [] },
      });
      result = {
        ok: false,
        error: matched.code,
        review: matched.review === true,
        correlationId: correlation,
        persisted: false,
        candidates: matched.candidates || [],
        idempotent: false,
        productionPipelinesInvoked: false,
      };
      db.prepare(`
        INSERT INTO sandbox_idempotency(idempotency_key, result_json, created_at) VALUES (?,?,?)
      `).run(options.idempotencyKey, JSON.stringify(result), new Date().toISOString());
      return;
    }

    if (!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sandbox_offer_revisions'").get()) {
      throw fail("offer_revision_table_required");
    }
    const product = db.prepare("SELECT id, price, currency FROM pim_core_products WHERE id = ?").get(matched.productId);
    const currencyMismatch = Boolean(
      normalized.purchaseCurrency && product.currency && normalized.purchaseCurrency !== product.currency
    );
    const recordedAt = new Date().toISOString();
    const previous = offerSnapshot(matched.offer);
    let offerId = matched.offer?.id || `off_${crypto.randomBytes(6).toString("hex")}`;
    let action = "created";
    let reason = "new_supplier_sku";
    let stageStatus = "STAGED";
    let persisted = true;
    let ok = true;
    let errorCode = null;

    if (matched.offer && sameTerms(matched.offer, normalized)) {
      action = "duplicate";
      reason = "same_terms";
      stageStatus = "DUPLICATE";
      persisted = false;
    } else if (matched.offer && options.updateOffer !== true) {
      action = "rejected";
      reason = "different_terms_without_update";
      stageStatus = "REJECTED";
      persisted = false;
      ok = false;
      errorCode = "conflicting_offer_update";
    } else if (matched.offer) {
      const expectedCurrency = options.expectedPurchaseCurrency
        ? String(options.expectedPurchaseCurrency).trim().toUpperCase()
        : null;
      const expectedMatches = options.expectedPurchaseAmount === matched.offer.purchase_amount
        && expectedCurrency === (matched.offer.purchase_currency || null);
      if (!expectedMatches) {
        action = "rejected";
        reason = typeof options.expectedPurchaseAmount === "number"
          ? "expected_amount_mismatch"
          : "expected_offer_required";
        stageStatus = "REJECTED";
        persisted = false;
        ok = false;
        errorCode = reason === "expected_offer_required" ? "expected_offer_required" : "stale_offer";
      } else {
        action = "updated";
        reason = "expected_amount_matched";
        let version = db.prepare(
          "SELECT COALESCE(MAX(version), 0) AS version FROM sandbox_offer_revisions WHERE offer_id = ?"
        ).get(offerId).version;
        if (version === 0) {
          insertRevision(db, {
            id: `rev_${crypto.randomBytes(6).toString("hex")}`,
            offerId,
            supplierId: matched.offer.supplier_id,
            supplierSku: matched.offer.supplier_sku,
            version: 1,
            purchaseAmount: matched.offer.purchase_amount,
            purchaseCurrency: matched.offer.purchase_currency,
            priceBasis: matched.offer.price_basis,
            recommendedAmount: matched.offer.recommended_amount,
            recommendedCurrency: matched.offer.recommended_currency,
            idempotencyKey: options.idempotencyKey,
            changeReason: "preserved",
            recordedAt,
          });
          version = 1;
        }
        insertRevision(db, {
          id: `rev_${crypto.randomBytes(6).toString("hex")}`,
          offerId,
          supplierId: options.supplierId,
          supplierSku: normalized.supplierSku,
          purchaseAmount: normalized.purchaseAmount,
          purchaseCurrency: normalized.purchaseCurrency,
          priceBasis: normalized.priceBasis,
          recommendedAmount: normalized.recommendedAmount,
          recommendedCurrency: normalized.recommendedCurrency,
          idempotencyKey: options.idempotencyKey,
          version: version + 1,
          changeReason: "updated",
          recordedAt,
        });
        db.prepare(`
          UPDATE supplier_offers
          SET purchase_amount = ?, purchase_currency = ?, price_basis = ?,
              recommended_amount = ?, recommended_currency = ?, source = ?, recorded_at = ?, offer_status = 'STAGED'
          WHERE id = ?
        `).run(
          normalized.purchaseAmount,
          normalized.purchaseCurrency,
          normalized.priceBasis,
          normalized.recommendedAmount,
          normalized.recommendedCurrency,
          options.source || "sandbox",
          recordedAt,
          offerId
        );
      }
    } else {
      db.prepare(`
        INSERT INTO supplier_offers(
          id, product_id, supplier_id, supplier_sku, purchase_amount, purchase_currency, price_basis,
          recommended_amount, recommended_currency, source, recorded_at, offer_status
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?, 'STAGED')
      `).run(
        offerId,
        matched.productId,
        options.supplierId,
        normalized.supplierSku,
        normalized.purchaseAmount,
        normalized.purchaseCurrency,
        normalized.priceBasis,
        normalized.recommendedAmount,
        normalized.recommendedCurrency,
        options.source || "sandbox",
        recordedAt
      );
      insertRevision(db, {
        id: `rev_${crypto.randomBytes(6).toString("hex")}`,
        offerId,
        supplierId: options.supplierId,
        supplierSku: normalized.supplierSku,
        version: 1,
        purchaseAmount: normalized.purchaseAmount,
        purchaseCurrency: normalized.purchaseCurrency,
        priceBasis: normalized.priceBasis,
        recommendedAmount: normalized.recommendedAmount,
        recommendedCurrency: normalized.recommendedCurrency,
        idempotencyKey: options.idempotencyKey,
        changeReason: "created",
        recordedAt,
      });
    }

    db.prepare("UPDATE sandbox_offer_stage SET status = ? WHERE id = ?").run(stageStatus, stageId);
    const shelfAfter = db.prepare("SELECT id, price, currency, purchase_price FROM pim_core_products").all();
    if (JSON.stringify(shelfBefore) !== JSON.stringify(shelfAfter)) {
      throw fail("shelf_price_changed");
    }
    insertAudit(db, {
      correlationId: correlation,
      idempotencyKey: options.idempotencyKey,
      supplierId: options.supplierId,
      result: action,
      detail: {
        offerId,
        by: matched.by,
        currencyMismatch,
        reason,
        previous,
        purchaseAmount: normalized.purchaseAmount,
        purchaseCurrency: normalized.purchaseCurrency,
      },
    });
    result = {
      ok,
      error: errorCode,
      action,
      reason,
      correlationId: correlation,
      persisted,
      live: false,
      offerId,
      productId: matched.productId,
      matchedBy: matched.by,
      currencyMismatch,
      shelfPrice: product.price,
      purchaseAmount: normalized.purchaseAmount,
      previous,
      idempotent: false,
      productionPipelinesInvoked: false,
    };
    db.prepare(`
      INSERT INTO sandbox_idempotency(idempotency_key, result_json, created_at) VALUES (?,?,?)
    `).run(options.idempotencyKey, JSON.stringify(result), new Date().toISOString());
    if (options.failBeforeCommit === true) throw fail("commit_boundary_abort");
  });

  const attempts = options.busyAttempts || 5;
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      apply.immediate();
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      if (!isRetryableLock(error) || attempt === attempts) {
        return {
          ok: false,
          error: error.code || "import_failed",
          correlationId: correlation,
          persisted: false,
          productionPipelinesInvoked: false,
          attempts: attempt,
        };
      }
      const pause = new Int32Array(new SharedArrayBuffer(4));
      Atomics.wait(pause, 0, 0, retryPauseMs(attempt));
    }
  }
  if (lastError) {
    return {
      ok: false,
      error: lastError.code || "import_failed",
      correlationId: correlation,
      persisted: false,
      productionPipelinesInvoked: false,
    };
  }
  return result;
}

function insertShelfProduct(db, product) {
  db.prepare(`
    INSERT INTO pim_core_products(
      id, sku, ean, gtin, mpn, manufacturer, title, price, currency, purchase_price
    ) VALUES (?,?,?,?,?,?,?,?,?,?)
  `).run(
    product.id,
    product.sku,
    product.ean || null,
    product.gtin || null,
    product.mpn || null,
    product.manufacturer || null,
    product.title || product.sku,
    product.price,
    product.currency || "EUR",
    product.purchasePrice === undefined ? null : product.purchasePrice
  );
}

module.exports = {
  normalizeOffer,
  matchOffer,
  isRetryableLock,
  retryPauseMs,
  runSandboxOfferImport,
  insertShelfProduct,
};
