import type { GlobalCountryEntry } from "@/lib/i18n/international/types";

/** Lifecycle status for a Buzzard market — not a simple boolean. */
export type MarketStatus = "PLANNED" | "TESTING" | "ACTIVE" | "PAUSED" | "DISABLED";

/** Feature flag value — boolean or staged rollout state. */
export type FeatureFlagValue = boolean | "testing" | "planned";

export interface MarketFeatureFlags {
  marketEnabled: FeatureFlagValue;
  categoryEnabled: FeatureFlagValue;
  marketplaceEnabled: FeatureFlagValue;
  supplierEnabled: FeatureFlagValue;
  paymentEnabled: FeatureFlagValue;
  shippingEnabled: FeatureFlagValue;
}

/** Marketplace integration lifecycle — not claiming live integration. */
export type MarketplaceIntegrationStatus =
  | "supported"
  | "configured"
  | "connected"
  | "active";

export interface MarketplaceCapability {
  id: string;
  name: string;
  status: MarketplaceIntegrationStatus;
}

export type CustomerType = "B2C" | "B2B";

export interface VatRules {
  /** Standard domestic rate (decimal, e.g. 0.19). Snapshot only. */
  standardRate: number;
  /** Prices shown VAT-inclusive for this market (B2C default). */
  pricesIncludeVat: boolean;
  /** Tax model label from overlay (e.g. VAT). */
  taxModel: string;
  /** Local snapshots are never treated as officially verified in this wave. */
  vatVerified: boolean;
  /** Chargeable VAT stays false until a verified rate and sales unlock exist. */
  chargeable: boolean;
  /** True when a local snapshot rate exists for the country. */
  rateKnown: boolean;
  /** Overlay vs standard-vat.json conflict, if both local sources exist. */
  sourceConflict: boolean;
  source: string;
}

export interface VatContextInput {
  sellerCountry: string;
  buyerCountry: string;
  customerType: CustomerType;
  /** Optional VAT ID for B2B — validated server-side in future (VIES). */
  vatId?: string;
}

export interface VatContext {
  rate: number;
  included: boolean;
  reverseCharge: boolean;
  reason: string;
  vatVerified: boolean;
  chargeable: boolean;
  rateKnown: boolean;
}

export interface MarketConfig {
  countryCode: string;
  countryName: string;
  nativeCountryName: string;
  defaultLanguage: string;
  supportedLanguages: string[];
  locales: string[];
  currency: string;
  currencySymbol: string;
  timezone: string;
  textDirection: "ltr" | "rtl";
  vat: VatRules;
  shippingRegion: string;
  paymentRegion: string;
  legalRegion: string;
  returnRegion: string;
  supplierRegion: string;
  status: MarketStatus;
  featureFlags: MarketFeatureFlags;
  marketplaces: MarketplaceCapability[];
  paymentCapabilities: string[];
  shippingCapabilities: string[];
  /** Source country entry from global_countries_35.json */
  source: GlobalCountryEntry;
}

export interface DisplayPriceInput {
  /** Net or gross unit price in major currency units (depends on priceIncludesVat). */
  amount: number;
  currency: string;
  locale?: string;
  /** When true, amount is gross (VAT included). When false, amount is net. */
  priceIncludesVat?: boolean;
  vatRate?: number;
  quantity?: number;
  discountAmount?: number;
  shippingAmount?: number;
}

export interface DisplayPriceResult {
  netPrice: number;
  vatAmount: number;
  grossPrice: number;
  currency: string;
  formatted: string;
  formattedNet: string;
  formattedVat: string;
  vatRate: number;
  vatVerified: boolean;
  chargeable: false;
  live: false;
  dryRun: true;
}

/** Shared engine envelope for this parallel wave. live is always false. */
export interface MarketEngineResult<T = unknown> {
  ok: boolean;
  code?: string;
  live: false;
  dryRun: true;
  data?: T;
  error?: string;
}

export type MarketBloc = "EU27" | "GCC" | "EGYPT" | "TR" | "OTHER";

export interface LocalVatResolution {
  countryCode: string;
  vatRate: number | null;
  overlayRate: number | null;
  standardVatRate: number | null;
  vatVerified: false;
  chargeable: false;
  rateKnown: boolean;
  sourceConflict: boolean;
  source: string;
  taxModel: string;
}

export interface CountryConfiguration {
  countryCode: string;
  countryName: string;
  nativeCountryName: string;
  defaultLanguage: string;
  supportedLanguages: string[];
  locales: string[];
  currency: string;
  currencySymbol: string;
  timezone: string;
  textDirection: "ltr" | "rtl";
  bloc: MarketBloc;
  vatRate: number | null;
  vatVerified: false;
  chargeable: false;
  shippingRegion: string;
  legalRegion: string;
  status: MarketStatus;
  complete: boolean;
  missingFields: string[];
}

