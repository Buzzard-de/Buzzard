import { quotePriceForCountry, type CountryQuoteInput } from "./countryQuote";
import { persistQuoteSnapshot, readQuoteSnapshot } from "./snapshotStore";
import { validatePricingRequest } from "./security";
import { getPricingEngineSafetyStatus } from "./result";
import type { PricingChannel, PricingInput } from "./types";

const SERVER_LOCKED_TRUE = ["chargeable", "vatVerified", "published", "live"] as const;
const CLIENT_FORBIDDEN_WRITES = [
  "customerNetPrice",
  "customerGrossPrice",
  "customerVat",
  "calculatedPrice",
  "marketplaceFee",
  "paymentFee",
  "returnCostReserve",
  "refundCostReserve",
  "targetMarginPercent",
  "minimumProfitAmount",
  "_testOverrides",
] as const;

export interface FinalWaveQuoteRequest extends Partial<CountryQuoteInput> {
  persistSnapshot?: boolean;
  storePath?: string;
  published?: boolean;
  chargeable?: boolean;
  vatVerified?: boolean;
  live?: boolean;
}

function asBoolean(value: unknown): boolean {
  return value === true || value === "true" || value === "1";
}

function normalizeRequest(raw: Record<string, unknown>): FinalWaveQuoteRequest {
  const supplierOfferRaw =
    raw.supplierOffer && typeof raw.supplierOffer === "object"
      ? (raw.supplierOffer as Record<string, unknown>)
      : {};

  const supplierPrice = Number(
    supplierOfferRaw.supplierPrice ?? raw.supplierPrice ?? raw.supplierCost
  );
  const stock = Number(supplierOfferRaw.stock ?? raw.stock ?? 1);
  const currency = String(supplierOfferRaw.currency ?? raw.supplierCurrency ?? raw.currency ?? "EUR");

  return {
    productId: String(raw.productId ?? ""),
    supplierId: String(raw.supplierId ?? ""),
    supplierOfferId: raw.supplierOfferId ? String(raw.supplierOfferId) : undefined,
    marketId: String(raw.marketId ?? raw.countryCode ?? ""),
    countryCode: String(raw.countryCode ?? raw.marketId ?? ""),
    channel: String(raw.channel ?? "direct") as PricingChannel,
    currency: raw.currency ? String(raw.currency) : undefined,
    customerType: raw.customerType === "B2B" ? "B2B" : "B2C",
    paymentMethod: raw.paymentMethod as PricingInput["paymentMethod"],
    categoryId: raw.categoryId ? String(raw.categoryId) : undefined,
    sellerCountry: raw.sellerCountry ? String(raw.sellerCountry) : undefined,
    knownShippingCost:
      raw.knownShippingCost == null || raw.knownShippingCost === ""
        ? undefined
        : Number(raw.knownShippingCost),
    competitorPrice: raw.competitorPrice == null ? undefined : Number(raw.competitorPrice),
    marketAveragePrice: raw.marketAveragePrice == null ? undefined : Number(raw.marketAveragePrice),
    lowestMarketPrice: raw.lowestMarketPrice == null ? undefined : Number(raw.lowestMarketPrice),
    liveFx: asBoolean(raw.liveFx),
    persistSnapshot: raw.persistSnapshot == null ? true : asBoolean(raw.persistSnapshot),
    published: asBoolean(raw.published),
    chargeable: asBoolean(raw.chargeable),
    vatVerified: asBoolean(raw.vatVerified),
    live: asBoolean(raw.live),
    supplierOffer: {
      supplierPrice,
      currency,
      stock: Number.isFinite(stock) ? stock : 0,
      lastUpdated: String(supplierOfferRaw.lastUpdated ?? new Date().toISOString()),
      supplierSku: supplierOfferRaw.supplierSku
        ? String(supplierOfferRaw.supplierSku)
        : raw.sku
          ? String(raw.sku)
          : undefined,
    },
  };
}

function envelope(ok: boolean, extra: Record<string, unknown> = {}): Record<string, unknown> & {
  ok: boolean;
  live: false;
  dryRun: true;
  published: false;
  chargeable: false;
  salesEnabled: false;
  stockBuy: "BLOCKED";
  realMoneyMovement: false;
  vatVerified: false;
  liveFx: false;
  code?: string;
  error?: string;
  data?: {
    currency?: string;
    snapshotId?: string;
    marketplacePayload?: { published?: boolean; currency?: string };
  } | null;
} {
  return {
    salesEnabled: false,
    stockBuy: "BLOCKED",
    realMoneyMovement: false,
    vatVerified: false,
    liveFx: false,
    ...extra,
    ok,
    live: false,
    dryRun: true,
    published: false,
    chargeable: false,
  };
}

export function handleFinalWavePricingQuote(raw: Record<string, unknown> = {}) {
  for (const field of CLIENT_FORBIDDEN_WRITES) {
    if (Object.prototype.hasOwnProperty.call(raw, field)) {
      return envelope(false, {
        code: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
        error: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
      });
    }
  }

  for (const field of SERVER_LOCKED_TRUE) {
    if (asBoolean(raw[field])) {
      return envelope(false, {
        code: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
        error: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
      });
    }
  }

  const input = normalizeRequest(raw);
  const validation = validatePricingRequest({
    productId: input.productId,
    supplierId: input.supplierId,
    marketId: input.countryCode || input.marketId,
    channel: input.channel,
    currency: input.currency,
  });
  if (!validation.valid) {
    return envelope(false, { code: validation.reason, error: validation.reason });
  }

  const quoted = quotePriceForCountry(input as CountryQuoteInput);
  const safety = getPricingEngineSafetyStatus();

  if (!quoted.ok || !quoted.data) {
    return envelope(false, {
      code: quoted.code,
      error: quoted.error,
      data: quoted.data ?? null,
      safety: safety.data,
    });
  }

  let snapshotId: string | undefined;
  if (input.persistSnapshot !== false) {
    try {
      const persisted = persistQuoteSnapshot(quoted.data.breakdown);
      snapshotId = persisted.snapshot.snapshotId;
    } catch (error) {
      return envelope(false, {
        code: "SNAPSHOT_STORE_FAILED",
        error: error instanceof Error ? error.message : "SNAPSHOT_STORE_FAILED",
        data: quoted.data,
      });
    }
  }

  return envelope(true, {
    code: quoted.code,
    data: {
      ...quoted.data,
      snapshotId,
      marketplacePayload: {
        ...quoted.data.marketplacePayload,
        published: false,
      },
    },
    safety: safety.data,
  });
}

export function handleFinalWavePricingSnapshot(snapshotId: string, storePath?: string) {
  const read = readQuoteSnapshot(snapshotId, storePath);
  return envelope(read.ok, {
    code: read.ok ? "SNAPSHOT_FOUND" : "SNAPSHOT_NOT_FOUND",
    data: read.snapshot ?? null,
  });
}
