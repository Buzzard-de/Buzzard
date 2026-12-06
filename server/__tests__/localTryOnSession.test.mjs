import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  runLocalTryOnSession,
  deleteTryOnSession,
  clearTextileState,
} = require("../lib/storefront/textileReadiness.js");

function png(width, height) {
  const buffer = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

const product = {
  id: "pim_tex_001",
  categoryId: "cat-01",
  sizeChart: [
    { size: "M", heightMinCm: 170, heightMaxCm: 180, weightMinKg: 65, weightMaxKg: 80 },
  ],
};

const outfit = [
  { id: "pim_tex_001", categoryId: "cat-01", style: "daily", season: "all", colour: "navy", available: true, eligible: true },
  { id: "pim_tex_002", categoryId: "cat-01", style: "daily", season: "all", colour: "white", available: true, eligible: true },
];

afterEach(() => clearTextileState());

describe("local try-on session", () => {
  it("matches a size and keeps the photo out of the session", () => {
    const session = runLocalTryOnSession({
      consentPhoto: true,
      product,
      products: outfit,
      anchorId: "pim_tex_001",
      heightCm: 175,
      weightKg: 70,
      mime: "image/png",
      buffer: png(512, 512),
      angles: ["front"],
    });
    expect(session.ok).toBe(true);
    expect(session.code).toBe("TRYON_RECORDED");
    expect(session.size).toBe("M");
    expect(session.imageGenerated).toBe(false);
    expect(session.resultImage).toBeNull();
    expect(session.visionRan).toBe(false);
    expect(session.storedBytes).toBe(false);
    expect(session.model.status).toBe("BLOCKED");
    expect(session.outfit.map((item) => item.id)).toEqual(["pim_tex_002"]);
    expect(session.guaranteedFit).toBe(false);
    const removed = deleteTryOnSession(session.sessionId);
    expect(removed).toMatchObject({ ok: true, code: "DELETED", retainedBytes: false });
    expect(deleteTryOnSession(session.sessionId).code).toBe("SESSION_NOT_FOUND");
  });

  it("refuses a session without consent, a chart, or a remote photo", () => {
    expect(runLocalTryOnSession({ product, heightCm: 175 }).code).toBe("CONSENT_REQUIRED");
    expect(runLocalTryOnSession({ consentPhoto: true, product: { ...product, sizeChart: [] }, heightCm: 175 }).code).toBe("missing_size_chart");
    expect(runLocalTryOnSession({
      consentPhoto: true,
      product: { ...product, imageUrl: "https://images.example/person.jpg" },
      heightCm: 175,
      weightKg: 70,
    }).code).toBe("remote_fetch_denied");
    expect(runLocalTryOnSession({
      consentPhoto: true,
      product,
      heightCm: 175,
      weightKg: 70,
      mime: "image/gif",
      buffer: Buffer.from("GIF89a"),
    }).code).toBe("invalid_image_format");
  });
});