export interface CurrencyProfile {
  countryCode: string;
  currency: string;
  symbol: string;
  decimalDigits: number;
  locale: string;
}

export interface ShippingRule {
  countryCode: string;
  region: string;
  capabilities: string[];
  deliveryWindow: string | null;
  shippingEnabled: FeatureFlagValue;
  customsRequiredFromDefaultSeller: boolean;
  estimateOnly: true;
  labelPurchased: false;
  live: false;
}

export interface CustomsComplianceAssessment {
  originCountry: string;
  destinationCountry: string;
  sameCountry: boolean;
  intraEu: boolean;
  thirdCountry: boolean;
  customsRequired: boolean;
  exportRequired: boolean;
  importRequired: boolean;
  documentsRequired: boolean;
  dutyEstimate: null;
  vatEstimate: null;
  vatVerified: false;
  chargeable: false;
  liveCustomsApi: false;
  customsVerified: false;
  decision: "CUSTOMS_NOT_REQUIRED" | "CUSTOMS_REVIEW_REQUIRED" | "CUSTOMS_BLOCKED";
  reason: string;
  complianceNotes: string[];
}

export interface VatSourceRecord {
  countryCode: string;
  overlayRate: number | null;
  standardVatRate: number | null;
  vatRate: number | null;
  source: string;
  sourceConflict: boolean;
  taxModel: string;
  vatVerified: false;
  chargeable: false;
  rateKnown: boolean;
  officialSource: false;
  productionApproved: false;
}

export interface MarketSanctionsScreen {
  countryCode: string | null;
  party: string | null;
  decision: "UNKNOWN" | "BLOCKED" | "HOLD";
  clear: false;
  hold: true;
  sanctionsVerified: false;
  officialListLoaded: false;
  helper: "esatBeySanctions" | "localFailClosed";
  code: string;
  live: false;
  dryRun: true;
  note: string;
}

export interface CountryTradeRule {
  originCountry: string;
  destinationCountry: string;
  originBloc: MarketBloc;
  destinationBloc: MarketBloc;
  intraEu: boolean;
  thirdCountry: boolean;
  customsRequired: boolean;
  vatRate: number | null;
  vatVerified: false;
  chargeable: false;
  vatSourceConflict: boolean;
  sanctionsClear: false;
  sanctionsHold: true;
  commercialTradeAllowed: false;
  salesEnabled: false;
  productionApproved: false;
  productionApproval: "WITHHELD";
  decision: "TRADE_REVIEW_REQUIRED" | "TRADE_BLOCKED";
  reason: string;
  notes: string[];
}

export interface MarketplaceEligibilityRow {
  channel: string;
  name: string;
  listedLocally: boolean;
  marketSupported: boolean;
  marketplaceEnabled: FeatureFlagValue;
  eligibleForSandbox: boolean;
  eligibleForPublish: false;
  live: false;
  published: false;
  accessStatus: "EXTERNAL ACCESS REQUIRED";
  reasons: string[];
}

export interface MarketplaceEligibility {
  countryCode: string;
  marketplaceEnabled: FeatureFlagValue;
  channels: MarketplaceEligibilityRow[];
  eligibleForPublish: false;
  live: false;
  published: false;
  salesEnabled: false;
  productionApproved: false;
}

export interface CustomsBridgeResult {
  originCountry: string;
  destinationCountry: string;
  customs: CustomsComplianceAssessment;
  sanctions: MarketSanctionsScreen;
  trade: CountryTradeRule;
  customsVerified: false;
  vatVerified: false;
  sanctionsVerified: false;
  chargeable: false;
  liveCustomsApi: false;
  productionApproved: false;
}

export interface ProductAvailabilityInput {
  id?: string;
  countryAvailability?: Record<string, boolean>;
  countryRestrictions?: Record<string, unknown>;
  categoryIds?: string[];
  supplierRegion?: string;
  stockStatus?: string;
  productType?: string;
}

export interface ProductAvailabilityResult {
  available: boolean;
  status: "AVAILABLE" | "BLOCKED" | "REVIEW_REQUIRED" | "MARKET_DISABLED";
  reason: string | null;
}

export interface BuzzardMarketContextValue {
  market: MarketConfig;
  country: string;
  language: string;
  currency: string;
  vat: VatRules;
  shippingRegion: string;
  paymentRegion: string;
  legalRegion: string;
  returnRegion: string;
  supplierRegion: string;
  status: MarketStatus;
  featureFlags: MarketFeatureFlags;
}

export interface MarketEngineAdminRow {
  country: string;
  countryName: string;
  languages: string;
  currency: string;
  vatRate: string;
  shippingRegion: string;
  paymentCapabilities: string;
  marketplaces: string;
  status: MarketStatus;
}
