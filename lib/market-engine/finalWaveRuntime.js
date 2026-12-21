/**
 * CommonJS runtime for the final-wave markets HTTP plugin.
 * Reads local JSON snapshots only. Never marks VAT, customs, or sanctions verified.
 */
const fs = module.require("fs");
const path = module.require("path");
const { envelope, fail } = module.require("../../server/lib/finalWave/envelope");
const { openIsolatedStore } = module.require("../../server/lib/finalWave/isolatedStore");
const { assertIsolatedPath } = module.require("../../server/lib/finalWave/pathGuard");

const ROOT = path.resolve(__dirname, "..", "..");
const countries = JSON.parse(fs.readFileSync(path.join(ROOT, "data/global/global_countries_35.json"), "utf8"));
const overlay = JSON.parse(fs.readFileSync(path.join(ROOT, "data/global/market_country_overlay.json"), "utf8"));
const extensions = JSON.parse(fs.readFileSync(path.join(ROOT, "data/global/market_engine_extensions.json"), "utf8"));
const standardVat = JSON.parse(fs.readFileSync(path.join(ROOT, "data/standard-vat.json"), "utf8"));

const EU27 = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
];
const GCC = ["SA", "AE", "QA", "KW", "BH", "OM"];
const EU_SET = new Set(EU27);
const GCC_SET = new Set(GCC);
const COUNTRY_BY_CODE = new Map(countries.map((row) => [row.countryCode, row]));

