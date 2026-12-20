import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { openIsolatedStore } = require("../lib/finalWave/isolatedStore.js");
const { assertIsolatedPath } = require("../lib/finalWave/pathGuard.js");

describe("final wave isolated store", () => {
  it("opens a temp sqlite file and refuses protected catalogs", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-final-store-")), "engine.sqlite");
    const db = openIsolatedStore(file);
    db.exec("CREATE TABLE probe (id INTEGER PRIMARY KEY, note TEXT)");
    db.prepare("INSERT INTO probe (note) VALUES (?)").run("isolated");
    expect(db.prepare("SELECT note FROM probe").get().note).toBe("isolated");
    db.close();

    expect(() => assertIsolatedPath("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
    expect(() => assertIsolatedPath("/tmp/buzzard-safe-forward-c293/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
    expect(() => openIsolatedStore("/workspace/server/data/buzzard.db")).toThrow(/PROTECTED_PATH_REFUSED/);
  });
});
