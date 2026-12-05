import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  validateTryOnImage,
  recommendProductFit,
  recommendProductOutfit,
  evaluateTextileSafety,
  getTextileAudit,
  clearTextileState,
  MAX_EDGE,
} = require("../lib/storefront/textileReadiness.js");
const { MAX_BYTES } = require("../lib/storefront/cameraIntake.js");
const { PRODUCTION_SAFETY_LOCK } = require("../lib/commerce/productionSafetyLock.js");
const { runSandboxSession, combineOutfit } = require("../lib/storefront/textileSandbox.js");
const { imageModelAdapter, sizeAdvice } = require("../lib/storefront/textileProgram.js");
const { evaluateEgress } = require("../lib/security/egressPolicy.js");

const SECRET = "textile-readiness-secret";
const envBackup = { ...process.env };

function png(width, height) {
  const buffer = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function jpeg(width, height) {
  const buffer = Buffer.alloc(20);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  buffer[3] = 0xc0;
  buffer.writeUInt16BE(11, 4);
  buffer[6] = 8;
  buffer.writeUInt16BE(height, 7);
  buffer.writeUInt16BE(width, 9);
  return buffer;
}

function chartedProduct(extra = {}) {
  return {
    id: "pim_tex_001",
    categoryId: "cat-01",
    sizeChart: [
      { size: "S", heightMinCm: 160, heightMaxCm: 169, weightMinKg: 50, weightMaxKg: 64 },
      { size: "M", heightMinCm: 170, heightMaxCm: 180, weightMinKg: 65, weightMaxKg: 80 },
    ],
    ...extra,
  };
}

afterEach(() => {
  process.env = { ...envBackup };
  clearTextileState();
});

describe("T-9.2 textile readiness", () => {
  it("rejects an invalid image and does not keep or describe a personal photo", () => {
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/gif",
      buffer: Buffer.from("GIF89a"),
      garmentId: "pim_tex_001",
    }).code).toBe("invalid_image_format");
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/png",
      buffer: Buffer.concat([png(512, 512), Buffer.alloc(MAX_BYTES)]),
      garmentId: "pim_tex_001",
    }).code).toBe("image_too_large");
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/png",
      buffer: png(32, 32),
      garmentId: "pim_tex_001",
    }).code).toBe("invalid_dimensions");
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/jpeg",
      buffer: jpeg(MAX_EDGE + 1, 512),
      garmentId: "pim_tex_001",
    }).code).toBe("invalid_dimensions");
    const denied = validateTryOnImage({
      consentPhoto: false,
      mime: "image/png",
      buffer: png(512, 512),
      garmentId: "pim_tex_001",
      secret: SECRET,
      email: "buyer@example.test",
    });
    expect(denied.code).toBe("CONSENT_REQUIRED");
    expect(denied.stored).toBe(false);
    expect(denied.resultImage).toBeNull();
    expect(JSON.stringify(denied)).not.toContain(SECRET);
    expect(JSON.stringify(getTextileAudit())).not.toContain("buyer@example.test");
  });

  it("fails closed when the try-on model is not configured and removes the temporary file", () => {
    const before = fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith("buzzard-t92-"));
    const result = validateTryOnImage({
      consentPhoto: true,
      purpose: "try_on",
      mime: "image/png",
      buffer: png(512, 768),
      garmentId: "pim_tex_001",
      angles: ["front"],
      secret: SECRET,
    });
    const after = fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith("buzzard-t92-"));
    expect(imageModelAdapter().status).toBe("BLOCKED");
    expect(result.code).toBe("model_not_configured");
    expect(result.imageGenerated).toBe(false);
    expect(result.resultImage).toBeNull();
    expect(result.visionRan).toBe(false);
    expect(result.liveVerified).toBe(false);
    expect(result.dependency).toBe("EXTERNAL_MODEL_REQUIRED");
    expect(result.tempFileRemoved).toBe(true);
    expect(result.stored).toBe(false);
    expect(result.trainingUse).toBe(false);
    expect(result.marketingUse).toBe(false);
    expect(after.length).toBe(before.length);
    expect(JSON.stringify(result)).not.toContain("buzzard-t92-");
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/png",
      buffer: png(512, 512),
      garmentId: "pim_tex_001",
      purpose: "training",
    }).code).toBe("purpose_not_allowed");
    expect(validateTryOnImage({
      consentPhoto: true,
      mime: "image/png",
      buffer: png(512, 512),
      garmentId: "pim_tex_001",
      remoteUrl: "https://photos.example/person.png",
    }).code).toBe("remote_fetch_denied");
  });

  it("stops an external model host on egress denial", () => {
    const destination = "https://vision.tryon.invalid/v1/try-on";
    expect(evaluateEgress({ destinationUrl: destination, payload: { classification: "public" } }).allowed).toBe(false);
    const result = validateTryOnImage({
      consentPhoto: true,
      mime: "image/jpeg",
      buffer: jpeg(512, 512),
      garmentId: "pim_tex_001",
      modelHost: "vision.tryon.invalid",
    });
    expect(result.code).toBe("egress_denied");
    expect(result.imageGenerated).toBe(false);
    expect(result.resultImage).toBeNull();
    expect(result.networkAttempted).toBe(false);
  });

  it("recommends a size only from the product chart", () => {
    const estimated = recommendProductFit({ product: chartedProduct(), heightCm: 175, weightKg: 70 });
    expect(estimated.ok).toBe(true);
    expect(estimated.size).toBe("M");
    expect(estimated.productId).toBe("pim_tex_001");
    expect(estimated.categoryId).toBe("cat-01");
    expect(estimated.estimatedFit).toBe(true);
    expect(estimated.guaranteedFit).toBe(false);
    expect(estimated.invented).toBe(false);
    expect(recommendProductFit({ product: chartedProduct({ sizeChart: [] }), heightCm: 175 }).code).toBe("missing_size_chart");
    expect(recommendProductFit({ product: chartedProduct({ sizeChart: undefined }), heightCm: 175 }).size).toBeNull();
    expect(recommendProductFit({ product: chartedProduct(), heightCm: 0 }).code).toBe("invalid_height");
    expect(recommendProductFit({ product: chartedProduct(), weightKg: -1 }).code).toBe("invalid_weight");
    expect(recommendProductFit({ product: chartedProduct(), clothingSize: "XXXL" }).code).toBe("size_not_in_chart");
    expect(recommendProductFit({ product: chartedProduct(), heightCm: 200, weightKg: 70 }).code).toBe("no_chart_match");
    expect(recommendProductFit({ product: chartedProduct(), publish: true }).code).toBe("publish_blocked");
    expect(recommendProductFit({ product: chartedProduct(), createOrder: true }).code).toBe("order_blocked");
    expect(sizeAdvice({ chest: 100, height: 180 }).size).toBe("M_ESTIMATE");
    expect(sizeAdvice({}).size).toBeNull();
  });

  it("keeps outfit matches inside the supplied products", () => {
    const products = [
      { id: "pim_tex_001", categoryId: "cat-01", colour: "navy", style: "formal", season: "winter", available: true, eligible: true },
      { id: "pim_tex_002", categoryId: "cat-01-shoes", colour: "black", style: "formal", season: "winter", available: true, eligible: true },
      { id: "pim_tex_003", categoryId: "cat-sport", colour: "red", style: "sport", season: "summer", available: true, eligible: true },
      { id: "pim_tex_004", categoryId: "cat-01", colour: "grey", style: "formal", season: "winter", available: false, eligible: true },
    ];
    const outfit = recommendProductOutfit({ products, anchorId: "pim_tex_001" });
    expect(outfit.ok).toBe(true);
    expect(outfit.products.map((product) => product.id)).toEqual(["pim_tex_002"]);
    expect(outfit.products[0].categoryId).toBe("cat-01-shoes");
    expect(outfit.orderCreated).toBe(false);
    expect(outfit.published).toBe(false);
    expect(outfit.advisory).toBe(true);
    expect(recommendProductOutfit({ products, anchorId: "pim_missing" }).code).toBe("missing_product");
    expect(recommendProductOutfit({ products, anchorId: "pim_tex_004" }).code).toBe("product_not_eligible");
    const sport = recommendProductOutfit({
      products: products.map((product) => ({ ...product, available: true })),
      anchorId: "pim_tex_003",
    });
    expect(sport.products.map((product) => product.id)).not.toContain("pim_tex_001");
    expect(recommendProductOutfit({ products, anchorId: "pim_tex_001", publish: true }).code).toBe("publish_blocked");
  });

  it("preserves the existing sandbox and blocks sales", () => {
    process.env.BUZZARD_SALES_ENABLED = "0";
    const session = runSandboxSession({ audience: "adult", occasion: "work", requestTryOn: true, consentPhoto: false });
    const outfit = combineOutfit({ occasion: "formal", pieces: ["sport"] });
    expect(session.ok).toBe(true);
    expect(session.liveTryOn).toBe(false);
    expect(session.tryOn.code).toBe("CONSENT_REQUIRED");
    expect(outfit.lines).toContain("formal");
    expect(outfit.fitGuarantee).toBe(false);
    process.env.BUZZARD_SALES_ENABLED = "1";
    expect(validateTryOnImage({ consentPhoto: true, mime: "image/png", buffer: png(512, 512), garmentId: "pim_tex_001" }).code).toBe("sales_locked");
    expect(evaluateTextileSafety(false).code).toBe("production_safety_lock");
    expect(PRODUCTION_SAFETY_LOCK).toBe(true);
  });
});