const CHANNEL_MARKETS = {
  amazon: { name: "Amazon", markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES", "SA", "AE", "EG"] },
  ebay: { name: "eBay", markets: ["DE", "FR", "PL", "CZ", "AT", "NL", "BE", "IT", "ES", "TR"] },
  kaufland: { name: "Kaufland", markets: ["DE", "CZ", "SK", "PL", "AT"] },
  allegro: { name: "Allegro", markets: ["PL", "CZ", "SK", "HU"] },
  bol: { name: "bol.com", markets: ["NL", "BE"] },
  cdiscount: { name: "Cdiscount", markets: ["FR"] },
  otto: { name: "OTTO", markets: ["DE"] },
  emag: { name: "eMAG", markets: ["RO", "HU", "BG"] },
  skroutz: { name: "Skroutz", markets: ["GR"] },
};

const CURRENCY_DECIMALS = { HUF: 0, ISK: 0, KWD: 3, BHD: 3, OMR: 3 };
const DEFAULT_STORE = "/tmp/buzzard-final-c293/isolated-db/g07-market-final.sqlite";

function normalize(code) {
  return String(code || "").trim().toUpperCase();
}

function blocOf(code) {
  if (EU_SET.has(code)) return "EU27";
  if (GCC_SET.has(code)) return "GCC";
  if (code === "EG") return "EGYPT";
  if (code === "TR") return "TR";
  return "OTHER";
}

function finiteRate(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function resolveVat(countryCode) {
  const code = normalize(countryCode);
  const overlayRow = overlay[code];
  const overlayRate = overlayRow ? finiteRate(overlayRow.taxRate) : null;
  const standardKey = code === "GR" ? "EL" : code;
  const standardPercent = finiteRate(standardVat[standardKey]);
  const standardVatRate = standardPercent == null ? null : standardPercent / 100;
  const sourceConflict =
    overlayRate != null && standardVatRate != null && Math.abs(overlayRate - standardVatRate) >= 1e-9;

  let vatRate = overlayRate;
  let source = "NONE";
  if (overlayRate != null && standardVatRate != null && !sourceConflict) {
    vatRate = overlayRate;
    source = "LOCAL_OVERLAY_AND_STANDARD_VAT";
  } else if (overlayRate != null && standardVatRate != null && sourceConflict) {
    vatRate = null;
    source = "LOCAL_SOURCE_CONFLICT";
  } else if (overlayRate != null) {
    vatRate = overlayRate;
    source = "LOCAL_MARKET_OVERLAY";
  } else if (standardVatRate != null) {
    vatRate = standardVatRate;
    source = "LOCAL_STANDARD_VAT";
  }

  return {
    countryCode: code,
    vatRate,
    overlayRate,
    standardVatRate,
    vatVerified: false,
    chargeable: false,
    rateKnown: vatRate != null,
    sourceConflict,
    source,
    taxModel: overlayRow?.taxModel ?? "VAT",
    officialSource: false,
    productionApproved: false,
  };
}

function getCountry(code) {
  return COUNTRY_BY_CODE.get(normalize(code));
}

function countryConfiguration(countryCode) {
  const country = getCountry(countryCode);
  if (!country) {
    return fail("UNKNOWN_MARKET", { error: `No local country configuration for ${normalize(countryCode) || "(empty)"}` });
  }
  const vat = resolveVat(country.countryCode);
  const missingFields = [];
  if (!country.countryName) missingFields.push("countryName");
  if (!country.currency) missingFields.push("currency");
  if (!vat.rateKnown && !vat.sourceConflict) missingFields.push("vatRate");
  if (vat.sourceConflict) missingFields.push("vatRateConflict");
  return envelope(true, {
    code: missingFields.length ? "COUNTRY_CONFIG_PARTIAL" : "COUNTRY_CONFIG_COMPLETE",
    data: {
      countryCode: country.countryCode,
      countryName: country.countryName,
      nativeCountryName: country.nativeCountryName,
      defaultLanguage: country.defaultLanguage,
      supportedLanguages: country.supportedLanguages,
      currency: country.currency,
      currencySymbol: country.currencySymbol,
      timezone: country.timezone,
      textDirection: country.textDirection === "rtl" ? "rtl" : "ltr",
      bloc: blocOf(country.countryCode),
      vatRate: vat.vatRate,
      vatVerified: false,
      chargeable: false,
      shippingRegion: extensions.shippingRegions[country.countryCode] || "EU_CENTRAL",
      legalRegion: extensions.legalRegions[country.countryCode] || `EU_${country.countryCode}`,
      complete: missingFields.length === 0,
      missingFields,
    },
  });
}

function loadEsat() {
  try {
    return module.require("../../server/lib/security/esatBeySanctions");
  } catch {
    return null;
  }
}

function screenSanctions(input = {}) {
  const esat = loadEsat();
  const countryCode = normalize(input.countryCode || input.destination || "") || null;
  const party = String(input.party || input.name || input.endUser || "").trim() || null;
  let helper = "localFailClosed";
  let listed = false;
  let code = "UNKNOWN_NOT_CLEAR";
  if (esat && typeof esat.screenSanctions === "function") {
    helper = "esatBeySanctions";
    const raw = esat.screenSanctions({
      ...input,
      destination: input.destination || input.countryCode,
      party: party,
    });
    listed = String(raw.decision || "").toUpperCase() === "BLOCKED" || raw.code === "LISTED_PARTY";
    if (raw.code && raw.code !== "CLEAR") code = raw.code;
  }
  return envelope(true, {
    code: "SANCTIONS_HOLD",
    data: {
      countryCode,
      party,
      decision: listed ? "BLOCKED" : "UNKNOWN",
      clear: false,
      hold: true,
      sanctionsVerified: false,
      officialListLoaded: false,
      helper,
      code: listed ? "LISTED_PARTY" : code,
      live: false,
      dryRun: true,
      note: "Sanctions stay unverified. CLEAR is never returned without an official list.",
    },
  });
}

function assessCustoms(originCountry, destinationCountry) {
  const origin = normalize(originCountry);
  const destination = normalize(destinationCountry);
  if (!getCountry(origin) || !getCountry(destination)) {
    return fail("UNKNOWN_MARKET", {
      error: "Origin and destination must be configured local markets",
      data: {
        originCountry: origin,
        destinationCountry: destination,
        decision: "CUSTOMS_BLOCKED",
        customsVerified: false,
        vatVerified: false,
        chargeable: false,
        liveCustomsApi: false,
        dutyEstimate: null,
        vatEstimate: null,
      },
    });
  }
  const sameCountry = origin === destination;
  const intraEu = EU_SET.has(origin) && EU_SET.has(destination) && !sameCountry;
  const thirdCountry = !sameCountry && !intraEu;
  return envelope(true, {
    data: {
      originCountry: origin,
      destinationCountry: destination,
      sameCountry,
      intraEu,
      thirdCountry,
      customsRequired: thirdCountry,
      exportRequired: thirdCountry,
      importRequired: thirdCountry,
      documentsRequired: thirdCountry,
      dutyEstimate: null,
      vatEstimate: null,
      vatVerified: false,
      chargeable: false,
      liveCustomsApi: false,
      customsVerified: false,
      decision: thirdCountry ? "CUSTOMS_REVIEW_REQUIRED" : "CUSTOMS_NOT_REQUIRED",
      reason: sameCountry ? "SAME_COUNTRY" : intraEu ? "INTRA_EU" : "THIRD_COUNTRY_PRECHECK",
    },
  });
}

function tradeRules(originCountry, destinationCountry) {
  const origin = normalize(originCountry || "DE");
  const destination = normalize(destinationCountry);
  if (!getCountry(origin) || !getCountry(destination)) {
    return fail("UNKNOWN_MARKET", {
      error: "Origin and destination must be configured local markets",
      data: {
        originCountry: origin,
        destinationCountry: destination,
        decision: "TRADE_BLOCKED",
        vatVerified: false,
        chargeable: false,
        sanctionsClear: false,
        productionApproval: "WITHHELD",
        commercialTradeAllowed: false,
      },
    });
  }
  const vat = resolveVat(destination);
  const sameCountry = origin === destination;
  const intraEu = EU_SET.has(origin) && EU_SET.has(destination) && !sameCountry;
  const thirdCountry = !sameCountry && !intraEu;
  return envelope(true, {
    data: {
      originCountry: origin,
      destinationCountry: destination,
      originBloc: blocOf(origin),
      destinationBloc: blocOf(destination),
      intraEu,
      thirdCountry,
      customsRequired: thirdCountry,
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
      decision: vat.sourceConflict ? "TRADE_BLOCKED" : "TRADE_REVIEW_REQUIRED",
      reason: vat.sourceConflict ? "VAT_SOURCE_CONFLICT" : thirdCountry ? "THIRD_COUNTRY_PRECHECK" : intraEu ? "INTRA_EU" : "SAME_COUNTRY",
    },
  });
}

function marketplaceEligibility(countryCode) {
  const country = getCountry(countryCode);
  if (!country) return fail("UNKNOWN_MARKET", { error: `No local marketplace eligibility for ${normalize(countryCode)}` });
  const flags = { ...(extensions.defaultFeatureFlags || {}), ...((extensions.featureFlags || {})[country.countryCode] || {}) };
  const listed = new Set(((extensions.marketplaces || {})[country.countryCode] || []).map((row) => row.id));
  const vat = resolveVat(country.countryCode);
  const channels = Object.entries(CHANNEL_MARKETS).map(([channel, meta]) => {
    const marketSupported = meta.markets.includes(country.countryCode);
    const reasons = [];
    if (!marketSupported) reasons.push("MARKET_NOT_SUPPORTED_BY_CHANNEL");
    if (flags.marketplaceEnabled === false) reasons.push("MARKETPLACE_FLAG_DISABLED");
    if (vat.sourceConflict) reasons.push("VAT_SOURCE_CONFLICT");
    reasons.push("SALES_CLOSED", "EXTERNAL ACCESS REQUIRED", "PRODUCTION_APPROVAL_WITHHELD");
    return {
      channel,
      name: meta.name,
      listedLocally: listed.has(channel),
      marketSupported,
      marketplaceEnabled: flags.marketplaceEnabled,
      eligibleForSandbox: marketSupported && flags.marketplaceEnabled !== false && !vat.sourceConflict,
      eligibleForPublish: false,
      live: false,
      published: false,
      accessStatus: "EXTERNAL ACCESS REQUIRED",
      reasons,
    };
  });
  return envelope(true, {
    data: {
      countryCode: country.countryCode,
      marketplaceEnabled: flags.marketplaceEnabled,
      channels,
      eligibleForPublish: false,
      live: false,
      published: false,
      salesEnabled: false,
      productionApproved: false,
    },
  });
}

function shippingRule(countryCode, sellerCountry = "DE") {
  const country = getCountry(countryCode);
  if (!country) return fail("UNKNOWN_MARKET", { error: `No local shipping rule for ${normalize(countryCode)}` });
  const seller = normalize(sellerCountry);
  const code = country.countryCode;
  return envelope(true, {
    data: {
      countryCode: code,
      region: extensions.shippingRegions[code] || "EU_CENTRAL",
      capabilities: [...(extensions.shippingCapabilities || [])],
      deliveryWindow: overlay[code]?.deliveryDays ?? null,
      customsRequiredFromDefaultSeller: !(seller === code || (EU_SET.has(seller) && EU_SET.has(code))),
      estimateOnly: true,
      labelPurchased: false,
      live: false,
    },
  });
}

function currencyProfile(countryCode) {
  const country = getCountry(countryCode);
  if (!country) return fail("UNKNOWN_MARKET", { error: `No local currency profile for ${normalize(countryCode)}` });
  return envelope(true, {
    data: {
      countryCode: country.countryCode,
      currency: country.currency,
      symbol: country.currencySymbol,
      decimalDigits: CURRENCY_DECIMALS[country.currency] ?? 2,
      locale: country.locale,
    },
  });
}

function convertCurrency(amount, fromCurrency, toCurrency) {
  const from = String(fromCurrency || "").toUpperCase();
  const to = String(toCurrency || "").toUpperCase();
  if (!from || !to) return fail("CURRENCY_REQUIRED", { error: "Both source and target currency are required" });
  if (from === to) return envelope(true, { data: { amount, currency: to, converted: false } });
  return fail("EXTERNAL ACCESS REQUIRED", {
    error: "Live FX is not available; market engine does not invent exchange rates",
    data: { amount, currency: from, converted: false },
  });
}

function coverage() {
  const vatRows = countries.map((row) => resolveVat(row.countryCode));
  return envelope(true, {
    vatVerified: false,
    chargeable: false,
    customsVerified: false,
    sanctionsVerified: false,
    productionApproved: false,
    data: {
      registryCount: countries.length,
      eu27: EU27.filter((code) => COUNTRY_BY_CODE.has(code)).length,
      gcc: GCC.filter((code) => COUNTRY_BY_CODE.has(code)).length,
      egypt: COUNTRY_BY_CODE.has("EG") ? 1 : 0,
      configured: countries.length,
      vatVerifiedCount: vatRows.filter((row) => row.vatVerified).length,
      chargeableCount: vatRows.filter((row) => row.chargeable).length,
      markets: countries.map((row) => ({
        countryCode: row.countryCode,
        currency: row.currency,
        bloc: blocOf(row.countryCode),
        vatRate: resolveVat(row.countryCode).vatRate,
        vatVerified: false,
        chargeable: false,
      })),
      live: false,
    },
  });
}

function marketDetail(countryCode) {
  const config = countryConfiguration(countryCode);
  if (!config.ok) return config;
  const code = config.data.countryCode;
  return envelope(true, {
    vatVerified: false,
    chargeable: false,
    data: {
      countryCode: code,
      vatVerified: false,
      chargeable: false,
      customsVerified: false,
      sanctionsVerified: false,
      productionApproved: false,
      configuration: config.data,
      vat: resolveVat(code),
      currency: currencyProfile(code).data,
      shipping: shippingRule(code).data,
      trade: tradeRules("DE", code).data,
      marketplaceEligibility: marketplaceEligibility(code).data,
      sanctions: screenSanctions({ countryCode: code }).data,
    },
  });
}

function refuseProtectedPath(filePath) {
  try {
    assertIsolatedPath(filePath);
    return envelope(true, { data: { path: filePath, refused: false, opened: false } });
  } catch (error) {
    return fail(error.code || "PROTECTED_PATH_REFUSED", {
      error: error.message,
      data: { path: filePath, refused: true, opened: false },
    });
  }
}

function persistCoverage(filePath = DEFAULT_STORE) {
  const refusal = refuseProtectedPath(filePath);
  if (!refusal.ok) return refusal;
  const snap = coverage();
  const db = openIsolatedStore(filePath);
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS market_coverage (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        registry_count INTEGER NOT NULL,
        vat_verified_count INTEGER NOT NULL,
        live INTEGER NOT NULL,
        recorded_at TEXT NOT NULL
      )
    `);
    db.prepare(
      `INSERT INTO market_coverage (id, registry_count, vat_verified_count, live, recorded_at)
       VALUES (1, ?, 0, 0, ?)
       ON CONFLICT(id) DO UPDATE SET registry_count = excluded.registry_count, vat_verified_count = 0, live = 0, recorded_at = excluded.recorded_at`
    ).run(snap.data.registryCount, new Date().toISOString());
  } finally {
    db.close();
  }
  return envelope(true, { data: { path: filePath, stored: true, vatVerifiedCount: 0, live: false } });
}

function bridgeCustoms(input = {}) {
  const customs = assessCustoms(input.originCountry || "DE", input.destinationCountry);
  const sanctions = screenSanctions({
    origin: input.originCountry || "DE",
    destination: input.destinationCountry,
    countryCode: input.destinationCountry,
    party: input.party,
  });
  const trade = tradeRules(input.originCountry || "DE", input.destinationCountry);
  const payload = {
    originCountry: normalize(input.originCountry || "DE"),
    destinationCountry: normalize(input.destinationCountry),
    customs: customs.data,
    sanctions: sanctions.data,
    trade: trade.data,
    customsVerified: false,
    vatVerified: false,
    sanctionsVerified: false,
    chargeable: false,
    liveCustomsApi: false,
    productionApproved: false,
  };
  if (!customs.ok) return fail(customs.code || "CUSTOMS_BLOCKED", { error: customs.error, data: payload });
  return envelope(true, { code: "CUSTOMS_BRIDGE_UNVERIFIED", data: payload });
}

module.exports = {
  coverage,
  marketDetail,
  countryConfiguration,
  resolveVat,
  shippingRule,
  currencyProfile,
  convertCurrency,
  assessCustoms,
  bridgeCustoms,
  screenSanctions,
  tradeRules,
  marketplaceEligibility,
  persistCoverage,
  refuseProtectedPath,
  DEFAULT_STORE,
};
