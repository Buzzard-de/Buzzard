import { getMarket, listMarkets } from "./registry";
import { getMarketBloc, normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import type { CountryConfiguration, MarketEngineResult } from "./types";
import { resolveLocalVat } from "./vatCatalog";

const REQUIRED_FIELDS: Array<keyof CountryConfiguration> = [
  "countryCode",
  "countryName",
  "defaultLanguage",
  "currency",
  "timezone",
  "shippingRegion",
  "legalRegion",
];

export function getCountryConfiguration(countryCode: string): MarketEngineResult<CountryConfiguration> {
  const code = normalizeCountryCode(countryCode);
  const market = getMarket(code);
  if (!market) {
    return marketFail("UNKNOWN_MARKET", `No local country configuration for ${code || "(empty)"}`);
  }

  const vat = resolveLocalVat(code);
  const config: CountryConfiguration = {
    countryCode: market.countryCode,
    countryName: market.countryName,
    nativeCountryName: market.nativeCountryName,
    defaultLanguage: market.defaultLanguage,
    supportedLanguages: [...market.supportedLanguages],
    locales: [...market.locales],
    currency: market.currency,
    currencySymbol: market.currencySymbol,
    timezone: market.timezone,
    textDirection: market.textDirection,
    bloc: getMarketBloc(code),
    vatRate: vat.vatRate,
    vatVerified: false,
    chargeable: false,
    shippingRegion: market.shippingRegion,
    legalRegion: market.legalRegion,
    status: market.status,
    complete: false,
    missingFields: [],
  };

  const missingFields: string[] = REQUIRED_FIELDS.filter((field) => {
    const value = config[field];
    return value == null || value === "";
  });
  if (!market.supportedLanguages.length) missingFields.push("supportedLanguages");
  if (!vat.rateKnown && !vat.sourceConflict) missingFields.push("vatRate");
  if (vat.sourceConflict) missingFields.push("vatRateConflict");

  config.missingFields = missingFields;
  config.complete = missingFields.length === 0;
  return marketOk(config, config.complete ? "COUNTRY_CONFIG_COMPLETE" : "COUNTRY_CONFIG_PARTIAL");
}

export function listCountryConfigurations(): MarketEngineResult<CountryConfiguration[]> {
  const rows: CountryConfiguration[] = [];
  for (const market of listMarkets()) {
    const result = getCountryConfiguration(market.countryCode);
    if (!result.ok || !result.data) {
      return marketFail(result.code ?? "UNKNOWN_MARKET", result.error ?? "UNKNOWN_MARKET");
    }
    rows.push(result.data);
  }
  return marketOk(rows);
}
