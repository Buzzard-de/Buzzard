import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { calculateTaxSync, carriers } = require("../lib/commercialIntegrations.js");
const { submitAuthorityRequest, assessEuTransfer } = require("../lib/compliance/authorityRequest.js");
const { backupDatabase, integrityCheck } = require("../lib/persistence/sqliteOnlineBackup.js");

describe("internal completion locks", () => {
  it("quotes all 27 EU standard rates as unverified and blocks an unknown country", () => {
    const de = calculateTaxSync("de", 100, 0);
    expect(de.countryCode).toBe("DE");
    expect(de.rate).toBe(0.19);
    expect(de.tax).toBe(19);
    expect(de.legalStatus).toBe("NEEDS_LEGAL_REVIEW");
    expect(de.chargeable).toBe(false);

    const gr = calculateTaxSync("GR", 100, 0);
    expect(gr.countryCode).toBe("EL");
    expect(gr.rate).toBe(0.24);

    for (const code of ["AT", "BE", "BG", "CY", "CZ", "DK", "EE", "ES", "FI", "FR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"]) {
      const quote = calculateTaxSync(code, 10, 0);
      expect(quote.blocked).toBe(false);
      expect(quote.tax).toBeGreaterThan(0);
      expect(quote.legalStatus).toBe("NEEDS_LEGAL_REVIEW");
    }

    const unknown = calculateTaxSync("XX", 100, 0);
    expect(unknown.blocked).toBe(true);
    expect(unknown.tax).toBeNull();
    expect(unknown.status).toBe("tax_rate_unknown");
    expect(calculateTaxSync("", 100, 0).blocked).toBe(true);
  });

  it("keeps Hermes as a non-purchasing adapter", async () => {
    const label = await carriers.hermes({ orderNumber: "T-1", countryCode: "DE", weightKg: 1, address: {} });
    expect(label.labelPurchased).toBe(false);
    expect(label.trackingNumber).toBeNull();
    expect(label.live).toBe(false);
  });

  it("does not release data for an authority request or an EU transfer", () => {
    const request = submitAuthorityRequest({
      authority: "court",
      country: "DE",
      legalBasis: "stated-basis",
      scope: "one-account",
    });
    expect(request.status).toBe("PENDING_VERIFICATION");
    expect(request.dataReleased).toBe(false);
    expect(request.autoFulfilled).toBe(false);
    expect(request.customerPayload).toBeNull();
    expect(submitAuthorityRequest({ authority: "court" }).ok).toBe(false);

    const transfer = assessEuTransfer({ from: "DE", to: "FR" });
    expect(transfer.allowed).toBe(false);
    expect(transfer.dataMoved).toBe(false);
    expect(transfer.decision).toBe("LEGAL_REVIEW_REQUIRED");
  });

  it("backs up a temporary database and refuses the live service paths", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "buzzard-backup-"));
    const source = path.join(dir, "sample.sqlite");
    const copy = path.join(dir, "restored", "sample.sqlite");
    const created = spawnSync(
      "python3",
      ["-c", "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('create table items(id integer primary key, n int)'); c.execute('insert into items(n) values (7)'); c.commit(); c.close()", source],
      { encoding: "utf8" }
    );
    expect(created.status).toBe(0);

    const saved = backupDatabase(source, copy);
    expect(saved.method).toBe("sqlite3.Connection.backup");
    expect(integrityCheck(copy)).toBe("ok");
    const count = spawnSync(
      "python3",
      ["-c", "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(c.execute('select count(*) from items').fetchone()[0]); c.close()", copy],
      { encoding: "utf8" }
    );
    expect(count.stdout.trim()).toBe("1");
    expect(() => backupDatabase("/var/data/buzzard.db", copy)).toThrow(/live service database/);
    expect(() => backupDatabase("/tmp/buzzard_orchestrator.db", copy)).toThrow(/live service database/);
    expect(() => backupDatabase("/tmp/buzzard_guardian.sqlite3", copy)).toThrow(/live service database/);
  });

  it("hides production reset tokens and keeps payment sessions behind the sales lock", () => {
    const account = fs.readFileSync(path.join(root, "server/plugins/customerAccountPlugin.js"), "utf8");
    const payments = fs.readFileSync(path.join(root, "server/plugins/commercialIntegrationsPlugin.js"), "utf8");
    const orders = fs.readFileSync(path.join(root, "server/lib/dbOrders.js"), "utf8");
    expect(account).toContain('process.env.NODE_ENV !== "production"');
    expect(account).not.toContain("resetToken: reset.token");
    expect(payments).toContain("if (!requireSalesEnabled(req, res)) return;");
    expect(payments).toContain('console.error("Payment session error")');
    expect(orders).toContain('code: "tax_rate_unknown"');
    expect(orders).not.toContain("taxInfo.rate ?? 0.19");
  });
});
