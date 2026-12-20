import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

const catalogPath = path.resolve("server/data/buzzard.db");
const isolatedDir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-vitest-db-"));
const isolatedDb = path.join(isolatedDir, "isolated.sqlite");

if (!process.env.BUZZARD_DB_PATH || path.resolve(process.env.BUZZARD_DB_PATH) === catalogPath) {
  process.env.BUZZARD_DB_PATH = isolatedDb;
}

if (!process.env.ESAT_EVENT_DB_PATH) {
  process.env.ESAT_EVENT_DB_PATH = path.join(isolatedDir, "esat-events.sqlite");
}

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${isolatedDb}${suffix}`;
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {
      /* the sqlite handle may still be open; the temp directory stays isolated */
    }
  }
});
