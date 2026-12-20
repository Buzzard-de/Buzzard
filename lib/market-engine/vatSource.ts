import { listMarkets } from "./registry";
import { normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import type { MarketEngineResult, VatSourceRecord } from "./types";
import { resolveLocalVat } from "./vatCatalog";

function toSourceRecord(countryCode: string): VatSourceRecord {
  const resolved = resolveLocalVat(countryCode);
  return {
    countryCode: resolved.countryCode,
    overlayRate: resolved.overlayRate,
    standardVatRate: resolved.standardVatRate,
    vatRate: resolved.vatRate,
    source: resolved.source,
    sourceConflict: resolved.sourceConflict,
    taxModel: resolved.taxModel,
    vatVerified: false,
    chargeable: false,
    rateKnown: resolved.rateKnown,
    officialSource: false,
    productionApproved: false,
  };
}

export function getVatSource(countryCode: string): MarketEngineResult<VatSourceRecord> {
  const code = normalizeCountryCode(countryCode);
  const record = toSourceRecord(code);
  if (record.source === "NONE" && !record.rateKnown) {
    return marketFail("UNKNOWN_VAT_SOURCE", `No local VAT source for ${code || "(empty)"}`, record);
  }
  return marketOk(record, record.sourceConflict ? "LOCAL_SOURCE_CONFLICT" : "VAT_SOURCE_UNVERIFIED");
}

export function listVatSources(): MarketEngineResult<VatSourceRecord[]> {
  const rows = listMarkets().map((market) => toSourceRecord(market.countryCode));
  return marketOk(rows, "VAT_SOURCES_UNVERIFIED");
}

export function getVatSourceSystemStatus(): MarketEngineResult<{
  markets: number;
  vatVerifiedCount: 0;
  chargeableCount: 0;
  conflictCountries: string[];
  officialSource: false;
  productionApproved: false;
  live: false;
}> {
  const rows = listVatSources().data ?? [];
  return marketOk({
    markets: rows.length,
    vatVerifiedCount: 0,
    chargeableCount: 0,
    conflictCountries: rows.filter((row) => row.sourceConflict).map((row) => row.countryCode),
    officialSource: false,
    productionApproved: false,
    live: false,
  });
}
