import { getMarket } from "./registry";
import { getMarketBloc, isEuCountry, normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import { screenMarketSanctions } from "./sanctions";
import type { CountryTradeRule, MarketEngineResult } from "./types";
import { resolveLocalVat } from "./vatCatalog";

export function getCountryTradeRules(input: {
  originCountry?: string;
  destinationCountry: string;
}): MarketEngineResult<CountryTradeRule> {
  const origin = normalizeCountryCode(input.originCountry || "DE");
  const destination = normalizeCountryCode(input.destinationCountry);
  if (!getMarket(origin) || !getMarket(destination)) {
    return marketFail("UNKNOWN_MARKET", "Origin and destination must be configured local markets", {
      originCountry: origin,
      destinationCountry: destination,
      originBloc: getMarketBloc(origin),
      destinationBloc: getMarketBloc(destination),
      intraEu: false,
      thirdCountry: true,
      customsRequired: true,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      vatSourceConflict: false,
      sanctionsClear: false,
      sanctionsHold: true,
      commercialTradeAllowed: false,
      salesEnabled: false,
      productionApproved: false,
      productionApproval: "WITHHELD",
      decision: "TRADE_BLOCKED",
      reason: "UNKNOWN_MARKET",
      notes: ["Unknown markets stay blocked. Production approval stays withheld."],
    });
  }

  const vat = resolveLocalVat(destination);
  const sanctions = screenMarketSanctions({ origin, destination, countryCode: destination });
  const sameCountry = origin === destination;
  const intraEu = isEuCountry(origin) && isEuCountry(destination) && !sameCountry;
  const thirdCountry = !sameCountry && !intraEu;
  const customsRequired = !(sameCountry || intraEu);
  const notes = [
    "Local trade classification only.",
    "VAT stays unverified and non-chargeable.",
    "Sanctions never return CLEAR without an official list.",
    "Sales stay closed. Production approval stays withheld.",
  ];
  if (vat.sourceConflict) {
    notes.push("Local VAT sources conflict. No winner is selected.");
  }

  const blocked = vat.sourceConflict;
  return marketOk({
    originCountry: origin,
    destinationCountry: destination,
    originBloc: getMarketBloc(origin),
    destinationBloc: getMarketBloc(destination),
    intraEu,
    thirdCountry,
    customsRequired,
    vatRate: vat.vatRate,
    vatVerified: false,
    chargeable: false,
    vatSourceConflict: vat.sourceConflict,
    sanctionsClear: false,
    sanctionsHold: true,
    commercialTradeAllowed: false,
    salesEnabled: false,
    productionApproved: false,
    productionApproval: "WITHHELD",
    decision: blocked ? "TRADE_BLOCKED" : "TRADE_REVIEW_REQUIRED",
    reason: vat.sourceConflict
      ? "VAT_SOURCE_CONFLICT"
      : sanctions.data?.code || (customsRequired ? "THIRD_COUNTRY_PRECHECK" : intraEu ? "INTRA_EU" : "SAME_COUNTRY"),
    notes,
  });
}
