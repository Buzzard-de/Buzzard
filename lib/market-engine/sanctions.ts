import { createRequire } from "module";
import { normalizeCountryCode } from "./regions";
import { marketOk } from "./result";
import type { MarketEngineResult, MarketSanctionsScreen } from "./types";

const require = createRequire(import.meta.url);

type EsatSanctions = {
  screenSanctions: (input?: Record<string, unknown>) => {
    decision?: string;
    clear?: boolean;
    code?: string;
    hold?: boolean;
  };
};

function loadEsatSanctions(): EsatSanctions | null {
  try {
    return require("../../server/lib/security/esatBeySanctions.js") as EsatSanctions;
  } catch {
    return null;
  }
}

function localFailClosed(input: {
  countryCode?: string;
  destination?: string;
  party?: string;
  name?: string;
}): MarketSanctionsScreen {
  const countryCode = normalizeCountryCode(input.countryCode || input.destination || "") || null;
  const party = String(input.party || input.name || "").trim() || null;
  return {
    countryCode,
    party,
    decision: "UNKNOWN",
    clear: false,
    hold: true,
    sanctionsVerified: false,
    officialListLoaded: false,
    helper: "localFailClosed",
    code: "UNKNOWN_NOT_CLEAR",
    live: false,
    dryRun: true,
    note: "No official sanctions list is loaded. Local market checks cannot produce CLEAR.",
  };
}

function neverClear(
  raw: { decision?: string; clear?: boolean; code?: string },
  input: { countryCode?: string; destination?: string; party?: string; name?: string },
  helper: MarketSanctionsScreen["helper"]
): MarketSanctionsScreen {
  const countryCode = normalizeCountryCode(input.countryCode || input.destination || "") || null;
  const party = String(input.party || input.name || "").trim() || null;
  const listed = String(raw.decision || "").toUpperCase() === "BLOCKED" || raw.code === "LISTED_PARTY";
  return {
    countryCode,
    party,
    decision: listed ? "BLOCKED" : "UNKNOWN",
    clear: false,
    hold: true,
    sanctionsVerified: false,
    officialListLoaded: false,
    helper,
    code: listed ? "LISTED_PARTY" : raw.code && raw.code !== "CLEAR" ? raw.code : "UNKNOWN_NOT_CLEAR",
    live: false,
    dryRun: true,
    note: "Sanctions stay unverified. CLEAR is never returned without an official list.",
  };
}

export function screenMarketSanctions(input: {
  countryCode?: string;
  destination?: string;
  origin?: string;
  party?: string;
  name?: string;
  endUser?: string;
  decision?: string;
  clear?: boolean;
} = {}): MarketEngineResult<MarketSanctionsScreen> {
  const esat = loadEsatSanctions();
  if (!esat) {
    return marketOk(localFailClosed(input), "SANCTIONS_HOLD");
  }

  const raw = esat.screenSanctions({
    ...input,
    destination: input.destination || input.countryCode,
    party: input.party || input.name || input.endUser,
  });
  return marketOk(neverClear(raw, input, "esatBeySanctions"), "SANCTIONS_HOLD");
}

export function assertMarketSanctionsNotClear(
  result: MarketEngineResult<MarketSanctionsScreen>
): MarketEngineResult<MarketSanctionsScreen> {
  if (!result.data || result.data.clear !== false || String(result.data.decision) === "CLEAR") {
    return marketOk(localFailClosed({}), "SANCTIONS_HOLD");
  }
  return result;
}
