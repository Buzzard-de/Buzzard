import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = "/home/ubuntu/buzzard-worktrees/save-full-worktree-c293";
const dbPath = path.join(os.tmpdir(), `buzzard-phone-desk-${process.pid}.db`);
const cssPath = path.join(root, "styles/storefront-responsive.css");
const files = {
  "components/account/AccountShell.tsx": fs.readFileSync(path.join(root, "components/account/AccountShell.tsx"), "utf8"),
  "components/ContactForm.tsx": fs.readFileSync(path.join(root, "components/ContactForm.tsx"), "utf8"),
  "components/SearchAutocomplete.tsx": fs.readFileSync(path.join(root, "components/SearchAutocomplete.tsx"), "utf8"),
};
const watched = [cssPath, ...Object.keys(files).map((name) => path.join(root, name))];

function stamp(file) {
  const stat = fs.statSync(file);
  return { mtimeMs: stat.mtimeMs, size: stat.size };
}

const before = new Map(watched.map((file) => [file, stamp(file)]));
process.env.BUZZARD_DB_PATH = dbPath;
process.env.BUZZARD_SALES_ENABLED = "0";

const { phoneDeskContract } = require("../lib/workforce/armies/continue.js");
const { createDepartments } = require("../lib/workforce/departments.js");
const css = fs.readFileSync(cssPath, "utf8");

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
  }
});

describe("phone account, contact, and search contract", () => {
  it("measures the live phone desk rules without sending a message or opening a session", () => {
    const result = phoneDeskContract({ files, css });
    expect(result).toMatchObject({
      ok: true,
      code: "PHONE_DESK_READY",
      missing: [],
      livePublish: false,
      visualComplete: false,
      messageSent: false,
      sessionOpened: false,
      catalogWrite: false,
      commercialStarted: false,
      sent: false,
    });
    expect(result.pages.map((page) => page.id)).toEqual(["account", "contact", "search"]);
  });

  it("reports a gap when the contact phone rule is absent and ignores a send request", () => {
    const broken = css.replace("#contactForm,", "#contactForm-removed,");
    const gap = phoneDeskContract({ files, css: broken });
    expect(gap).toMatchObject({ ok: false, code: "PHONE_DESK_GAP", visualComplete: false, messageSent: false });
    expect(gap.missing).toContain("contact");
    const sent = phoneDeskContract({ files, css, send: true, login: true });
    expect(sent.messageSent).toBe(false);
    expect(sent.sessionOpened).toBe(false);
    expect(sent.sent).toBe(false);
  });

  it("returns the measurement through the website department without publishing", () => {
    const departments = createDepartments({ languages: { get() { return null; } } });
    const handled = departments.handle("website", { payload: { surface: "phone-desk", pages: files, css } });
    expect(handled).toMatchObject({
      code: "PHONE_DESK_READY",
      performed: true,
      commercialStarted: false,
      proposal: { livePublish: false, published: false, visualComplete: false, messageSent: false, sessionOpened: false },
    });
    expect(process.env.BUZZARD_SALES_ENABLED).toBe("0");
    for (const [file, seen] of before) expect(stamp(file)).toEqual(seen);
  });
});
