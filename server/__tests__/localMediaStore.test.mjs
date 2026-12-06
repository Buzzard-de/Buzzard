import { afterEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import crypto from "node:crypto";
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

const directory = "/tmp/buzzard-test-sqlite/local-media";

function sample(kind, width, height) {
  const file = `/tmp/buzzard-test-sqlite/media-src-${kind}-${width}x${height}`;
  execFileSync("python3", ["-c", `
from PIL import Image
kind = ${JSON.stringify(kind)}
image = Image.new("RGB", (${width}, ${height}), (12, 80, 160))
path = ${JSON.stringify(file)}
if kind == "jpg":
    exif = Image.Exif()
    exif[274] = 6
    image.save(path, format="JPEG", quality=90, exif=exif)
else:
    image.save(path, format="PNG")
`]);
  return fs.readFileSync(file);
}

function opened(file) {
  const raw = execFileSync("python3", ["-c", `
import json
from PIL import Image
image = Image.open(${JSON.stringify(file)})
image.load()
print(json.dumps({"format": image.format, "size": list(image.size), "exif": len(image.getexif())}))
`]);
  return JSON.parse(String(raw));
}

afterEach(() => clearCdnWarmState());

describe("local media store", () => {
  it("stores a real PNG and writes WebP, AVIF, and a 128 thumbnail", () => {
    const buffer = sample("png", 320, 240);
    const stored = storeLocalMedia({
      ownerId: "owner-1",
      productId: "pim_media_1",
      mime: "image/png",
      buffer,
      directory,
    });
    expect(stored.ok).toBe(true);
    expect(stored.liveCdn).toBe(false);
    expect(stored.width).toBe(320);
    expect(stored.height).toBe(240);
    expect(stored.thumbnail).toMatchObject({
      code: "ENCODED",
      width: 128,
      height: 128,
      contentWidth: 128,
      contentHeight: 96,
      mime: "image/webp",
    });
    expect(stored.derivatives.webp.bytes).toBeGreaterThan(0);
    expect(stored.derivatives.avif.bytes).toBeGreaterThan(0);
    const webp = opened(stored.derivatives.webp.file);
    const avif = opened(stored.derivatives.avif.file);
    const thumb = opened(stored.thumbnail.file);
    expect(webp).toMatchObject({ format: "WEBP", size: [320, 240], exif: 0 });
    expect(avif).toMatchObject({ format: "AVIF", size: [320, 240], exif: 0 });
    expect(thumb).toMatchObject({ format: "WEBP", size: [128, 128], exif: 0 });
    for (const item of [stored.derivatives.webp, stored.derivatives.avif, stored.thumbnail]) {
      const body = fs.readFileSync(item.file);
      expect(crypto.createHash("sha256").update(body).digest("hex")).toBe(item.sha256);
      expect(fs.readdirSync(directory).some((name) => name.endsWith(".partial"))).toBe(false);
    }
    expect(readLocalMedia({ id: stored.id, readerId: "other" }).code).toBe("ACCESS_DENIED");
    expect(deleteLocalMedia({ id: stored.id, ownerId: "other" }).code).toBe("ACCESS_DENIED");
    const read = readLocalMedia({ id: stored.id, readerId: "owner-1", variant: "webp" });
    expect(read).toMatchObject({ ok: true, sha256: stored.derivatives.webp.sha256, liveCdn: false });
    expect(invalidateLocalMedia(stored.id)).toMatchObject({ cacheGeneration: 2, cdnPurged: false });
    const removed = deleteLocalMedia({ id: stored.id, ownerId: "owner-1" });
    expect(removed).toMatchObject({ code: "DELETED", liveCdn: false });
    expect(fs.existsSync(stored.file)).toBe(false);
    expect(fs.existsSync(stored.derivatives.webp.file)).toBe(false);
    expect(fs.existsSync(stored.derivatives.avif.file)).toBe(false);
    expect(fs.existsSync(stored.thumbnail.file)).toBe(false);
    expect(readLocalMedia({ id: stored.id, readerId: "owner-1" }).code).toBe("MEDIA_NOT_FOUND");
  });

  it("stores a JPEG, rejects a bad file, and leaves no partial output", () => {
    const jpeg = sample("jpg", 320, 240);
    const stored = storeLocalMedia({
      ownerId: "owner-1",
      productId: "pim_media_2",
      mime: "image/jpeg",
      buffer: jpeg,
      directory,
    });
    expect(stored.ok).toBe(true);
    expect(stored.mime).toBe("image/jpeg");
    expect(opened(stored.derivatives.avif.file).format).toBe("AVIF");
    expect(encodeAdapter("webp")).toMatchObject({ code: "ENCODER_READY", output: null, liveCdn: false });
    expect(encodeAdapter("gif").code).toBe("UNSUPPORTED_FORMAT");
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_2", remoteUrl: "https://cdn.example/a.png" }).code).toBe("remote_fetch_denied");
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_2", mime: "image/gif", buffer: Buffer.from("GIF89aGIF89a") }).code).toBe("invalid_media_format");
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_2", mime: "image/png", buffer: jpeg, directory }).code).toBe("MIME_MISMATCH");
    const broken = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(32)]);
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_2", mime: "image/png", buffer: broken, directory }).code).toBe("DECODE_FAILED");
    const tiny = sample("png", 8, 8);
    expect(storeLocalMedia({ ownerId: "owner-1", productId: "pim_media_2", mime: "image/png", buffer: tiny, directory }).code).toBe("invalid_dimensions");
    expect(storeLocalMedia({
      ownerId: "owner-1",
      productId: "pim_media_2",
      mime: "image/jpeg",
      buffer: jpeg,
      expectedSha256: "0".repeat(64),
      directory,
    }).code).toBe("INTEGRITY_FAILED");
    expect(fs.readdirSync(directory).filter((name) => name.includes(".partial") || name.endsWith(".webp") && !name.startsWith("med_"))).toEqual([]);
    const names = fs.readdirSync(directory);
    expect(names.filter((name) => name.endsWith(".partial"))).toEqual([]);
    expect(names.filter((name) => name.endsWith(".avif")).length).toBe(1);
  });
});
