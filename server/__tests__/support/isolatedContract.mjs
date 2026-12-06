/**
 * Proves the isolated-run contract on a synthetic tree.
 * The live catalog path is only a string. This file never passes it to a filesystem call.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

function assertSynthetic(file) {
  const resolved = path.resolve(String(file || ""));
  if (resolved === "/var/data" || resolved.startsWith("/var/data/")) throw new Error("PRODUCTION_PATH");
  if (resolved.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`)) throw new Error("LIVE_CATALOG");
  const tmp = path.resolve("/tmp");
  if (resolved !== tmp && !resolved.startsWith(`${tmp}${path.sep}`)) throw new Error("OUTSIDE_TMP");
  return resolved;
}

const visible = assertSynthetic(process.env.ISOLATED_VISIBLE);
const catalogDir = assertSynthetic(process.env.ISOLATED_CATALOG_DIR);
const synthetic = assertSynthetic(process.env.ISOLATED_SYNTHETIC);
const live = path.resolve(String(process.env.ISOLATED_LIVE || ""));
if (!live.endsWith(`${path.sep}server${path.sep}data${path.sep}buzzard.db`) && !live.startsWith("/var/data")) {
  throw new Error("LIVE_STRING_REQUIRED");
}

execFileSync("mount", ["--bind", catalogDir, catalogDir]);
execFileSync("mount", ["-o", "remount,bind,ro", catalogDir]);

execFileSync("python3", ["-c", `
import fcntl, socket, struct, sys
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
flags = struct.unpack("16sh", fcntl.ioctl(s, 0x8913, struct.pack("16sh", b"lo", 0)))[1]
fcntl.ioctl(s, 0x8914, struct.pack("16sh", b"lo", flags | 1))
if [name for _, name in socket.if_nameindex()] != ["lo"]:
    sys.exit(1)
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.settimeout(2)
try:
    s.connect(("192.0.2.1", 443))
    sys.exit(1)
except OSError as err:
    sys.exit(0 if err.errno in (101, 113) else 1)
`]);

const marker = existsSync(path.join(visible, ".buzzard-isolated"));
const names = readdirSync(visible);
const catalogHidden = !names.includes("buzzard.db") && !names.includes(path.basename(synthetic));
let write = "ok";
try {
  writeFileSync(path.join(catalogDir, ".write-probe"), "x");
} catch (err) {
  write = err.code;
}
const hash = createHash("sha256").update(readFileSync(synthetic)).digest("hex");

const { isAutomatedTestProcess, isLiveCatalogPath } = require("../../lib/dbPaths.js");
if (!isAutomatedTestProcess()) throw new Error("NOT_A_TEST_PROCESS");
if (!isLiveCatalogPath(live)) throw new Error("LIVE_NOT_CLASSIFIED");
const { openReadOnly } = require("../../lib/db.js");
let open = "opened";
try {
  openReadOnly(live);
} catch (err) {
  open = err.code;
}

process.stdout.write(JSON.stringify({
  marker,
  catalogHidden,
  write,
  network: "loopback-only",
  open,
  hash,
  liveClassified: true,
}));
