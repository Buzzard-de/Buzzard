/**
 * Local supplier discovery from the in-process registry and master JSON.
 * No live web search and no supplier API calls.
 */

import { getBuzzardSuppliersMaster } from "./fixtures";
import { getSupplier, isSupplierSelectable, listSuppliers } from "./registry";
import { supplierFail, supplierOk, type SupplierEngineResult } from "./result";
import type { IntegrationType, SupplierConfig, SupplierStatus } from "./types";

export interface SupplierDiscoveryQuery {
  query?: string;
  countryCode?: string;
  market?: string;
  integrationType?: IntegrationType;
  capability?: keyof SupplierConfig["capabilities"];
  includeDisabled?: boolean;
}

export interface DiscoveredSupplier {
  supplierId: string;
  name: string;
  country: string;
  status: SupplierStatus;
  integrationTypes: IntegrationType[];
  supportedMarkets: string[];
  selectable: boolean;
  source: "registry" | "master";
  live: false;
}

function matchesQuery(supplier: DiscoveredSupplier, query?: string): boolean {
  if (!query?.trim()) return true;
  const q = query.trim().toLowerCase();
  return (
    supplier.supplierId.toLowerCase().includes(q) ||
    supplier.name.toLowerCase().includes(q) ||
    supplier.country.toLowerCase().includes(q)
  );
}

function toDiscovered(config: SupplierConfig, source: DiscoveredSupplier["source"]): DiscoveredSupplier {
  return {
    supplierId: config.supplierId,
    name: config.name,
    country: config.country,
    status: config.status,
    integrationTypes: config.integrationTypes,
    supportedMarkets: config.supportedMarkets,
    selectable: isSupplierSelectable(config.supplierId),
    source,
    live: false,
  };
}

export function discoverLocalSuppliers(
  query: SupplierDiscoveryQuery = {}
): SupplierEngineResult<{ suppliers: DiscoveredSupplier[]; count: number; source: "local" }> {
  const market = query.market || query.countryCode;
  const registryRows = listSuppliers().map((s) => toDiscovered(s, "registry"));
  const master = getBuzzardSuppliersMaster() as Array<Record<string, unknown>>;
  const known = new Set(registryRows.map((s) => s.supplierId));

  for (const raw of master) {
    const supplierId = String(raw.supplier_id || "");
    if (!supplierId || known.has(supplierId)) continue;
    registryRows.push({
      supplierId,
      name: String(raw.supplier_name || supplierId),
      country: "DE",
      status: raw.active === false ? "DISABLED" : "DISCOVERED",
      integrationTypes: [String(raw.feed_type || "manual") === "json" ? "api" : "manual"],
      supportedMarkets: ["DE"],
      selectable: raw.active !== false,
      source: "master",
      live: false,
    });
  }

  const suppliers = registryRows.filter((row) => {
    if (!query.includeDisabled && (row.status === "DISABLED" || row.status === "PAUSED")) return false;
    if (market && row.supportedMarkets.length && !row.supportedMarkets.includes(market)) return false;
    if (query.integrationType && !row.integrationTypes.includes(query.integrationType)) return false;
    if (query.capability) {
      const config = getSupplier(row.supplierId);
      if (!config?.capabilities?.[query.capability]) return false;
    }
    return matchesQuery(row, query.query);
  });

  return supplierOk({ suppliers, count: suppliers.length, source: "local" }, "DISCOVERY_LOCAL");
}

export function discoverSupplierById(supplierId: string): SupplierEngineResult<DiscoveredSupplier> {
  const config = getSupplier(supplierId);
  if (!config) return supplierFail("UNKNOWN_SUPPLIER");
  return supplierOk(toDiscovered(config, "registry"), "DISCOVERY_LOCAL");
}
