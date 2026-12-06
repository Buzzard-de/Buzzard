import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  storeLocalMedia,
  readLocalMedia,
  invalidateLocalMedia,
  deleteLocalMedia,
  encodeAdapter,
  clearCdnWarmState,
} = require("../lib/storefront/cdnWarmGate.js");

function png(width, height) {
  const buffer = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

afterEach(() => clearCdnWarmState());

describe("local media store", () => {
  it("stores a product PNG locally and invalidates only the local cache", () => {
    const buffer = png(320, 240);
    const stored = storeLocalMedia({
      ownerId: "owner-1",
      productId: "pim_media_1",
      mime: "image/png",
      buffer,
      directory: "/tmp/buzzard-test-sqlite/local-media",
    });
    expect(stored.ok).toBe(true);
    expect(stored.liveCdn).toBe(false);
    expect(stored.width).toBe(320);
    expect(stored.thumbnail).toMatchObject({ code: "ENCODER_NOT_CONFIGURED", bytes: null });
    expect(stored.id.startsWith("med_")).toBe(true);
    expect(readLocalMedia({ id: stored.id, readerId: "other" }).code).toBe("ACCESS_DENIED");
    const read = readLocalMedia({ id: stored.id, readerId: "owner-1" });
    expect(read).toMatchObject({ ok: true, sha256: stored.sha256, cacheGeneration: 1, liveCdn: false });
    expect(invalidateLocalMedia(stored.id)).toMatchObject({ cacheGeneration: 2, cdnPurged: false });
    expect(deleteLocalMedia({ id: stored.id, ownerId: "owner-1" })).toMatchObject({ code: "DELETED", liveCdn: false });
    expect(readLocalMedia({ id: stored.id, readerId: "owner-1" }).code).toBe("MEDIA_NOT_FOUND");
  });

  it("refuses a remote URL, a bad file, and a WebP encode", () => {
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_1", remoteUrl: "https://cdn.example/a.png" }).code).toBe("remote_fetch_denied");
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_1", mime: "image/gif", buffer: Buffer.from("GIF89a") }).code).toBe("invalid_media_format");
    expect(encodeAdapter("webp")).toMatchObject({ code: "ENCODER_NOT_CONFIGURED", output: null, liveCdn: false });
    expect(encodeAdapter("avif").output).toBeNull();
    const buffer = png(320, 240);
    expect(storeLocalMedia({
      ownerId: "owner-1",
      productId: "pim_media_1",
      mime: "image/png",
      buffer,
      expectedSha256: "0".repeat(64),
      directory: "/tmp/buzzard-test-sqlite/local-media",
    }).code).toBe("INTEGRITY_FAILED");
  });
});
