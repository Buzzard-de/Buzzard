#!/usr/bin/env python3
"""Local image derivatives. Uses the installed Pillow encoders. No network."""
import hashlib
import json
import os
import sys

from PIL import Image, ImageOps, features

MAX_EDGE = 4096
MIN_EDGE = 16
MAX_BYTES = 2 * 1024 * 1024
WEBP_QUALITY = 80
AVIF_QUALITY = 50
THUMB = 128


def emit(payload, status=0):
    json.dump(payload, sys.stdout)
    sys.exit(status)


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        digest.update(handle.read())
    return digest.hexdigest()


def inside(root, path):
    root_real = os.path.realpath(root)
    path_real = os.path.realpath(path)
    return path_real == root_real or path_real.startswith(root_real + os.sep)


def fail(code):
    emit({"ok": False, "code": code, "liveCdn": False})


def clean_image(path):
    image = Image.open(path)
    image.load()
    transposed = ImageOps.exif_transpose(image)
    if transposed.mode == "RGBA":
        cleaned = transposed.copy()
    elif "A" in transposed.getbands():
        cleaned = transposed.convert("RGBA")
    else:
        cleaned = transposed.convert("RGB")
    cleaned.info = {}
    return cleaned


def save_atomic(image, path, **options):
    partial = path + ".partial"
    try:
        image.save(partial, **options)
        if os.path.getsize(partial) <= 0 or os.path.getsize(partial) > MAX_BYTES:
            os.unlink(partial)
            return None
        os.chmod(partial, 0o600)
        os.replace(partial, path)
        os.chmod(path, 0o600)
        opened = Image.open(path)
        opened.load()
        if opened.size != image.size:
            os.unlink(path)
            return None
        return opened
    except Exception:
        if os.path.exists(partial):
            os.unlink(partial)
        if os.path.exists(path):
            os.unlink(path)
        raise


def describe(path, role, image, extra=None):
    row = {
        "role": role,
        "file": path,
        "width": image.size[0],
        "height": image.size[1],
        "bytes": os.path.getsize(path),
        "sha256": sha256(path),
        "exif": False,
    }
    if extra:
        row.update(extra)
    return row


def main():
    request = json.load(sys.stdin)
    if request.get("probe") is True:
        emit({
            "ok": True,
            "webp": bool(features.check("webp")),
            "avif": bool(features.check("avif")),
            "liveCdn": False,
        })
    source = request.get("source")
    out_dir = request.get("directory")
    stem = request.get("stem")
    if not source or not out_dir or not stem:
        fail("ENCODE_FAILED")
    if not inside(out_dir, source) or os.path.basename(stem) != stem or "/" in stem or ".." in stem:
        fail("UNSAFE_NAME")
    if not features.check("webp") or not features.check("avif"):
        fail("ENCODER_NOT_CONFIGURED")
    try:
        image = clean_image(source)
    except Exception:
        fail("DECODE_FAILED")
    width, height = image.size
    if width < MIN_EDGE or height < MIN_EDGE or width > MAX_EDGE or height > MAX_EDGE:
        fail("invalid_dimensions")
    webp_path = os.path.join(out_dir, stem + ".webp")
    avif_path = os.path.join(out_dir, stem + ".avif")
    thumb_path = os.path.join(out_dir, stem + ".thumb.webp")
    for path in (webp_path, avif_path, thumb_path):
        if not inside(out_dir, path):
            fail("UNSAFE_NAME")
    written = []
    try:
        webp = save_atomic(image, webp_path, format="WEBP", quality=WEBP_QUALITY, method=4, exif=b"")
        written.append(webp_path)
        if webp is None:
            raise RuntimeError("webp")
        avif = save_atomic(image, avif_path, format="AVIF", quality=AVIF_QUALITY)
        written.append(avif_path)
        if avif is None:
            raise RuntimeError("avif")
        fitted = image.copy()
        fitted.thumbnail((THUMB, THUMB), Image.Resampling.LANCZOS)
        mode = "RGBA" if fitted.mode == "RGBA" else "RGB"
        background = (0, 0, 0, 0) if mode == "RGBA" else (0, 0, 0)
        canvas = Image.new(mode, (THUMB, THUMB), background)
        canvas.paste(fitted, ((THUMB - fitted.width) // 2, (THUMB - fitted.height) // 2))
        thumb = save_atomic(canvas, thumb_path, format="WEBP", quality=WEBP_QUALITY, method=4, exif=b"")
        written.append(thumb_path)
        if thumb is None:
            raise RuntimeError("thumbnail")
    except Exception:
        for path in written:
            if os.path.exists(path):
                os.unlink(path)
            if os.path.exists(path + ".partial"):
                os.unlink(path + ".partial")
        fail("ENCODE_FAILED")
    emit({
        "ok": True,
        "code": "ENCODED",
        "width": width,
        "height": height,
        "webpQuality": WEBP_QUALITY,
        "avifQuality": AVIF_QUALITY,
        "liveCdn": False,
        "derivatives": {
            "webp": describe(webp_path, "webp", webp, {"mime": "image/webp", "quality": WEBP_QUALITY}),
            "avif": describe(avif_path, "avif", avif, {"mime": "image/avif", "quality": AVIF_QUALITY}),
            "thumbnail": describe(thumb_path, "thumbnail", thumb, {
                "mime": "image/webp",
                "quality": WEBP_QUALITY,
                "contentWidth": fitted.width,
                "contentHeight": fitted.height,
                "code": "ENCODED",
            }),
        },
    })


if __name__ == "__main__":
    main()
