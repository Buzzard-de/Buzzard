import { getCountryConfiguration, listCountryConfigurations } from "./country";
import { getCurrencyProfile } from "./currency";
import { assessCustomsAndCompliance } from "./customs";
import {
  getEgyptMarket,
  getMarket,
  listEuMarkets,
  listGccMarkets,
  listMarkets,
  validateMarketRegistry,
} from "./registry";
import { EGYPT_COUNTRY_CODE, EU27_COUNTRY_CODES, GCC_COUNTRY_CODES, getMarketBloc } from "./regions";
import { marketFail, marketOk } from "./result";
import { getShippingRule } from "./shipping";
import type { MarketEngineResult } from "./types";
import { resolveLocalVat } from "./vatCatalog";

export interface MarketSnapshot {
  countryCode: string;
  currency: string;
  vatRate: number | null;
  vatVerified: false;
  chargeable: false;
  bloc: ReturnType<typeof getMarketBloc>;
  live: false;
  dryRun: true;
}

export function getMarketSnapshot(countryCode: string): MarketEngineResult<MarketSnapshot> {
  const market = getMarket(countryCode);
  if (!market) {
    return marketFail("UNKNOWN_MARKET", `No local market for ${String(countryCode || "").toUpperCase()}`);
  }
  const vat = resolveLocalVat(market.countryCode);
  return marketOk({
    countryCode: market.countryCode,
    currency: market.currency,
    vatRate: vat.vatRate,
    vatVerified: false,
    chargeable: false,
    bloc: getMarketBloc(market.countryCode),
    live: false,
    dryRun: true,
  });
}

export function listEu27MarketSnapshots(): MarketEngineResult<MarketSnapshot[]> {
  const rows: MarketSnapshot[] = [];
  for (const code of EU27_COUNTRY_CODES) {
    const result = getMarketSnapshot(code);
    if (!result.ok || !result.data) {
      return marketFail(result.code ?? "EU27_INCOMPLETE", result.error ?? `Missing EU market ${code}`);
    }
    rows.push(result.data);
  }
  return marketOk(rows, rows.length === 27 ? "EU27_COMPLETE" : "EU27_INCOMPLETE");
}

export function listGccMarketSnapshots(): MarketEngineResult<MarketSnapshot[]> {
  const rows: MarketSnapshot[] = [];
  for (const code of GCC_COUNTRY_CODES) {
    const result = getMarketSnapshot(code);
    if (!result.ok || !result.data) {
      return marketFail(result.code ?? "GCC_INCOMPLETE", result.error ?? `Missing GCC market ${code}`);
    }
    rows.push(result.data);
  }
  return marketOk(rows, rows.length === 6 ? "GCC_COMPLETE" : "GCC_INCOMPLETE");
}

export function getEgyptMarketSnapshot(): MarketEngineResult<MarketSnapshot> {
  return getMarketSnapshot(EGYPT_COUNTRY_CODE);
}

export function getMarketEngineCoverage(): MarketEngineResult<{
  registryCount: number;
  eu27: number;
  gcc: number;
  egypt: number;
  configured: number;
  vatVerifiedCount: number;
  chargeableCount: number;
  customsVerified: false;
  sanctionsVerified: false;
  productionApproved: false;
  live: false;
}> {
  const registry = validateMarketRegistry();
  const eu = listEuMarkets();
  const gcc = listGccMarkets();
  const egypt = getEgyptMarket();
  const configs = listCountryConfigurations();
  const snapshots = listMarkets().map((market) => resolveLocalVat(market.countryCode));

  return marketOk({
    registryCount: registry.count,
    eu27: eu.length,
    gcc: gcc.length,
    egypt: egypt ? 1 : 0,
    configured: configs.data?.length ?? 0,
    vatVerifiedCount: snapshots.filter((row) => row.vatVerified).length,
    chargeableCount: snapshots.filter((row) => row.chargeable).length,
    customsVerified: false,
    sanctionsVerified: false,
    productionApproved: false,
    live: false,
  });
}

export {
  getCountryConfiguration,
  listCountryConfigurations,
  getCurrencyProfile,
  assessCustomsAndCompliance,
  getShippingRule,
};
