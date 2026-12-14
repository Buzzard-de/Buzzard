const crypto = require("crypto");
const { db } = require("../db");
const { AUDIT_SOURCE } = require("../../core/productConstants");
const productCore = require("./productCore");
const productValidation = require("./productValidation");
const supplierMapping = require("./supplierMapping");
const categoryEngine = require("./categoryEngine");
const { runValidationPipeline } = require("./productValidationPipeline");
const productStagingService = require("./productStagingService");

function stageId() {
  return `stg_${crypto.randomBytes(6).toString("hex")}`;
}

function logStage(importJobId, productId, stage, status, detail) {
  db.prepare(`
    INSERT INTO pim_core_import_stages(id, import_job_id, product_id, stage, status, detail_json)
    VALUES (?,?,?,?,?,?)
  `).run(stageId(), importJobId, productId, stage, status, JSON.stringify(detail || {}));
}

async function runPipeline(raw, options = {}) {
  const { assertPipelineStart } = require("../controlCenterJobAdmission");
  const gate = assertPipelineStart({
    coreJob: options.coreJob,
    approval: options.approval,
    getApproval: options.getApproval,
  });
  if (!gate.ok) {
    return {
      ok: false,
      executed: false,
      dryRun: true,
      code: gate.code,
      stages: [],
      product: null,
      importJobId: null,
    };
  }
  const dryRun = true;
  const supplierId = options.supplierId || "mock";
  const importJobId = options.importJobId;
  const actorId = options.actorId;
  const useStaging = options.useStaging !== false;
  const stages = [];
  const importId = importJobId || `imp_${Date.now()}`;

  stages.push({ stage: "supplier", status: "PASS", supplierId });
  logStage(importId, null, "supplier", "PASS", { supplierId });

  if (useStaging) {
    const stagingResult = productStagingService.ingestRawProduct(raw, {
      dryRun,
      supplierCode: supplierId,
      importJobId: importId,
      actorId,
    });

    logStage(importId, stagingResult.stagingId || null, "staging", stagingResult.blocked ? "FAIL" : "PASS", {
      lifecycleStatus: stagingResult.lifecycleStatus,
      blockingReasons: stagingResult.blockingReasons,
      qualityScore: stagingResult.quality?.score,
    });
    stages.push({
      stage: "staging",
      status: stagingResult.blocked ? "FAIL" : "PASS",
      lifecycleStatus: stagingResult.lifecycleStatus,
      stagingId: stagingResult.stagingId,
    });

    if (stagingResult.blocked || dryRun || stagingResult.lifecycleStatus !== "VALIDATED") {
      stages.push({
        stage: "validation",
        status: stagingResult.blocked ? "FAIL" : "SKIPPED",
        dryRun: Boolean(dryRun),
      });
      logStage(importId, stagingResult.stagingId || null, "validation", dryRun ? "SKIPPED" : "FAIL", {
        dryRun: Boolean(dryRun),
        blockingReasons: stagingResult.blockingReasons,
      });
      return {
        importJobId: importId,
        dryRun,
        stages,
        validation: {
          overall: stagingResult.blocked ? "FAIL" : "WARNING",
          blockingReasons: stagingResult.blockingReasons,
        },
        staging: stagingResult,
        product: null,
      };
    }
  }

  const pipeline = runValidationPipeline(raw, { supplierCode: supplierId, importJobId: importId, actorId });
  const normalized = pipeline.normalized || {
    sku: raw.sku || raw.supplierSku,
    supplierSku: raw.supplierSku || raw.sku,
    ean: raw.ean,
    gtin: raw.gtin || raw.ean,
    mpn: raw.mpn,
    title: raw.title || raw.name,
    description: raw.description,
    shortDescription: raw.shortDescription,
    category: raw.category,
    brand: raw.brand,
    price: raw.price,
    stock: raw.stock,
    attributes: raw.attributes || {},
    images: raw.images || [],
  };

  logStage(importId, null, "normalization", "PASS", normalized);
  stages.push({ stage: "normalization", status: "PASS" });

  const validation = productValidation.validateProduct({
    ...normalized,
    id: "pending",
    images: normalized.images,
    supplier: supplierId,
  });
  logStage(importId, null, "validation", validation.overall, validation);
  stages.push({ stage: "validation", status: validation.overall });

  const dupCheck = supplierMapping.listMappings({ supplierId });
  stages.push({ stage: "duplicate_detection", status: "PASS", existing: dupCheck.length });

  let product = null;
  if (!dryRun && validation.overall !== "FAIL" && !pipeline.blocked) {
    product = productCore.createProduct(
      {
        ...normalized,
        currency: normalized.currency || raw.currency,
        supplier: supplierId,
        status: "IMPORTED",
      },
      { source: AUDIT_SOURCE.IMPORT, actorId }
    );
    supplierMapping.createMapping({
      supplierId,
      supplierSku: normalized.supplierSku,
      internalProductId: product.id,
      internalSku: product.sku,
      ean: normalized.ean,
      confidence: 0.8,
    });
    if (normalized.category) {
      categoryEngine.assignProductCategory(product.id, normalized.category);
    }
    logStage(importId, product.id, "pim", "PASS", { productId: product.id });
  }

  stages.push({
    stage: "pim",
    status: dryRun ? "SKIPPED" : product ? "PASS" : "FAIL",
    dryRun,
    productId: product?.id,
  });

  return {
    importJobId: importId,
    dryRun,
    stages,
    validation,
    product,
    pipeline: useStaging ? undefined : pipeline,
  };
}

module.exports = { runPipeline, logStage };
