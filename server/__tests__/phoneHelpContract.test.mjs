import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-phone-help-${process.pid}.db`);
const cssPath = path.join(root, "styles/storefront-responsive.css");
const helpPath = path.join(root, "app/hilfe/page.tsx");
const files = {
  "app/hilfe/page.tsx": fs.readFileSync(helpPath, "utf8"),
};
const watched = [cssPath, helpPath];

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const before = new Map(watched.map((file) => [file, stamp(file)]));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { phoneHelpContract } = require("../lib/workforce/armies/continue.js");
const { createDepartments } = require("../lib/workforce/departments.js");
const css = fs.readFileSync(cssPath, "utf8");

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("phone help page contract", () => {
  it("measures the help page phone rules without sending a message", () => {
    const result = phoneHelpContract({ files, css });
    expect(result).toMatchObject({
      ok: true,
      code: "PHONE_HELP_READY",
      missing: [],
      livePublish: false,
      visualComplete: false,
      messageSent: false,
      sessionOpened: false,
      catalogWrite: false,
      commercialStarted: false,
      sent: false,
    });
    expect(result.pages.map((page) => page.id)).toEqual(["help"]);
  });

  it("reports a gap when the help shell rule is absent and ignores a send request", () => {
    const broken = css.replace(".subpage-content {", ".subpage-content-removed {");
    const gap = phoneHelpContract({ files, css: broken });
    expect(gap).toMatchObject({ ok: false, code: "PHONE_HELP_GAP", visualComplete: false, messageSent: false });
    expect(gap.missing).toContain("help");
    const sent = phoneHelpContract({ files, css, send: true, login: true });
    expect(sent.messageSent).toBe(false);
    expect(sent.sessionOpened).toBe(false);
    expect(sent.sent).toBe(false);
  });

  it("returns the measurement through the website department without publishing", () => {
    const departments = createDepartments({ languages: { get() { return null; } } });
    const handled = departments.handle("website", { payload: { surface: "phone-help", pages: files, css } });
    expect(handled).toMatchObject({
      code: "PHONE_HELP_READY",
      performed: true,
      commercialStarted: false,
      proposal: { livePublish: false, published: false, visualComplete: false, messageSent: false, sessionOpened: false },
    });
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const [file, seen] of before) expect(stamp(file)).toEqual(seen);
  });
});
