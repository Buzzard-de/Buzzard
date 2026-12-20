import { assessCustomsAndCompliance } from "./customs";
import { normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import { screenMarketSanctions } from "./sanctions";
import { getCountryTradeRules } from "./tradeRules";
import type { CustomsBridgeResult, CustomsComplianceAssessment, MarketEngineResult } from "./types";

export function bridgeCustomsAndCompliance(input: {
  originCountry: string;
  destinationCountry: string;
  party?: string;
}): MarketEngineResult<CustomsBridgeResult> {
  const origin = normalizeCountryCode(input.originCountry);
  const destination = normalizeCountryCode(input.destinationCountry);
  const customs = assessCustomsAndCompliance({ originCountry: origin, destinationCountry: destination });
  const sanctions = screenMarketSanctions({
    origin,
    destination,
    countryCode: destination,
    party: input.party,
  });
  const trade = getCountryTradeRules({ originCountry: origin, destinationCountry: destination });

  const payload: CustomsBridgeResult = {
    originCountry: origin,
    destinationCountry: destination,
    customs: customs.data as CustomsComplianceAssessment,
    sanctions: sanctions.data!,
    trade: trade.data!,
    customsVerified: false,
    vatVerified: false,
    sanctionsVerified: false,
    chargeable: false,
    liveCustomsApi: false,
    productionApproved: false,
  };

  if (!customs.ok) {
    return marketFail(customs.code || "CUSTOMS_BLOCKED", customs.error || "CUSTOMS_BLOCKED", payload);
  }
  return marketOk(payload, "CUSTOMS_BRIDGE_UNVERIFIED");
}
