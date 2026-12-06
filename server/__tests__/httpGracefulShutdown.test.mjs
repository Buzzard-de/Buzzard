import http from "node:http";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { freshServerLib } from "./support/freshServerLib.mjs";

const require = createRequire(import.meta.url);
const { createRequestDrain, shutdownHttpServer } = require("../lib/httpGracefulShutdown.js");

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      if (port === 3000 || port === 3001) reject(new Error("developer port selected"));
      else resolve(port);
    });
  });
}

describe("HTTP graceful shutdown", () => {
  it("finishes the accepted request and reports a clean drain", async () => {
    const drain = createRequestDrain();
    expect(drain.enter()).toBe(true);
    const pending = shutdownHttpServer({
      server: { close(callback) { callback(); } },
      drain,
      timeoutMs: 1000,
      stopBackground: () => ({ status: "STOPPED" }),
      closeDatabase: () => ({ closed: true }),
    });
    await new Promise((resolve) => setImmediate(resolve));
    expect(drain.draining).toBe(true);
    expect(drain.enter()).toBe(false);
    drain.leave();
    const result = await pending;
    expect(result).toMatchObject({
      clean: true,
      timedOut: false,
      approvedReload: false,
      valueIncluded: false,
      database: { closed: true },
      worker: { status: "STOPPED" },
    });
  });

  it("destroys open sockets when a request does not finish before the timeout", async () => {
    const drain = createRequestDrain();
    drain.enter();
    let destroyed = 0;
    const result = await shutdownHttpServer({
      server: { close(callback) { callback(); } },
      drain,
      timeoutMs: 20,
      destroySockets: () => { destroyed += 1; },
      closeDatabase: () => ({ closed: true }),
      stopBackground: () => ({ status: "STOPPED" }),
    });
    expect(result.clean).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(result.approvedReload).toBe(false);
    expect(destroyed).toBe(1);
    expect(result.database.closed).toBe(true);
  });

  it("lets an open HTTP request finish on an ephemeral port", async () => {
    const drain = createRequestDrain();
    const server = http.createServer((_req, res) => {
      if (!drain.enter()) {
        res.writeHead(503);
        res.end();
        return;
      }
      res.on("finish", () => drain.leave());
      setTimeout(() => {
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("ok");
      }, 30);
    });
    const port = await listen(server);
    const response = new Promise((resolve, reject) => {
      const request = http.get({ hostname: "127.0.0.1", port, path: "/" }, (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString() }));
      });
      request.on("error", reject);
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const shutdown = shutdownHttpServer({
      server,
      drain,
      timeoutMs: 1000,
      closeDatabase: () => ({ closed: false, reason: "not_open" }),
      stopBackground: () => ({ running: false }),
    });
    const [body, result] = await Promise.all([response, shutdown]);
    expect(body).toEqual({ status: 200, body: "ok" });
    expect(result.clean).toBe(true);
    expect(result.approvedReload).toBe(false);
    expect(port).not.toBe(3000);
    expect(port).not.toBe(3001);
  });

  it("does not open a database that was never opened", () => {
    const dbPath = "/tmp/buzzard-test-sqlite/shutdown-never-opened.sqlite";
    const lib = freshServerLib({
      NODE_ENV: "test",
      BUZZARD_DB_PATH: dbPath,
      BUZZARD_DATA_DIR: "/tmp/buzzard-test-sqlite/shutdown-data",
    });
    const db = lib.load("db.js");
    expect(db.closeDatabaseIfOpen()).toEqual({ closed: false, reason: "not_open" });
    expect(existsSync(dbPath)).toBe(false);
    lib.restore();
  });
});
