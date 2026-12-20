import { getMarket } from "./registry";
import { getMarketBloc, isEgyptCountry, isEuCountry, isGccCountry, normalizeCountryCode } from "./regions";
import { marketFail, marketOk } from "./result";
import type { CustomsComplianceAssessment, MarketEngineResult } from "./types";

function classifyPair(origin: string, destination: string): CustomsComplianceAssessment {
  const sameCountry = origin === destination;
  const originEu = isEuCountry(origin);
  const destinationEu = isEuCountry(destination);
  const intraEu = originEu && destinationEu && !sameCountry;
  const thirdCountry = !sameCountry && !intraEu;
  const notes: string[] = [
    "Local classification only. No live customs API is called.",
    "Duty and import VAT stay unset until verified customs data exists.",
  ];

  if (isGccCountry(destination)) {
    notes.push("Destination is a GCC market and is treated as a third country versus the EU.");
  }
  if (isEgyptCountry(destination)) {
    notes.push("Destination is Egypt and is treated as a third country versus the EU.");
  }
  if (getMarketBloc(destination) === "TR") {
    notes.push("Destination is Türkiye and is treated as a third country versus the EU.");
  }

  if (sameCountry || intraEu) {
    return {
      originCountry: origin,
      destinationCountry: destination,
      sameCountry,
      intraEu,
      thirdCountry: false,
      customsRequired: false,
      exportRequired: false,
      importRequired: false,
      documentsRequired: false,
      dutyEstimate: null,
      vatEstimate: null,
      vatVerified: false,
      chargeable: false,
      liveCustomsApi: false,
      customsVerified: false,
      decision: "CUSTOMS_NOT_REQUIRED",
      reason: sameCountry ? "SAME_COUNTRY" : "INTRA_EU",
      complianceNotes: notes,
    };
  }

  return {
    originCountry: origin,
    destinationCountry: destination,
    sameCountry,
    intraEu,
    thirdCountry,
    customsRequired: true,
    exportRequired: true,
    importRequired: true,
    documentsRequired: true,
    dutyEstimate: null,
    vatEstimate: null,
    vatVerified: false,
    chargeable: false,
    liveCustomsApi: false,
    customsVerified: false,
    decision: "CUSTOMS_REVIEW_REQUIRED",
    reason: "THIRD_COUNTRY_PRECHECK",
    complianceNotes: notes,
  };
}

export function assessCustomsAndCompliance(input: {
  originCountry: string;
  destinationCountry: string;
}): MarketEngineResult<CustomsComplianceAssessment> {
  const origin = normalizeCountryCode(input.originCountry);
  const destination = normalizeCountryCode(input.destinationCountry);
  if (!getMarket(origin) || !getMarket(destination)) {
    return marketFail("UNKNOWN_MARKET", "Origin and destination must be configured local markets", {
      originCountry: origin,
      destinationCountry: destination,
      sameCountry: origin === destination,
      intraEu: false,
      thirdCountry: true,
      customsRequired: true,
      exportRequired: true,
      importRequired: true,
      documentsRequired: true,
      dutyEstimate: null,
      vatEstimate: null,
      vatVerified: false,
      chargeable: false,
      liveCustomsApi: false,
      customsVerified: false,
      decision: "CUSTOMS_BLOCKED",
      reason: "UNKNOWN_MARKET",
      complianceNotes: ["Unknown markets stay blocked. No live customs API is called."],
    });
  }
  return marketOk(classifyPair(origin, destination));
}
