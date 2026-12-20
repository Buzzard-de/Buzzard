import { DEFAULT_MARKET_STORE_PATH, openMarketIsolatedStore, refuseProtectedMarketDb } from "./dbGuard";
import { getMarketEngineCoverage } from "./engine";
import { marketFail, marketOk } from "./result";
import type { MarketEngineResult } from "./types";

export function persistMarketCoverageSnapshot(
  filePath: string = DEFAULT_MARKET_STORE_PATH
): MarketEngineResult<{
  path: string;
  stored: true;
  vatVerifiedCount: number;
  live: false;
}> {
  const refusal = refuseProtectedMarketDb(filePath);
  if (!refusal.ok || refusal.data?.refused) {
    return marketFail(refusal.code || "PROTECTED_PATH_REFUSED", refusal.error || "PROTECTED_PATH_REFUSED");
  }

  const coverage = getMarketEngineCoverage();
  if (!coverage.ok || !coverage.data) {
    return marketFail(coverage.code || "COVERAGE_UNAVAILABLE", coverage.error || "COVERAGE_UNAVAILABLE");
  }

  const db = openMarketIsolatedStore(filePath);
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS market_coverage (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        registry_count INTEGER NOT NULL,
        eu27 INTEGER NOT NULL,
        gcc INTEGER NOT NULL,
        egypt INTEGER NOT NULL,
        vat_verified_count INTEGER NOT NULL,
        chargeable_count INTEGER NOT NULL,
        live INTEGER NOT NULL,
        recorded_at TEXT NOT NULL
      )
    `);
    db.prepare(
      `INSERT INTO market_coverage (
        id, registry_count, eu27, gcc, egypt, vat_verified_count, chargeable_count, live, recorded_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(id) DO UPDATE SET
        registry_count = excluded.registry_count,
        eu27 = excluded.eu27,
        gcc = excluded.gcc,
        egypt = excluded.egypt,
        vat_verified_count = excluded.vat_verified_count,
        chargeable_count = excluded.chargeable_count,
        live = 0,
        recorded_at = excluded.recorded_at`
    ).run(
      coverage.data.registryCount,
      coverage.data.eu27,
      coverage.data.gcc,
      coverage.data.egypt,
      coverage.data.vatVerifiedCount,
      coverage.data.chargeableCount,
      new Date().toISOString()
    );
  } finally {
    db.close();
  }

  return marketOk({
    path: filePath,
    stored: true,
    vatVerifiedCount: coverage.data.vatVerifiedCount,
    live: false,
  });
}
