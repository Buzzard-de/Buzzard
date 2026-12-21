"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// lib/pricing-engine/finalWaveRuntime.ts
var finalWaveRuntime_exports = {};
__export(finalWaveRuntime_exports, {
  handleFinalWavePricingQuote: () => handleFinalWavePricingQuote,
  handleFinalWavePricingSnapshot: () => handleFinalWavePricingSnapshot
});
module.exports = __toCommonJS(finalWaveRuntime_exports);

// data/global/global_countries_35.json
var global_countries_35_default = [
  { countryCode: "AT", countryName: "Austria", nativeCountryName: "\xD6sterreich", defaultLanguage: "de", supportedLanguages: ["de"], currency: "EUR", currencySymbol: "\u20AC", locale: "de-AT", timezone: "Europe/Vienna", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "de-AT", phoneCountryCode: "+43", marketId: "at", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "AT_VAT", seoLocale: "de-AT", fallbackLanguage: "de", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "de", locale: "de-AT", nativeName: "Deutsch", isDefault: true }] },
  { countryCode: "BE", countryName: "Belgium", nativeCountryName: "Belgi\xEB", defaultLanguage: "nl", supportedLanguages: ["nl", "fr", "de"], currency: "EUR", currencySymbol: "\u20AC", locale: "nl-BE", timezone: "Europe/Brussels", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "nl-BE", phoneCountryCode: "+32", marketId: "be", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "BE_VAT", seoLocale: "nl-BE", fallbackLanguage: "nl", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "nl", locale: "nl-BE", nativeName: "Nederlands", isDefault: true }, { languageCode: "fr", locale: "fr-BE", nativeName: "Fran\xE7ais" }, { languageCode: "de", locale: "de-BE", nativeName: "Deutsch" }] },
  { countryCode: "BG", countryName: "Bulgaria", nativeCountryName: "\u0411\u044A\u043B\u0433\u0430\u0440\u0438\u044F", defaultLanguage: "bg", supportedLanguages: ["bg"], currency: "EUR", currencySymbol: "\u20AC", locale: "bg-BG", timezone: "Europe/Sofia", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "bg-BG", phoneCountryCode: "+359", marketId: "bg", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "BG_VAT", seoLocale: "bg-BG", fallbackLanguage: "bg", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "bg", locale: "bg-BG", nativeName: "\u0411\u044A\u043B\u0433\u0430\u0440\u0441\u043A\u0438", isDefault: true }] },
  { countryCode: "HR", countryName: "Croatia", nativeCountryName: "Hrvatska", defaultLanguage: "hr", supportedLanguages: ["hr"], currency: "EUR", currencySymbol: "\u20AC", locale: "hr-HR", timezone: "Europe/Zagreb", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "hr-HR", phoneCountryCode: "+385", marketId: "hr", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "HR_VAT", seoLocale: "hr-HR", fallbackLanguage: "hr", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "hr", locale: "hr-HR", nativeName: "Hrvatski", isDefault: true }] },
  { countryCode: "CY", countryName: "Cyprus", nativeCountryName: "\u039A\u03CD\u03C0\u03C1\u03BF\u03C2", defaultLanguage: "el", supportedLanguages: ["el", "tr"], currency: "EUR", currencySymbol: "\u20AC", locale: "el-CY", timezone: "Asia/Nicosia", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "el-CY", phoneCountryCode: "+357", marketId: "cy", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "CY_VAT", seoLocale: "el-CY", fallbackLanguage: "el", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "el", locale: "el-CY", nativeName: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC", isDefault: true }, { languageCode: "tr", locale: "tr-CY", nativeName: "T\xFCrk\xE7e" }] },
  { countryCode: "CZ", countryName: "Czechia", nativeCountryName: "\u010Cesko", defaultLanguage: "cs", supportedLanguages: ["cs"], currency: "CZK", currencySymbol: "K\u010D", locale: "cs-CZ", timezone: "Europe/Prague", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "cs-CZ", phoneCountryCode: "+420", marketId: "cz", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "CZ_VAT", seoLocale: "cs-CZ", fallbackLanguage: "cs", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "cs", locale: "cs-CZ", nativeName: "\u010Ce\u0161tina", isDefault: true }] },
  { countryCode: "DK", countryName: "Denmark", nativeCountryName: "Danmark", defaultLanguage: "da", supportedLanguages: ["da"], currency: "DKK", currencySymbol: "kr", locale: "da-DK", timezone: "Europe/Copenhagen", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "da-DK", phoneCountryCode: "+45", marketId: "dk", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "DK_VAT", seoLocale: "da-DK", fallbackLanguage: "da", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "da", locale: "da-DK", nativeName: "Dansk", isDefault: true }] },
  { countryCode: "EE", countryName: "Estonia", nativeCountryName: "Eesti", defaultLanguage: "et", supportedLanguages: ["et"], currency: "EUR", currencySymbol: "\u20AC", locale: "et-EE", timezone: "Europe/Tallinn", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "et-EE", phoneCountryCode: "+372", marketId: "ee", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "EE_VAT", seoLocale: "et-EE", fallbackLanguage: "et", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "et", locale: "et-EE", nativeName: "Eesti", isDefault: true }] },
  { countryCode: "FI", countryName: "Finland", nativeCountryName: "Suomi", defaultLanguage: "fi", supportedLanguages: ["fi"], currency: "EUR", currencySymbol: "\u20AC", locale: "fi-FI", timezone: "Europe/Helsinki", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "fi-FI", phoneCountryCode: "+358", marketId: "fi", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "FI_VAT", seoLocale: "fi-FI", fallbackLanguage: "fi", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "fi", locale: "fi-FI", nativeName: "Suomi", isDefault: true }] },
  { countryCode: "FR", countryName: "France", nativeCountryName: "France", defaultLanguage: "fr", supportedLanguages: ["fr"], currency: "EUR", currencySymbol: "\u20AC", locale: "fr-FR", timezone: "Europe/Paris", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "fr-FR", phoneCountryCode: "+33", marketId: "fr", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "FR_VAT", seoLocale: "fr-FR", fallbackLanguage: "fr", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "fr", locale: "fr-FR", nativeName: "Fran\xE7ais", isDefault: true }] },
  { countryCode: "DE", countryName: "Germany", nativeCountryName: "Deutschland", defaultLanguage: "de", supportedLanguages: ["de", "en", "tr", "ar"], currency: "EUR", currencySymbol: "\u20AC", locale: "de-DE", timezone: "Europe/Berlin", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "de-DE", phoneCountryCode: "+49", marketId: "de", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "DE_VAT", seoLocale: "de-DE", fallbackLanguage: "de", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "de", locale: "de-DE", nativeName: "Deutsch", isDefault: true }, { languageCode: "en", locale: "en-DE", nativeName: "English", uiExtension: true }, { languageCode: "tr", locale: "tr-DE", nativeName: "T\xFCrk\xE7e", uiExtension: true }, { languageCode: "ar", locale: "ar-DE", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", uiExtension: true }] },
  { countryCode: "GR", countryName: "Greece", nativeCountryName: "\u0395\u03BB\u03BB\u03AC\u03B4\u03B1", defaultLanguage: "el", supportedLanguages: ["el"], currency: "EUR", currencySymbol: "\u20AC", locale: "el-GR", timezone: "Europe/Athens", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "el-GR", phoneCountryCode: "+30", marketId: "gr", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "GR_VAT", seoLocale: "el-GR", fallbackLanguage: "el", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "el", locale: "el-GR", nativeName: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC", isDefault: true }] },
  { countryCode: "HU", countryName: "Hungary", nativeCountryName: "Magyarorsz\xE1g", defaultLanguage: "hu", supportedLanguages: ["hu"], currency: "HUF", currencySymbol: "Ft", locale: "hu-HU", timezone: "Europe/Budapest", measurementSystem: "metric", dateFormat: "YYYY.MM.DD", numberFormat: "hu-HU", phoneCountryCode: "+36", marketId: "hu", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "HU_VAT", seoLocale: "hu-HU", fallbackLanguage: "hu", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "hu", locale: "hu-HU", nativeName: "Magyar", isDefault: true }] },
  { countryCode: "IE", countryName: "Ireland", nativeCountryName: "Ireland", defaultLanguage: "en", supportedLanguages: ["en", "ga"], currency: "EUR", currencySymbol: "\u20AC", locale: "en-IE", timezone: "Europe/Dublin", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "en-IE", phoneCountryCode: "+353", marketId: "ie", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "IE_VAT", seoLocale: "en-IE", fallbackLanguage: "en", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "en", locale: "en-IE", nativeName: "English", isDefault: true }, { languageCode: "ga", locale: "ga-IE", nativeName: "Gaeilge" }] },
  { countryCode: "IT", countryName: "Italy", nativeCountryName: "Italia", defaultLanguage: "it", supportedLanguages: ["it"], currency: "EUR", currencySymbol: "\u20AC", locale: "it-IT", timezone: "Europe/Rome", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "it-IT", phoneCountryCode: "+39", marketId: "it", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "IT_VAT", seoLocale: "it-IT", fallbackLanguage: "it", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "it", locale: "it-IT", nativeName: "Italiano", isDefault: true }] },
  { countryCode: "LV", countryName: "Latvia", nativeCountryName: "Latvija", defaultLanguage: "lv", supportedLanguages: ["lv"], currency: "EUR", currencySymbol: "\u20AC", locale: "lv-LV", timezone: "Europe/Riga", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "lv-LV", phoneCountryCode: "+371", marketId: "lv", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "LV_VAT", seoLocale: "lv-LV", fallbackLanguage: "lv", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "lv", locale: "lv-LV", nativeName: "Latvie\u0161u", isDefault: true }] },
  { countryCode: "LT", countryName: "Lithuania", nativeCountryName: "Lietuva", defaultLanguage: "lt", supportedLanguages: ["lt"], currency: "EUR", currencySymbol: "\u20AC", locale: "lt-LT", timezone: "Europe/Vilnius", measurementSystem: "metric", dateFormat: "YYYY-MM-DD", numberFormat: "lt-LT", phoneCountryCode: "+370", marketId: "lt", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "LT_VAT", seoLocale: "lt-LT", fallbackLanguage: "lt", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "lt", locale: "lt-LT", nativeName: "Lietuvi\u0173", isDefault: true }] },
  { countryCode: "LU", countryName: "Luxembourg", nativeCountryName: "L\xEBtzebuerg", defaultLanguage: "lb", supportedLanguages: ["lb", "fr", "de"], currency: "EUR", currencySymbol: "\u20AC", locale: "lb-LU", timezone: "Europe/Luxembourg", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "lb-LU", phoneCountryCode: "+352", marketId: "lu", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "LU_VAT", seoLocale: "lb-LU", fallbackLanguage: "lb", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "lb", locale: "lb-LU", nativeName: "L\xEBtzebuergesch", isDefault: true }, { languageCode: "fr", locale: "fr-LU", nativeName: "Fran\xE7ais" }, { languageCode: "de", locale: "de-LU", nativeName: "Deutsch" }] },
  { countryCode: "MT", countryName: "Malta", nativeCountryName: "Malta", defaultLanguage: "mt", supportedLanguages: ["mt", "en"], currency: "EUR", currencySymbol: "\u20AC", locale: "mt-MT", timezone: "Europe/Malta", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "mt-MT", phoneCountryCode: "+356", marketId: "mt", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "MT_VAT", seoLocale: "mt-MT", fallbackLanguage: "mt", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "mt", locale: "mt-MT", nativeName: "Malti", isDefault: true }, { languageCode: "en", locale: "en-MT", nativeName: "English" }] },
  { countryCode: "NL", countryName: "Netherlands", nativeCountryName: "Nederland", defaultLanguage: "nl", supportedLanguages: ["nl"], currency: "EUR", currencySymbol: "\u20AC", locale: "nl-NL", timezone: "Europe/Amsterdam", measurementSystem: "metric", dateFormat: "DD-MM-YYYY", numberFormat: "nl-NL", phoneCountryCode: "+31", marketId: "nl", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "NL_VAT", seoLocale: "nl-NL", fallbackLanguage: "nl", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "nl", locale: "nl-NL", nativeName: "Nederlands", isDefault: true }] },
  { countryCode: "PL", countryName: "Poland", nativeCountryName: "Polska", defaultLanguage: "pl", supportedLanguages: ["pl"], currency: "PLN", currencySymbol: "z\u0142", locale: "pl-PL", timezone: "Europe/Warsaw", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "pl-PL", phoneCountryCode: "+48", marketId: "pl", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "PL_VAT", seoLocale: "pl-PL", fallbackLanguage: "pl", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "pl", locale: "pl-PL", nativeName: "Polski", isDefault: true }] },
  { countryCode: "PT", countryName: "Portugal", nativeCountryName: "Portugal", defaultLanguage: "pt", supportedLanguages: ["pt"], currency: "EUR", currencySymbol: "\u20AC", locale: "pt-PT", timezone: "Europe/Lisbon", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "pt-PT", phoneCountryCode: "+351", marketId: "pt", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "PT_VAT", seoLocale: "pt-PT", fallbackLanguage: "pt", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "pt", locale: "pt-PT", nativeName: "Portugu\xEAs", isDefault: true }] },
  { countryCode: "RO", countryName: "Romania", nativeCountryName: "Rom\xE2nia", defaultLanguage: "ro", supportedLanguages: ["ro"], currency: "RON", currencySymbol: "lei", locale: "ro-RO", timezone: "Europe/Bucharest", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "ro-RO", phoneCountryCode: "+40", marketId: "ro", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "RO_VAT", seoLocale: "ro-RO", fallbackLanguage: "ro", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ro", locale: "ro-RO", nativeName: "Rom\xE2n\u0103", isDefault: true }] },
  { countryCode: "SK", countryName: "Slovakia", nativeCountryName: "Slovensko", defaultLanguage: "sk", supportedLanguages: ["sk"], currency: "EUR", currencySymbol: "\u20AC", locale: "sk-SK", timezone: "Europe/Bratislava", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "sk-SK", phoneCountryCode: "+421", marketId: "sk", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "SK_VAT", seoLocale: "sk-SK", fallbackLanguage: "sk", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "sk", locale: "sk-SK", nativeName: "Sloven\u010Dina", isDefault: true }] },
  { countryCode: "SI", countryName: "Slovenia", nativeCountryName: "Slovenija", defaultLanguage: "sl", supportedLanguages: ["sl"], currency: "EUR", currencySymbol: "\u20AC", locale: "sl-SI", timezone: "Europe/Ljubljana", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "sl-SI", phoneCountryCode: "+386", marketId: "si", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "SI_VAT", seoLocale: "sl-SI", fallbackLanguage: "sl", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "sl", locale: "sl-SI", nativeName: "Sloven\u0161\u010Dina", isDefault: true }] },
  { countryCode: "ES", countryName: "Spain", nativeCountryName: "Espa\xF1a", defaultLanguage: "es", supportedLanguages: ["es", "ca", "eu", "gl"], currency: "EUR", currencySymbol: "\u20AC", locale: "es-ES", timezone: "Europe/Madrid", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "es-ES", phoneCountryCode: "+34", marketId: "es", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "ES_VAT", seoLocale: "es-ES", fallbackLanguage: "es", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "es", locale: "es-ES", nativeName: "Espa\xF1ol", isDefault: true }, { languageCode: "ca", locale: "ca-ES", nativeName: "Catal\xE0" }, { languageCode: "eu", locale: "eu-ES", nativeName: "Euskara" }, { languageCode: "gl", locale: "gl-ES", nativeName: "Galego" }] },
  { countryCode: "SE", countryName: "Sweden", nativeCountryName: "Sverige", defaultLanguage: "sv", supportedLanguages: ["sv"], currency: "SEK", currencySymbol: "kr", locale: "sv-SE", timezone: "Europe/Stockholm", measurementSystem: "metric", dateFormat: "YYYY-MM-DD", numberFormat: "sv-SE", phoneCountryCode: "+46", marketId: "se", catalogEnabled: true, searchEnabled: true, shippingRegion: "EU", taxConfigurationKey: "SE_VAT", seoLocale: "sv-SE", fallbackLanguage: "sv", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "sv", locale: "sv-SE", nativeName: "Svenska", isDefault: true }] },
  { countryCode: "TR", countryName: "T\xFCrkiye", nativeCountryName: "T\xFCrkiye", defaultLanguage: "tr", supportedLanguages: ["tr"], currency: "TRY", currencySymbol: "\u20BA", locale: "tr-TR", timezone: "Europe/Istanbul", measurementSystem: "metric", dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR", phoneCountryCode: "+90", marketId: "tr", catalogEnabled: true, searchEnabled: true, shippingRegion: "TR", taxConfigurationKey: "TR_VAT", seoLocale: "tr-TR", fallbackLanguage: "tr", enabled: true, domain: "", textDirection: "ltr", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "tr", locale: "tr-TR", nativeName: "T\xFCrk\xE7e", isDefault: true }] },
  { countryCode: "SA", countryName: "Saudi Arabia", nativeCountryName: "\u0627\u0644\u0633\u0639\u0648\u062F\u064A\u0629", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "SAR", currencySymbol: "\u0631.\u0633", locale: "ar-SA", timezone: "Asia/Riyadh", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-SA", phoneCountryCode: "+966", marketId: "sa", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "SA_VAT", seoLocale: "ar-SA", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-SA", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-SA", nativeName: "English" }] },
  { countryCode: "AE", countryName: "United Arab Emirates", nativeCountryName: "\u0627\u0644\u0625\u0645\u0627\u0631\u0627\u062A", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "AED", currencySymbol: "\u062F.\u0625", locale: "ar-AE", timezone: "Asia/Dubai", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-AE", phoneCountryCode: "+971", marketId: "ae", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "AE_VAT", seoLocale: "ar-AE", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-AE", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-AE", nativeName: "English" }] },
  { countryCode: "QA", countryName: "Qatar", nativeCountryName: "\u0642\u0637\u0631", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "QAR", currencySymbol: "\u0631.\u0642", locale: "ar-QA", timezone: "Asia/Qatar", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-QA", phoneCountryCode: "+974", marketId: "qa", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "QA_VAT", seoLocale: "ar-QA", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-QA", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-QA", nativeName: "English" }] },
  { countryCode: "KW", countryName: "Kuwait", nativeCountryName: "\u0627\u0644\u0643\u0648\u064A\u062A", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "KWD", currencySymbol: "\u062F.\u0643", locale: "ar-KW", timezone: "Asia/Kuwait", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-KW", phoneCountryCode: "+965", marketId: "kw", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "KW_VAT", seoLocale: "ar-KW", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-KW", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-KW", nativeName: "English" }] },
  { countryCode: "BH", countryName: "Bahrain", nativeCountryName: "\u0627\u0644\u0628\u062D\u0631\u064A\u0646", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "BHD", currencySymbol: "\u062F.\u0628", locale: "ar-BH", timezone: "Asia/Bahrain", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-BH", phoneCountryCode: "+973", marketId: "bh", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "BH_VAT", seoLocale: "ar-BH", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-BH", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-BH", nativeName: "English" }] },
  { countryCode: "OM", countryName: "Oman", nativeCountryName: "\u0639\u064F\u0645\u0627\u0646", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "OMR", currencySymbol: "\u0631.\u0639.", locale: "ar-OM", timezone: "Asia/Muscat", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-OM", phoneCountryCode: "+968", marketId: "om", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "OM_VAT", seoLocale: "ar-OM", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-OM", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-OM", nativeName: "English" }] },
  { countryCode: "EG", countryName: "Egypt", nativeCountryName: "\u0645\u0635\u0631", defaultLanguage: "ar", supportedLanguages: ["ar", "en"], currency: "EGP", currencySymbol: "\u062C.\u0645", locale: "ar-EG", timezone: "Africa/Cairo", measurementSystem: "metric", dateFormat: "DD/MM/YYYY", numberFormat: "ar-EG", phoneCountryCode: "+20", marketId: "eg", catalogEnabled: true, searchEnabled: true, shippingRegion: "MENA", taxConfigurationKey: "EG_VAT", seoLocale: "ar-EG", fallbackLanguage: "ar", enabled: true, domain: "", textDirection: "rtl", supportedProductTypes: ["automotive", "general"], localeVariants: [{ languageCode: "ar", locale: "ar-EG", nativeName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", isDefault: true }, { languageCode: "en", locale: "en-EG", nativeName: "English" }] }
];

// data/global/market_engine_extensions.json
var market_engine_extensions_default = {
  shippingRegions: {
    AT: "EU_CENTRAL",
    BE: "EU_WEST",
    BG: "EU_EAST",
    HR: "EU_EAST",
    CY: "EU_SOUTH",
    CZ: "EU_CENTRAL",
    DK: "EU_NORTH",
    EE: "EU_EAST",
    FI: "EU_NORTH",
    FR: "EU_WEST",
    DE: "EU_CENTRAL",
    GR: "EU_SOUTH",
    HU: "EU_CENTRAL",
    IE: "EU_WEST",
    IT: "EU_SOUTH",
    LV: "EU_EAST",
    LT: "EU_EAST",
    LU: "EU_WEST",
    MT: "EU_SOUTH",
    NL: "EU_WEST",
    PL: "EU_EAST",
    PT: "EU_SOUTH",
    RO: "EU_EAST",
    SK: "EU_CENTRAL",
    SI: "EU_EAST",
    ES: "EU_SOUTH",
    SE: "EU_NORTH",
    TR: "NON_EU",
    SA: "GCC",
    AE: "GCC",
    QA: "GCC",
    KW: "GCC",
    BH: "GCC",
    OM: "GCC",
    EG: "MENA"
  },
  paymentRegions: {
    AT: "EU",
    BE: "EU",
    BG: "EU",
    HR: "EU",
    CY: "EU",
    CZ: "EU",
    DK: "EU",
    EE: "EU",
    FI: "EU",
    FR: "EU",
    DE: "EU",
    GR: "EU",
    HU: "EU",
    IE: "EU",
    IT: "EU",
    LV: "EU",
    LT: "EU",
    LU: "EU",
    MT: "EU",
    NL: "EU",
    PL: "EU",
    PT: "EU",
    RO: "EU",
    SK: "EU",
    SI: "EU",
    ES: "EU",
    SE: "EU",
    TR: "TR",
    SA: "GCC",
    AE: "GCC",
    QA: "GCC",
    KW: "GCC",
    BH: "GCC",
    OM: "GCC",
    EG: "MENA"
  },
  legalRegions: {
    AT: "EU_AT",
    BE: "EU_BE",
    BG: "EU_BG",
    HR: "EU_HR",
    CY: "EU_CY",
    CZ: "EU_CZ",
    DK: "EU_DK",
    EE: "EU_EE",
    FI: "EU_FI",
    FR: "EU_FR",
    DE: "EU_DE",
    GR: "EU_GR",
    HU: "EU_HU",
    IE: "EU_IE",
    IT: "EU_IT",
    LV: "EU_LV",
    LT: "EU_LT",
    LU: "EU_LU",
    MT: "EU_MT",
    NL: "EU_NL",
    PL: "EU_PL",
    PT: "EU_PT",
    RO: "EU_RO",
    SK: "EU_SK",
    SI: "EU_SI",
    ES: "EU_ES",
    SE: "EU_SE",
    TR: "TR",
    SA: "GCC_SA",
    AE: "GCC_AE",
    QA: "GCC_QA",
    KW: "GCC_KW",
    BH: "GCC_BH",
    OM: "GCC_OM",
    EG: "MENA_EG"
  },
  supplierRegions: {
    AT: "EU",
    BE: "EU",
    BG: "EU",
    HR: "EU",
    CY: "EU",
    CZ: "EU",
    DK: "EU",
    EE: "EU",
    FI: "EU",
    FR: "EU",
    DE: "EU",
    GR: "EU",
    HU: "EU",
    IE: "EU",
    IT: "EU",
    LV: "EU",
    LT: "EU",
    LU: "EU",
    MT: "EU",
    NL: "EU",
    PL: "EU",
    PT: "EU",
    RO: "EU",
    SK: "EU",
    SI: "EU",
    ES: "EU",
    SE: "EU",
    TR: "TR",
    SA: "GCC",
    AE: "GCC",
    QA: "GCC",
    KW: "GCC",
    BH: "GCC",
    OM: "GCC",
    EG: "MENA"
  },
  returnRegions: {
    AT: "EU",
    BE: "EU",
    BG: "EU",
    HR: "EU",
    CY: "EU",
    CZ: "EU",
    DK: "EU",
    EE: "EU",
    FI: "EU",
    FR: "EU",
    DE: "EU",
    GR: "EU",
    HU: "EU",
    IE: "EU",
    IT: "EU",
    LV: "EU",
    LT: "EU",
    LU: "EU",
    MT: "EU",
    NL: "EU",
    PL: "EU",
    PT: "EU",
    RO: "EU",
    SK: "EU",
    SI: "EU",
    ES: "EU",
    SE: "EU",
    TR: "TR",
    SA: "GCC",
    AE: "GCC",
    QA: "GCC",
    KW: "GCC",
    BH: "GCC",
    OM: "GCC",
    EG: "MENA"
  },
  marketStatus: {
    DE: "ACTIVE",
    FR: "ACTIVE",
    IT: "ACTIVE",
    ES: "ACTIVE",
    PL: "ACTIVE",
    NL: "ACTIVE",
    TR: "TESTING",
    SA: "TESTING",
    AE: "TESTING",
    EG: "TESTING"
  },
  defaultMarketStatus: "PLANNED",
  featureFlags: {
    DE: { marketEnabled: true, categoryEnabled: true, marketplaceEnabled: true, supplierEnabled: true, paymentEnabled: true, shippingEnabled: true },
    FR: { marketEnabled: true, categoryEnabled: true, marketplaceEnabled: "testing", supplierEnabled: true, paymentEnabled: true, shippingEnabled: true },
    TR: { marketEnabled: true, categoryEnabled: true, marketplaceEnabled: false, supplierEnabled: "testing", paymentEnabled: "testing", shippingEnabled: true },
    SA: { marketEnabled: true, categoryEnabled: true, marketplaceEnabled: false, supplierEnabled: "testing", paymentEnabled: "testing", shippingEnabled: "testing" }
  },
  defaultFeatureFlags: {
    marketEnabled: true,
    categoryEnabled: true,
    marketplaceEnabled: false,
    supplierEnabled: false,
    paymentEnabled: false,
    shippingEnabled: false
  },
  marketplaces: {
    DE: [
      { id: "amazon", name: "Amazon", status: "supported" },
      { id: "ebay", name: "eBay", status: "supported" },
      { id: "kaufland", name: "Kaufland", status: "supported" },
      { id: "otto", name: "OTTO", status: "supported" }
    ],
    FR: [
      { id: "amazon", name: "Amazon", status: "supported" },
      { id: "ebay", name: "eBay", status: "supported" },
      { id: "cdiscount", name: "Cdiscount", status: "supported" }
    ],
    PL: [
      { id: "amazon", name: "Amazon", status: "supported" },
      { id: "allegro", name: "Allegro", status: "supported" }
    ],
    NL: [
      { id: "amazon", name: "Amazon", status: "supported" },
      { id: "bol", name: "bol.com", status: "supported" }
    ]
  },
  paymentCapabilities: {
    EU: ["card", "sepa", "paypal", "klarna"],
    TR: ["card"],
    GCC: ["card"],
    MENA: ["card"]
  },
  shippingCapabilities: ["standard", "express", "free", "pickup", "supplier_direct", "dropshipping"],
  supplierFallbacks: {
    EU: ["EU"],
    GCC: ["GCC", "EU"],
    MENA: ["MENA", "EU"],
    TR: ["TR", "EU"],
    NON_EU: ["EU"]
  }
};

// lib/i18n/international/config.ts
var GLOBAL_COUNTRIES = global_countries_35_default;
var countryByCode = new Map(GLOBAL_COUNTRIES.map((c) => [c.countryCode, c]));

// lib/market-engine/regions.ts
var EU27_COUNTRY_CODES = [
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE"
];
var GCC_COUNTRY_CODES = ["SA", "AE", "QA", "KW", "BH", "OM"];
var EU_COUNTRY_CODES = new Set(EU27_COUNTRY_CODES);
var GCC_COUNTRY_CODE_SET = new Set(GCC_COUNTRY_CODES);
function normalizeCountryCode(countryCode) {
  return String(countryCode || "").trim().toUpperCase();
}
function toStandardVatKey(countryCode) {
  const code = normalizeCountryCode(countryCode);
  return code === "GR" ? "EL" : code;
}
function isEuCountry(countryCode) {
  return EU_COUNTRY_CODES.has(normalizeCountryCode(countryCode));
}

// data/global/market_country_overlay.json
var market_country_overlay_default = {
  DE: { flag: "\u{1F1E9}\u{1F1EA}", taxRate: 0.19, deliveryDays: "2\u20133 Werktage", rtl: false, taxModel: "VAT", languageName: "Deutsch" },
  AT: { flag: "\u{1F1E6}\u{1F1F9}", taxRate: 0.2, deliveryDays: "2\u20134 Werktage", rtl: false, taxModel: "VAT", languageName: "Deutsch" },
  BE: { flag: "\u{1F1E7}\u{1F1EA}", taxRate: 0.21, deliveryDays: "2\u20135 Werktage", rtl: false, taxModel: "VAT", languageName: "Nederlands" },
  BG: { flag: "\u{1F1E7}\u{1F1EC}", taxRate: 0.2, deliveryDays: "4\u20137 Werktage", rtl: false, taxModel: "VAT", languageName: "\u0411\u044A\u043B\u0433\u0430\u0440\u0441\u043A\u0438" },
  HR: { flag: "\u{1F1ED}\u{1F1F7}", taxRate: 0.25, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Hrvatski" },
  CY: { flag: "\u{1F1E8}\u{1F1FE}", taxRate: 0.19, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC" },
  CZ: { flag: "\u{1F1E8}\u{1F1FF}", taxRate: 0.21, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "\u010Ce\u0161tina" },
  DK: { flag: "\u{1F1E9}\u{1F1F0}", taxRate: 0.25, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Dansk" },
  EE: { flag: "\u{1F1EA}\u{1F1EA}", taxRate: 0.22, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "Eesti" },
  FI: { flag: "\u{1F1EB}\u{1F1EE}", taxRate: 0.255, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "Suomi" },
  FR: { flag: "\u{1F1EB}\u{1F1F7}", taxRate: 0.2, deliveryDays: "2\u20135 Werktage", rtl: false, taxModel: "VAT", languageName: "Fran\xE7ais" },
  GR: { flag: "\u{1F1EC}\u{1F1F7}", taxRate: 0.24, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC" },
  HU: { flag: "\u{1F1ED}\u{1F1FA}", taxRate: 0.27, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Magyar" },
  IE: { flag: "\u{1F1EE}\u{1F1EA}", taxRate: 0.23, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "English" },
  IT: { flag: "\u{1F1EE}\u{1F1F9}", taxRate: 0.22, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Italiano" },
  LV: { flag: "\u{1F1F1}\u{1F1FB}", taxRate: 0.21, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "Latvie\u0161u" },
  LT: { flag: "\u{1F1F1}\u{1F1F9}", taxRate: 0.21, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "Lietuvi\u0173" },
  LU: { flag: "\u{1F1F1}\u{1F1FA}", taxRate: 0.17, deliveryDays: "2\u20134 Werktage", rtl: false, taxModel: "VAT", languageName: "L\xEBtzebuergesch" },
  MT: { flag: "\u{1F1F2}\u{1F1F9}", taxRate: 0.18, deliveryDays: "4\u20138 Werktage", rtl: false, taxModel: "VAT", languageName: "Malti" },
  NL: { flag: "\u{1F1F3}\u{1F1F1}", taxRate: 0.21, deliveryDays: "2\u20134 Werktage", rtl: false, taxModel: "VAT", languageName: "Nederlands" },
  PL: { flag: "\u{1F1F5}\u{1F1F1}", taxRate: 0.23, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Polski" },
  PT: { flag: "\u{1F1F5}\u{1F1F9}", taxRate: 0.23, deliveryDays: "4\u20137 Werktage", rtl: false, taxModel: "VAT", languageName: "Portugu\xEAs" },
  RO: { flag: "\u{1F1F7}\u{1F1F4}", taxRate: 0.19, deliveryDays: "3\u20137 Werktage", rtl: false, taxModel: "VAT", languageName: "Rom\xE2n\u0103" },
  SK: { flag: "\u{1F1F8}\u{1F1F0}", taxRate: 0.2, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Sloven\u010Dina" },
  SI: { flag: "\u{1F1F8}\u{1F1EE}", taxRate: 0.22, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Sloven\u0161\u010Dina" },
  ES: { flag: "\u{1F1EA}\u{1F1F8}", taxRate: 0.21, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Espa\xF1ol" },
  SE: { flag: "\u{1F1F8}\u{1F1EA}", taxRate: 0.25, deliveryDays: "3\u20136 Werktage", rtl: false, taxModel: "VAT", languageName: "Svenska" },
  TR: { flag: "\u{1F1F9}\u{1F1F7}", taxRate: 0.2, deliveryDays: "4\u20139 Werktage", rtl: false, taxModel: "VAT", languageName: "T\xFCrk\xE7e" },
  SA: { flag: "\u{1F1F8}\u{1F1E6}", taxRate: 0.15, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  AE: { flag: "\u{1F1E6}\u{1F1EA}", taxRate: 0.05, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  QA: { flag: "\u{1F1F6}\u{1F1E6}", taxRate: 0, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  KW: { flag: "\u{1F1F0}\u{1F1FC}", taxRate: 0, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  BH: { flag: "\u{1F1E7}\u{1F1ED}", taxRate: 0.1, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  OM: { flag: "\u{1F1F4}\u{1F1F2}", taxRate: 0.05, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" },
  EG: { flag: "\u{1F1EA}\u{1F1EC}", taxRate: 0.14, deliveryDays: "5\u201310 business days", rtl: true, taxModel: "VAT", languageName: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" }
};

// data/standard-vat.json
var standard_vat_default = {
  AT: 20,
  BE: 21,
  BG: 20,
  CY: 19,
  CZ: 21,
  DE: 19,
  DK: 25,
  EE: 24,
  EL: 24,
  ES: 21,
  FI: 25.5,
  FR: 20,
  HR: 25,
  HU: 27,
  IE: 23,
  IT: 22,
  LT: 21,
  LU: 17,
  LV: 21,
  MT: 18,
  NL: 21,
  PL: 23,
  PT: 23,
  RO: 21,
  SE: 25,
  SI: 22,
  SK: 23
};

// lib/market-engine/vatCatalog.ts
var overlayByCode = market_country_overlay_default;
var standardVatByCode = standard_vat_default;
function finiteRate(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
function ratesAgree(a, b) {
  return Math.abs(a - b) < 1e-9;
}
function resolveLocalVat(countryCode) {
  const code = normalizeCountryCode(countryCode);
  const overlay = overlayByCode[code];
  const overlayRate = overlay ? finiteRate(overlay.taxRate) : null;
  const standardPercent = finiteRate(standardVatByCode[toStandardVatKey(code)]);
  const standardVatRate = standardPercent == null ? null : standardPercent / 100;
  const sourceConflict = overlayRate != null && standardVatRate != null && !ratesAgree(overlayRate, standardVatRate);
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
    taxModel: overlay?.taxModel ?? "VAT"
  };
}

// lib/market-engine/registry.ts
var extensions = market_engine_extensions_default;
var marketByCode = /* @__PURE__ */ new Map();
function resolveFeatureFlags(countryCode) {
  const defaults = extensions.defaultFeatureFlags;
  const overrides = extensions.featureFlags[countryCode] ?? {};
  return { ...defaults, ...overrides };
}
function resolveMarketStatus(country) {
  if (country.enabled === false) return "DISABLED";
  return extensions.marketStatus[country.countryCode] ?? extensions.defaultMarketStatus;
}
function buildVatRules(countryCode) {
  const resolved = resolveLocalVat(countryCode);
  return {
    standardRate: resolved.overlayRate ?? resolved.vatRate ?? 0,
    pricesIncludeVat: true,
    taxModel: resolved.taxModel,
    vatVerified: false,
    chargeable: false,
    rateKnown: resolved.rateKnown,
    sourceConflict: resolved.sourceConflict,
    source: resolved.source
  };
}
function buildMarketConfig(country) {
  const code = country.countryCode;
  const variants = country.localeVariants ?? [];
  const locales = variants.map((v) => v.locale);
  if (!locales.length) locales.push(country.locale);
  const paymentRegion = extensions.paymentRegions[code] ?? "EU";
  return {
    countryCode: code,
    countryName: country.countryName,
    nativeCountryName: country.nativeCountryName || country.countryName,
    defaultLanguage: country.defaultLanguage,
    supportedLanguages: [...country.supportedLanguages],
    locales,
    currency: country.currency,
    currencySymbol: country.currencySymbol,
    timezone: country.timezone,
    textDirection: country.textDirection === "rtl" ? "rtl" : "ltr",
    vat: buildVatRules(code),
    shippingRegion: extensions.shippingRegions[code] ?? "EU_CENTRAL",
    paymentRegion,
    legalRegion: extensions.legalRegions[code] ?? `EU_${code}`,
    returnRegion: extensions.returnRegions[code] ?? paymentRegion,
    supplierRegion: extensions.supplierRegions[code] ?? paymentRegion,
    status: resolveMarketStatus(country),
    featureFlags: resolveFeatureFlags(code),
    marketplaces: extensions.marketplaces[code] ?? [],
    paymentCapabilities: extensions.paymentCapabilities[paymentRegion] ?? ["card"],
    shippingCapabilities: [...extensions.shippingCapabilities],
    source: country
  };
}
function ensureRegistryBuilt() {
  if (marketByCode.size > 0) return;
  for (const country of global_countries_35_default) {
    marketByCode.set(country.countryCode, buildMarketConfig(country));
  }
}
function getMarket(countryCode) {
  ensureRegistryBuilt();
  return marketByCode.get(normalizeCountryCode(countryCode));
}
function isEuCountry2(countryCode) {
  return isEuCountry(countryCode);
}
function getMarketVat(countryCode) {
  const market = getMarket(countryCode);
  if (market) return market.vat;
  const resolved = resolveLocalVat(countryCode);
  return {
    standardRate: resolved.overlayRate ?? resolved.vatRate ?? 0,
    pricesIncludeVat: true,
    taxModel: resolved.taxModel,
    vatVerified: false,
    chargeable: false,
    rateKnown: resolved.rateKnown,
    sourceConflict: resolved.sourceConflict,
    source: resolved.source
  };
}
function getMarketShippingRegion(countryCode) {
  return getMarket(countryCode)?.shippingRegion ?? "EU_CENTRAL";
}

// lib/market-engine/money.ts
function toMinorUnits(amount, decimalDigits = 2) {
  const factor = 10 ** decimalDigits;
  return Math.round((Number(amount) || 0) * factor);
}
function fromMinorUnits(minor, decimalDigits = 2) {
  const factor = 10 ** decimalDigits;
  return minor / factor;
}
function roundMoney(amount, decimalDigits = 2) {
  return fromMinorUnits(toMinorUnits(amount, decimalDigits), decimalDigits);
}
function netFromGross(gross, vatRate, decimalDigits = 2) {
  const grossMinor = toMinorUnits(gross, decimalDigits);
  const netMinor = Math.round(grossMinor / (1 + vatRate));
  const vatMinor = grossMinor - netMinor;
  return { net: fromMinorUnits(netMinor, decimalDigits), vat: fromMinorUnits(vatMinor, decimalDigits) };
}
function grossFromNet(net, vatRate, decimalDigits = 2) {
  const netMinor = toMinorUnits(net, decimalDigits);
  const vatMinor = Math.round(netMinor * vatRate);
  const grossMinor = netMinor + vatMinor;
  return { gross: fromMinorUnits(grossMinor, decimalDigits), vat: fromMinorUnits(vatMinor, decimalDigits) };
}
var CURRENCY_DECIMALS = {
  HUF: 0,
  ISK: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3
};
function getCurrencyDecimalDigits(currencyCode) {
  return CURRENCY_DECIMALS[String(currencyCode).toUpperCase()] ?? 2;
}

// data/global/pricing_engine_extensions.json
var pricing_engine_extensions_default = {
  defaultSellerCountry: "DE",
  defaultTargetMarginPercent: 0.11,
  defaultMinimumMarginPercent: 0.05,
  exchangeRates: {
    EUR: 1,
    USD: 0.92,
    GBP: 1.17,
    CZK: 0.041,
    PLN: 0.23,
    TRY: 0.027,
    SAR: 0.24,
    AED: 0.25,
    EGP: 0.019,
    HUF: 26e-4,
    RON: 0.2,
    BGN: 0.51,
    CHF: 1.05,
    SEK: 0.087,
    DKK: 0.134,
    NOK: 0.085
  },
  shippingCosts: {
    defaultSupplierDirect: 10,
    currency: "EUR",
    byProductFixture: {
      "reifen-pilot-sport": 10,
      "motoroel-5w30": 7,
      "bremsscheibe-280": 8,
      "bremsbelaege-vorder": 6
    },
    byShippingRegion: {
      EU_CENTRAL: 10,
      EU_WEST: 12,
      EU_NORTH: 14,
      EU_SOUTH: 11,
      EU_EAST: 9,
      TR: 15,
      GCC: 18,
      MENA: 16
    }
  },
  marketplaceFees: {
    direct: { feePercent: 0, fixedFee: 0, minimumFee: 0, maximumFee: 0, currency: "EUR", status: "ACTIVE" },
    amazon: { feePercent: 0.15, fixedFee: 0.99, minimumFee: 0.99, maximumFee: 50, currency: "EUR", status: "ACTIVE" },
    ebay: { feePercent: 0.12, fixedFee: 0.35, minimumFee: 0.35, maximumFee: 30, currency: "EUR", status: "ACTIVE" },
    kaufland: { feePercent: 0.13, fixedFee: 0, minimumFee: 0, maximumFee: 40, currency: "EUR", status: "ACTIVE" },
    allegro: { feePercent: 0.11, fixedFee: 0, minimumFee: 0, maximumFee: 35, currency: "EUR", status: "ACTIVE" },
    bol: { feePercent: 0.1, fixedFee: 0.25, minimumFee: 0.25, maximumFee: 25, currency: "EUR", status: "ACTIVE" },
    cdiscount: { feePercent: 0.12, fixedFee: 0.49, minimumFee: 0.49, maximumFee: 30, currency: "EUR", status: "ACTIVE" },
    otto: { feePercent: 0.14, fixedFee: 0, minimumFee: 0, maximumFee: 45, currency: "EUR", status: "ACTIVE" }
  },
  paymentFees: {
    card: { feePercent: 0.029, fixedFee: 0.3, currency: "EUR", status: "ACTIVE" },
    paypal: { feePercent: 0.034, fixedFee: 0.35, currency: "EUR", status: "ACTIVE" },
    sepa: { feePercent: 5e-3, fixedFee: 0.1, currency: "EUR", status: "ACTIVE" },
    instant: { feePercent: 0.015, fixedFee: 0.2, currency: "EUR", status: "ACTIVE" },
    default: { feePercent: 0.025, fixedFee: 0.25, currency: "EUR", status: "ACTIVE" }
  },
  returnReserves: {
    default: {
      returnRate: 0.05,
      refundRate: 0.03,
      averageReturnShippingCost: 8,
      averageRefundLoss: 5,
      supplierReturnAcceptanceRate: 0.7,
      damagedReturnRate: 0.01
    },
    byCategory: {
      "automotive-tires": { returnRate: 0.04, refundRate: 0.025 },
      "automotive-oils": { returnRate: 0.02, refundRate: 0.015 },
      "automotive-brakes": { returnRate: 0.06, refundRate: 0.035 }
    }
  },
  marginRules: {
    default: { targetMarginPercent: 0.11, minimumMarginPercent: 0.05 },
    byMarket: {},
    byCategory: {},
    byChannel: {},
    byMarketplace: {},
    bySupplier: {}
  },
  roundingRules: {
    default: { mode: "psychological_99", step: 0.01 },
    byMarket: {
      DE: { mode: "psychological_99" },
      FR: { mode: "psychological_99" },
      PL: { mode: "nearest_49" }
    },
    byChannel: {
      amazon: { mode: "psychological_99" },
      direct: { mode: "psychological_99" }
    }
  },
  priceBounds: {
    default: { minimumPrice: 1, maximumPrice: 99999 }
  },
  competitivePricingExtension: {
    enabled: false,
    fields: ["competitorPrice", "marketAveragePrice", "lowestMarketPrice", "recommendedCompetitivePrice"]
  }
};

// lib/pricing-engine/registry.ts
var config = pricing_engine_extensions_default;
function getDefaultSellerCountry() {
  return config.defaultSellerCountry;
}
function getExchangeRate(fromCurrency, toCurrency) {
  const from = String(fromCurrency).toUpperCase();
  const to = String(toCurrency).toUpperCase();
  if (from === to) return 1;
  const rates = config.exchangeRates;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (fromRate == null || toRate == null) return null;
  return fromRate / toRate;
}
function getMarketplaceFeeScheduleOrNull(marketplaceId) {
  const fees = config.marketplaceFees;
  return fees[marketplaceId] ?? null;
}
function getPaymentFeeScheduleOrNull(method) {
  const fees = config.paymentFees;
  return fees[method] ?? null;
}
function getMinimumProfitAmount() {
  return 0.5;
}
function getMarketUndercutAmount() {
  return 0.1;
}
function getReturnReserveConfig(categoryId) {
  const reserves = config.returnReserves;
  const byCategory = reserves.byCategory;
  const base = reserves.default;
  const categoryOverride = categoryId ? byCategory[categoryId] : void 0;
  return { ...base, ...categoryOverride };
}
function hasReturnReserveConfig() {
  const base = config.returnReserves?.default;
  if (!base) return false;
  return Number.isFinite(base.returnRate) && Number.isFinite(base.refundRate) && Number.isFinite(base.averageReturnShippingCost) && Number.isFinite(base.averageRefundLoss) && Number.isFinite(base.supplierReturnAcceptanceRate);
}
function getMarginRule(options) {
  const rules = config.marginRules;
  const defaults = rules.default;
  const byMarket = rules.byMarket;
  const byCategory = rules.byCategory;
  const byChannel = rules.byChannel;
  const byMarketplace = rules.byMarketplace;
  const bySupplier = rules.bySupplier;
  const targetMarginPercent = (options?.supplierId ? bySupplier[options.supplierId]?.targetMarginPercent : void 0) ?? (options?.marketplaceId ? byMarketplace[options.marketplaceId]?.targetMarginPercent : void 0) ?? (options?.channel ? byChannel[options.channel]?.targetMarginPercent : void 0) ?? (options?.categoryId ? byCategory[options.categoryId]?.targetMarginPercent : void 0) ?? (options?.marketId ? byMarket[options.marketId]?.targetMarginPercent : void 0) ?? defaults.targetMarginPercent ?? config.defaultTargetMarginPercent;
  const minimumMarginPercent = (options?.supplierId ? bySupplier[options.supplierId]?.minimumMarginPercent : void 0) ?? (options?.marketplaceId ? byMarketplace[options.marketplaceId]?.minimumMarginPercent : void 0) ?? (options?.channel ? byChannel[options.channel]?.minimumMarginPercent : void 0) ?? (options?.categoryId ? byCategory[options.categoryId]?.minimumMarginPercent : void 0) ?? (options?.marketId ? byMarket[options.marketId]?.minimumMarginPercent : void 0) ?? defaults.minimumMarginPercent ?? config.defaultMinimumMarginPercent;
  return { targetMarginPercent, minimumMarginPercent };
}
function getRoundingRule(marketId, channel) {
  const rules = config.roundingRules;
  const defaults = rules.default;
  const byMarket = rules.byMarket;
  const byChannel = rules.byChannel;
  if (channel && byChannel[channel]) return { ...defaults, ...byChannel[channel] };
  if (marketId && byMarket[marketId]) return { ...defaults, ...byMarket[marketId] };
  return defaults;
}
function getPriceBounds() {
  return config.priceBounds.default;
}
function getFixtureShippingCost(productId) {
  const byProduct = config.shippingCosts.byProductFixture;
  return byProduct[productId];
}
function getShippingCostByRegion(region) {
  const byRegion = config.shippingCosts.byShippingRegion;
  return byRegion[region];
}
function getDefaultShippingCost() {
  return config.shippingCosts.defaultSupplierDirect;
}
function getDefaultShippingCurrency() {
  return config.shippingCosts.currency;
}

// lib/pricing-engine/currency.ts
function convertCurrency(amount, fromCurrency, toCurrency) {
  const from = String(fromCurrency).toUpperCase();
  const to = String(toCurrency).toUpperCase();
  if (from === to) return roundMoney(amount, getCurrencyDecimalDigits(to));
  const rate = getExchangeRate(from, to);
  if (rate == null) return null;
  const decimalDigits = getCurrencyDecimalDigits(to);
  const minor = toMinorUnits(amount, getCurrencyDecimalDigits(from));
  const convertedMinor = Math.round(minor * rate);
  return fromMinorUnits(convertedMinor, decimalDigits);
}
var LIVE_FX_ENABLED = false;
function convertCurrencyRefusingLiveFx(amount, fromCurrency, toCurrency, options) {
  const from = String(fromCurrency || "").toUpperCase();
  const to = String(toCurrency || "").toUpperCase();
  if (options?.liveFx === true || LIVE_FX_ENABLED) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "EXTERNAL ACCESS REQUIRED",
      error: "Live FX is refused; pricing engine uses local fixture rates only"
    };
  }
  if (!from || !to) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "MISSING_CURRENCY",
      error: "MISSING_CURRENCY"
    };
  }
  const converted = convertCurrency(amount, from, to);
  if (converted == null) {
    return {
      ok: false,
      amount: null,
      fromCurrency: from,
      toCurrency: to,
      liveFx: false,
      source: "REFUSED",
      code: "MISSING_CURRENCY",
      error: "No local fixture rate; live FX is not called"
    };
  }
  return {
    ok: true,
    amount: converted,
    fromCurrency: from,
    toCurrency: to,
    liveFx: false,
    source: from === to ? "IDENTITY" : "LOCAL_FIXTURE_RATES"
  };
}

// lib/pricing-engine/marketplacePayload.ts
function buildMarketplacePricePayload(quote, extras) {
  const breakdown = "breakdown" in quote ? quote.breakdown : quote;
  const net = "net" in quote ? quote.net : quote.customerNetPrice;
  const vat = "vat" in quote ? quote.vat : quote.customerVat;
  const gross = "gross" in quote ? quote.gross : quote.customerGrossPrice;
  const vatRate = "vatRate" in quote ? quote.vatRate : quote.taxContext.rate;
  return {
    productId: breakdown.productId,
    sku: extras?.sku ?? breakdown.supplierOfferId ?? breakdown.productId,
    channel: breakdown.channel,
    marketId: breakdown.marketId,
    countryCode: extras?.countryCode ?? breakdown.marketId,
    currency: breakdown.currency,
    net,
    vat,
    gross,
    vatRate,
    vatVerified: false,
    chargeable: false,
    published: false,
    live: false,
    dryRun: true,
    pricingStatus: breakdown.pricingStatus
  };
}

// lib/pricing-engine/cost.ts
function resolveSupplierCost(input, marketCurrency) {
  const offer = input.supplierOffer;
  const supplierPrice = Number(offer?.supplierPrice);
  if (!offer || offer.supplierPrice == null || !Number.isFinite(supplierPrice) || supplierPrice <= 0) {
    return {
      supplierNetPrice: 0,
      supplierGrossPrice: 0,
      supplierCurrency: offer?.currency ?? "",
      marketCurrency,
      convertedNetPrice: 0,
      lastUpdated: offer?.lastUpdated ?? "",
      stock: offer?.stock ?? 0,
      valid: false,
      reason: "MISSING_COST"
    };
  }
  if (!offer.currency) {
    return {
      supplierNetPrice: offer.supplierPrice,
      supplierGrossPrice: offer.supplierPrice,
      supplierCurrency: "",
      marketCurrency,
      convertedNetPrice: 0,
      lastUpdated: offer.lastUpdated,
      stock: offer.stock,
      valid: false,
      reason: "MISSING_CURRENCY"
    };
  }
  const supplierNetPrice = roundMoney(offer.supplierPrice);
  const converted = convertCurrency(supplierNetPrice, offer.currency, marketCurrency);
  if (converted == null) {
    return {
      supplierNetPrice,
      supplierGrossPrice: supplierNetPrice,
      supplierCurrency: offer.currency,
      marketCurrency,
      convertedNetPrice: 0,
      lastUpdated: offer.lastUpdated,
      stock: offer.stock,
      valid: false,
      reason: "MISSING_CURRENCY"
    };
  }
  return {
    supplierNetPrice,
    supplierGrossPrice: supplierNetPrice,
    supplierCurrency: offer.currency,
    marketCurrency,
    convertedNetPrice: converted,
    lastUpdated: offer.lastUpdated,
    stock: offer.stock,
    valid: true
  };
}

// lib/market-engine/shipping.ts
function getShippingRegion(countryCode) {
  return getMarketShippingRegion(countryCode);
}

// lib/pricing-engine/shipping.ts
function isKnownAmount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function regionCostForMarket(marketId, region) {
  const direct = getShippingCostByRegion(region);
  if (direct != null) return direct;
  const market = getMarket(marketId);
  if (market?.countryCode === "TR" || region === "NON_EU" || region === "TR") {
    return getShippingCostByRegion("TR");
  }
  return void 0;
}
function resolveShippingCost(options) {
  const shippingCurrency = getDefaultShippingCurrency();
  const region = getShippingRegion(options.marketId);
  void options.supplierId;
  const convertKnown = (amount, source) => {
    const converted = convertCurrency(amount, shippingCurrency, options.targetCurrency);
    if (converted == null) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_CURRENCY"
      };
    }
    return {
      shippingCost: roundMoney(converted),
      shippingCurrency: options.targetCurrency,
      region,
      source,
      valid: true
    };
  };
  if (options.override != null) {
    if (!isKnownAmount(options.override)) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_SHIPPING_COST"
      };
    }
    return convertKnown(options.override, "override");
  }
  const fixtureCost = getFixtureShippingCost(options.productId);
  if (fixtureCost != null) {
    if (!isKnownAmount(fixtureCost)) {
      return {
        shippingCost: 0,
        shippingCurrency: options.targetCurrency,
        region,
        source: "unknown",
        valid: false,
        reason: "MISSING_SHIPPING_COST"
      };
    }
    return convertKnown(fixtureCost, "fixture");
  }
  const mappedRegionCost = regionCostForMarket(options.marketId, region);
  if (mappedRegionCost != null && isKnownAmount(mappedRegionCost)) {
    return convertKnown(mappedRegionCost, "region");
  }
  const defaultCost = getDefaultShippingCost();
  if (isKnownAmount(defaultCost) && getMarket(options.marketId)) {
    return convertKnown(defaultCost, "default");
  }
  return {
    shippingCost: 0,
    shippingCurrency: options.targetCurrency,
    region,
    source: "unknown",
    valid: false,
    reason: "MISSING_SHIPPING_COST"
  };
}

// lib/pricing-engine/fees.ts
function isKnownAmount2(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function convertScheduleAmount(amount, scheduleCurrency, targetCurrency) {
  return convertCurrency(amount, scheduleCurrency || "EUR", targetCurrency);
}
function applyFeeSchedule(baseAmount, schedule, targetCurrency) {
  if (schedule.status === "DISABLED") return 0;
  if (!isKnownAmount2(schedule.feePercent) || !isKnownAmount2(schedule.fixedFee ?? 0)) {
    return null;
  }
  const percentFee = roundMoney(baseAmount * (schedule.feePercent ?? 0));
  const fixedFee = convertScheduleAmount(schedule.fixedFee ?? 0, schedule.currency, targetCurrency);
  if (fixedFee == null) return null;
  let total = roundMoney(percentFee + fixedFee);
  if (schedule.minimumFee != null) {
    if (!isKnownAmount2(schedule.minimumFee)) return null;
    const minimumFee = convertScheduleAmount(schedule.minimumFee, schedule.currency, targetCurrency);
    if (minimumFee == null) return null;
    total = Math.max(total, minimumFee);
  }
  if (schedule.maximumFee != null) {
    if (!isKnownAmount2(schedule.maximumFee)) return null;
    const maximumFee = convertScheduleAmount(schedule.maximumFee, schedule.currency, targetCurrency);
    if (maximumFee == null) return null;
    total = Math.min(total, maximumFee);
  }
  return roundMoney(total);
}
function resolveFees(options) {
  void options.marketId;
  void options.categoryId;
  if (!isKnownAmount2(options.feeBaseAmount)) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_COST"
    };
  }
  const marketplaceSchedule = getMarketplaceFeeScheduleOrNull(String(options.channel));
  const paymentMethod = options.paymentMethod ?? "default";
  const paymentSchedule = getPaymentFeeScheduleOrNull(String(paymentMethod));
  if (!marketplaceSchedule || !paymentSchedule) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_FEES"
    };
  }
  const marketplaceFee = applyFeeSchedule(options.feeBaseAmount, marketplaceSchedule, options.currency);
  const paymentFee = applyFeeSchedule(options.feeBaseAmount, paymentSchedule, options.currency);
  const marketplaceFixedFee = convertScheduleAmount(
    marketplaceSchedule.fixedFee ?? 0,
    marketplaceSchedule.currency,
    options.currency
  );
  if (marketplaceFee == null || paymentFee == null || marketplaceFixedFee == null) {
    return {
      marketplaceFee: 0,
      marketplaceFixedFee: 0,
      paymentFee: 0,
      totalFees: 0,
      valid: false,
      reason: "MISSING_CURRENCY"
    };
  }
  return {
    marketplaceFee,
    marketplaceFixedFee,
    paymentFee,
    totalFees: roundMoney(marketplaceFee + paymentFee),
    valid: true
  };
}

// lib/pricing-engine/returns.ts
function isKnownRate(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function calculateReturnReserves(supplierCostInMarketCurrency, categoryId, marketCurrency = "EUR") {
  const emptyConfig = {
    returnRate: 0,
    refundRate: 0,
    averageReturnShippingCost: 0,
    averageRefundLoss: 0,
    supplierReturnAcceptanceRate: 0
  };
  if (!hasReturnReserveConfig() || !isKnownRate(supplierCostInMarketCurrency)) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config: emptyConfig,
      valid: false,
      reason: "MISSING_RETURN_RESERVE",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 }
    };
  }
  const config2 = getReturnReserveConfig(categoryId);
  if (!isKnownRate(config2.returnRate) || !isKnownRate(config2.refundRate) || !isKnownRate(config2.averageReturnShippingCost) || !isKnownRate(config2.averageRefundLoss) || !isKnownRate(config2.supplierReturnAcceptanceRate)) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config: config2,
      valid: false,
      reason: "MISSING_RETURN_RESERVE",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 }
    };
  }
  const shippingCurrency = getDefaultShippingCurrency();
  const returnShipping = convertCurrency(
    config2.averageReturnShippingCost,
    shippingCurrency,
    marketCurrency
  );
  const refundLoss = convertCurrency(config2.averageRefundLoss, shippingCurrency, marketCurrency);
  if (returnShipping == null || refundLoss == null) {
    return {
      returnCostReserve: 0,
      refundCostReserve: 0,
      totalReserve: 0,
      config: config2,
      valid: false,
      reason: "MISSING_CURRENCY",
      breakdown: { expectedReturnLoss: 0, expectedRefundLoss: 0, supplierCreditFactor: 0 }
    };
  }
  const supplierCreditFactor = 1 - config2.supplierReturnAcceptanceRate;
  const expectedReturnLoss = roundMoney(
    config2.returnRate * (returnShipping + supplierCostInMarketCurrency * supplierCreditFactor)
  );
  const expectedRefundLoss = roundMoney(
    config2.refundRate * (refundLoss + supplierCostInMarketCurrency * supplierCreditFactor)
  );
  const damagedLoss = roundMoney(
    (config2.damagedReturnRate ?? 0) * supplierCostInMarketCurrency * 0.5
  );
  const returnCostReserve = roundMoney(expectedReturnLoss + damagedLoss);
  const refundCostReserve = roundMoney(expectedRefundLoss);
  return {
    returnCostReserve,
    refundCostReserve,
    totalReserve: roundMoney(returnCostReserve + refundCostReserve),
    config: config2,
    valid: true,
    breakdown: {
      expectedReturnLoss,
      expectedRefundLoss,
      supplierCreditFactor
    }
  };
}

// lib/pricing-engine/margin.ts
function calculateContributionMargin(totalVariableCost, options) {
  const rule = getMarginRule({
    marketId: options?.marketId,
    categoryId: options?.categoryId,
    channel: options?.channel,
    marketplaceId: options?.marketplaceId,
    supplierId: options?.supplierId
  });
  const targetMarginPercent = options?.targetMarginPercent ?? rule.targetMarginPercent;
  const minimumMarginPercent = options?.minimumMarginPercent ?? rule.minimumMarginPercent;
  const minimumProfitAmount = options?.minimumProfitAmount ?? getMinimumProfitAmount();
  if (totalVariableCost <= 0) {
    return {
      totalVariableCost,
      targetMarginPercent,
      minimumMarginPercent,
      customerNetPrice: 0,
      buzzardContributionMargin: 0,
      netProfit: 0,
      minimumProfitAmount,
      marginValid: false,
      pricingStatus: "MISSING_COST"
    };
  }
  if (targetMarginPercent >= 1 || targetMarginPercent < 0) {
    return {
      totalVariableCost,
      targetMarginPercent,
      minimumMarginPercent,
      customerNetPrice: 0,
      buzzardContributionMargin: 0,
      netProfit: 0,
      minimumProfitAmount,
      marginValid: false,
      pricingStatus: "INVALID_RULE"
    };
  }
  const customerNetPrice = roundMoney(totalVariableCost / (1 - targetMarginPercent));
  const netProfit = roundMoney(customerNetPrice - totalVariableCost);
  const buzzardContributionMargin = customerNetPrice > 0 ? roundMoney((customerNetPrice - totalVariableCost) / customerNetPrice) : 0;
  let pricingStatus = "VALID";
  let marginValid = true;
  if (buzzardContributionMargin < minimumMarginPercent) {
    pricingStatus = "BELOW_MINIMUM_MARGIN";
    marginValid = false;
  }
  if (netProfit < minimumProfitAmount) {
    pricingStatus = "BELOW_MINIMUM_PROFIT";
    marginValid = false;
  }
  if (options?.maximumPrice != null && customerNetPrice > options.maximumPrice) {
    pricingStatus = "PRICE_TOO_HIGH";
    marginValid = false;
  }
  if (options?.minimumPrice != null && customerNetPrice < options.minimumPrice) {
    pricingStatus = "REVIEW_REQUIRED";
    marginValid = false;
  }
  return {
    totalVariableCost,
    targetMarginPercent,
    minimumMarginPercent,
    customerNetPrice,
    buzzardContributionMargin,
    netProfit,
    minimumProfitAmount,
    marginValid,
    pricingStatus
  };
}
function recalculateMarginAfterRounding(customerNetPrice, totalVariableCost) {
  if (customerNetPrice <= 0) return 0;
  return roundMoney((customerNetPrice - totalVariableCost) / customerNetPrice);
}

// lib/market-engine/vat.ts
function normalizeCode(code) {
  return normalizeCountryCode(code);
}
function vatFlags(countryCode) {
  const resolved = resolveLocalVat(countryCode);
  return {
    vatVerified: false,
    chargeable: false,
    rateKnown: resolved.rateKnown
  };
}
function unknownMarketContext(reason) {
  return {
    rate: 0,
    included: false,
    reverseCharge: false,
    reason,
    vatVerified: false,
    chargeable: false,
    rateKnown: false
  };
}
function isValidVatIdFormat(vatId) {
  if (!vatId) return false;
  const trimmed = vatId.trim();
  return trimmed.length >= 4 && /^[A-Z]{2}[A-Z0-9]+$/i.test(trimmed);
}
function getVatContext(input) {
  const seller = normalizeCode(input.sellerCountry);
  const buyer = normalizeCode(input.buyerCountry);
  const customerType = input.customerType;
  const sellerMarket = getMarket(seller);
  const buyerMarket = getMarket(buyer);
  if (!sellerMarket || !buyerMarket) {
    return unknownMarketContext("UNKNOWN_MARKET");
  }
  const buyerVat = getMarketVat(buyer);
  const sellerVat = getMarketVat(seller);
  const sellerEu = isEuCountry2(seller);
  const buyerEu = isEuCountry2(buyer);
  const domestic = seller === buyer;
  const intraEu = sellerEu && buyerEu && !domestic;
  const exportSale = sellerEu && !buyerEu;
  const importToEu = !sellerEu && buyerEu;
  const buyerFlags = vatFlags(buyer);
  const sellerFlags = vatFlags(seller);
  if (customerType === "B2B") {
    if (intraEu && isValidVatIdFormat(input.vatId)) {
      return {
        rate: 0,
        included: false,
        reverseCharge: true,
        reason: "B2B_INTRA_EU_REVERSE_CHARGE",
        vatVerified: false,
        chargeable: false,
        rateKnown: true
      };
    }
    if (exportSale) {
      return {
        rate: 0,
        included: false,
        reverseCharge: false,
        reason: "B2B_EXPORT_ZERO_RATED",
        vatVerified: false,
        chargeable: false,
        rateKnown: true
      };
    }
    if (importToEu && isValidVatIdFormat(input.vatId)) {
      return {
        rate: buyerVat.standardRate,
        included: false,
        reverseCharge: true,
        reason: "B2B_IMPORT_REVERSE_CHARGE",
        ...buyerFlags
      };
    }
    if (domestic) {
      return {
        rate: sellerVat.standardRate,
        included: false,
        reverseCharge: false,
        reason: "B2B_DOMESTIC_NET",
        ...sellerFlags
      };
    }
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2B_CROSS_BORDER_DEFAULT",
      ...buyerFlags
    };
  }
  if (domestic) {
    return {
      rate: sellerVat.standardRate,
      included: sellerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2C_DOMESTIC",
      ...sellerFlags
    };
  }
  if (intraEu) {
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: "B2C_INTRA_EU_DESTINATION",
      ...buyerFlags
    };
  }
  if (exportSale || importToEu || !sellerEu || !buyerEu) {
    return {
      rate: buyerVat.standardRate,
      included: buyerVat.pricesIncludeVat,
      reverseCharge: false,
      reason: exportSale ? "B2C_EXPORT" : "B2C_CROSS_BORDER",
      ...buyerFlags
    };
  }
  return {
    rate: buyerVat.standardRate,
    included: buyerVat.pricesIncludeVat,
    reverseCharge: false,
    reason: "B2C_DEFAULT",
    ...buyerFlags
  };
}

// lib/pricing-engine/vat.ts
function normalizeCode2(code) {
  return String(code || "").trim().toUpperCase();
}
function resolveLocalVatRate(countryCode) {
  const code = normalizeCode2(countryCode);
  const market = getMarket(code);
  const resolved = resolveLocalVat(code);
  if (resolved.sourceConflict) {
    return {
      countryCode: code,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      source: "LOCAL_SOURCE_CONFLICT",
      sourceConflict: true,
      reason: "VAT_SOURCE_CONFLICT_UNRESOLVED"
    };
  }
  if (!market || resolved.vatRate == null || !Number.isFinite(Number(resolved.vatRate))) {
    return {
      countryCode: code,
      vatRate: null,
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      source: "UNKNOWN",
      sourceConflict: false,
      reason: "VAT_RATE_UNKNOWN"
    };
  }
  return {
    countryCode: code,
    vatRate: Number(resolved.vatRate),
    vatVerified: false,
    chargeable: false,
    liveTaxService: false,
    source: "UNVERIFIED_LOCAL_SNAPSHOT",
    sourceConflict: false,
    reason: "UNVERIFIED_SNAPSHOT"
  };
}
function unverifiedContext(reason, rate = 0) {
  return {
    rate,
    included: false,
    reverseCharge: false,
    reason
  };
}
function applyVatToNetPrice(netPrice, options) {
  const sellerCountry = options.sellerCountry ?? getDefaultSellerCountry();
  const local = resolveLocalVatRate(options.marketId);
  const sellerLocal = resolveLocalVatRate(sellerCountry);
  if (local.vatRate == null || sellerLocal.vatRate == null) {
    const conflict = local.sourceConflict || sellerLocal.sourceConflict;
    return {
      taxContext: unverifiedContext(conflict ? "VAT_SOURCE_CONFLICT_UNRESOLVED" : "VAT_RATE_UNKNOWN"),
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      vatSource: conflict ? "LOCAL_SOURCE_CONFLICT" : "UNKNOWN"
    };
  }
  const taxContext = getVatContext({
    sellerCountry,
    buyerCountry: options.marketId,
    customerType: options.customerType ?? "B2C",
    vatId: options.vatId
  });
  const rate = taxContext.reverseCharge ? 0 : local.vatRate;
  const resolvedContext = {
    ...taxContext,
    rate: taxContext.reverseCharge ? 0 : rate,
    vatVerified: false,
    chargeable: false
  };
  if (resolvedContext.reverseCharge || resolvedContext.rate === 0) {
    return {
      taxContext: resolvedContext,
      customerNetPrice: roundMoney(netPrice),
      customerVat: 0,
      customerGrossPrice: roundMoney(netPrice),
      vatVerified: false,
      chargeable: false,
      liveTaxService: false,
      vatSource: local.source
    };
  }
  const { gross, vat } = grossFromNet(netPrice, resolvedContext.rate);
  return {
    taxContext: resolvedContext,
    customerNetPrice: roundMoney(netPrice),
    customerVat: vat,
    customerGrossPrice: gross,
    vatVerified: false,
    chargeable: false,
    liveTaxService: false,
    vatSource: local.source
  };
}

// lib/pricing-engine/rules.ts
function applyRoundingRule(grossPrice, options) {
  const rule = getRoundingRule(options.marketId, options.channel);
  const decimalDigits = getCurrencyDecimalDigits(options.currency);
  const mode = rule.mode ?? "none";
  if (mode === "none") return roundMoney(grossPrice, decimalDigits);
  const whole = Math.floor(grossPrice);
  const cents = grossPrice - whole;
  switch (mode) {
    case "psychological_99": {
      if (cents <= 0.99) return roundMoney(whole + 0.99, decimalDigits);
      return roundMoney(whole + 1 + 0.99, decimalDigits);
    }
    case "nearest_49": {
      const base = cents <= 0.49 ? whole + 0.49 : whole + 0.99;
      return roundMoney(base, decimalDigits);
    }
    case "nearest_19": {
      const base = cents <= 0.19 ? whole + 0.19 : cents <= 0.49 ? whole + 0.49 : whole + 0.99;
      return roundMoney(base, decimalDigits);
    }
    case "nearest": {
      const step = rule.step ?? 0.01;
      return roundMoney(Math.round(grossPrice / step) * step, decimalDigits);
    }
    default:
      return roundMoney(grossPrice, decimalDigits);
  }
}
function validatePriceBounds(customerNetPrice) {
  const bounds = getPriceBounds();
  if (customerNetPrice > bounds.maximumPrice) return "PRICE_TOO_HIGH";
  if (customerNetPrice < bounds.minimumPrice) return "REVIEW_REQUIRED";
  return "VALID";
}
function applyRoundingAndValidate(vatBreakdown, totalVariableCost, minimumMarginPercent, options) {
  const roundedGross = applyRoundingRule(vatBreakdown.customerGrossPrice, options);
  let customerNetPrice = vatBreakdown.customerNetPrice;
  let customerVat = vatBreakdown.customerVat;
  if (vatBreakdown.taxContext.rate > 0 && !vatBreakdown.taxContext.reverseCharge) {
    const { net, vat } = netFromGross(roundedGross, vatBreakdown.taxContext.rate);
    customerNetPrice = net;
    customerVat = vat;
  } else {
    customerNetPrice = roundedGross;
    customerVat = 0;
  }
  const buzzardContributionMargin = recalculateMarginAfterRounding(customerNetPrice, totalVariableCost);
  const netProfit = roundMoney(customerNetPrice - totalVariableCost);
  const minimumProfitAmount = options.minimumProfitAmount ?? 0.5;
  let pricingStatus = "VALID";
  if (buzzardContributionMargin < minimumMarginPercent) {
    pricingStatus = "BELOW_MINIMUM_MARGIN";
  }
  if (netProfit < minimumProfitAmount) {
    pricingStatus = "BELOW_MINIMUM_PROFIT";
  }
  const boundsStatus = validatePriceBounds(customerNetPrice);
  if (boundsStatus !== "VALID") pricingStatus = boundsStatus;
  return {
    customerGrossPrice: roundedGross,
    customerNetPrice,
    customerVat,
    buzzardContributionMargin,
    netProfit,
    pricingStatus
  };
}

// lib/pricing-engine/dynamic.ts
function isKnownPrice(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}
function floorNetPrice(input) {
  const marginFloor = input.minimumMarginPercent < 1 ? input.totalVariableCost / (1 - input.minimumMarginPercent) : input.totalVariableCost;
  const profitFloor = input.totalVariableCost + input.minimumProfitAmount;
  return roundMoney(Math.max(marginFloor, profitFloor, input.minimumPrice));
}
function applyDynamicPricing(input) {
  const base = roundMoney(input.baseNetPrice);
  const floor = floorNetPrice(input);
  const competitiveAnchor = isKnownPrice(input.lowestMarketPrice) ? input.lowestMarketPrice : isKnownPrice(input.competitorPrice) ? input.competitorPrice : isKnownPrice(input.marketAveragePrice) ? input.marketAveragePrice : void 0;
  if (competitiveAnchor == null) {
    return {
      customerNetPrice: base,
      applied: false,
      reason: "NO_LOCAL_COMPETITOR_OBSERVATION",
      competitorPrice: input.competitorPrice,
      marketAveragePrice: input.marketAveragePrice,
      lowestMarketPrice: input.lowestMarketPrice,
      livePriceWrite: false
    };
  }
  const undercutTarget = roundMoney(Math.max(0, competitiveAnchor - getMarketUndercutAmount()));
  let recommended = base;
  let reason = "BASE_PRICE_ALREADY_COMPETITIVE";
  if (undercutTarget < base) {
    recommended = undercutTarget;
    reason = "LOCAL_UNDERCUT_RECOMMENDATION";
  }
  if (recommended < floor) {
    recommended = floor;
    reason = "MINIMUM_PROFIT_FLOOR";
  }
  if (recommended > input.maximumPrice) {
    recommended = input.maximumPrice;
    reason = "MAXIMUM_PRICE_CAP";
  }
  recommended = roundMoney(recommended);
  return {
    customerNetPrice: recommended,
    applied: recommended !== base,
    reason,
    competitorPrice: input.competitorPrice,
    marketAveragePrice: input.marketAveragePrice,
    lowestMarketPrice: input.lowestMarketPrice,
    recommendedCompetitivePrice: recommended,
    livePriceWrite: false
  };
}

// lib/pricing-engine/observability.ts
var auditLog = [];
var MAX_AUDIT_ENTRIES = 500;
function recordPricingAudit(input, result, durationMs) {
  const entry = {
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: result.supplierOfferId,
    marketId: input.marketId,
    channel: input.channel,
    durationMs,
    pricingStatus: result.pricingStatus,
    calculatedPrice: result.customerGrossPrice,
    margin: result.buzzardContributionMargin,
    timestamp: result.calculatedAt
  };
  auditLog.push(entry);
  if (auditLog.length > MAX_AUDIT_ENTRIES) auditLog.shift();
  return entry;
}

// lib/pricing-engine/result.ts
var PRICING_ENGINE_LIVE = false;
var PRICING_ENGINE_DRY_RUN = true;
function pricingOk(data, code = "OK") {
  return {
    ok: true,
    code,
    live: PRICING_ENGINE_LIVE,
    dryRun: PRICING_ENGINE_DRY_RUN,
    data
  };
}
function pricingFail(code, error, data) {
  return {
    ok: false,
    code,
    live: PRICING_ENGINE_LIVE,
    dryRun: PRICING_ENGINE_DRY_RUN,
    data,
    error
  };
}
function getPricingEngineSafetyStatus() {
  return pricingOk({
    salesEnabled: false,
    stockBuy: "BLOCKED",
    livePriceWrite: false,
    liveTaxService: false,
    vatChargeable: false,
    realMoneyMovement: false
  });
}

// lib/pricing-engine/price.ts
function failedTaxContext() {
  return { rate: 0, included: false, reverseCharge: false, reason: "FAILED" };
}
function calculatePrice(input) {
  const started = Date.now();
  const calculatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const market = getMarket(input.marketId);
  if (!market) {
    const result2 = buildFailedResult(input, "MISSING_MARKET", calculatedAt);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const marketCurrency = input.currency ?? market.currency;
  const bounds = getPriceBounds();
  const minimumProfitEur = input._testOverrides?.minimumProfitAmount ?? getMinimumProfitAmount();
  const convertedMinimumProfit = convertCurrency(minimumProfitEur, "EUR", marketCurrency);
  if (convertedMinimumProfit == null) {
    const result2 = buildFailedResult(input, "MISSING_CURRENCY", calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const minimumProfitAmount = convertedMinimumProfit;
  if (!input.supplierOffer) {
    const result2 = buildFailedResult(input, "NO_SUPPLIER_OFFER", calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  if (input.supplierOffer.stock <= 0) {
    const result2 = buildFailedResult(input, "OUT_OF_STOCK", calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const supplierCost = resolveSupplierCost(input, marketCurrency);
  if (!supplierCost.valid) {
    const status = supplierCost.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_COST";
    const result2 = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const shipping = resolveShippingCost({
    productId: input.productId,
    marketId: input.marketId,
    supplierId: input.supplierId,
    targetCurrency: marketCurrency,
    override: input.knownShippingCost ?? input._testOverrides?.shippingCost
  });
  if (!shipping.valid) {
    const status = shipping.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_SHIPPING_COST";
    const result2 = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const feeBase = roundMoney(supplierCost.convertedNetPrice + shipping.shippingCost);
  const fees = resolveFees({
    channel: input.channel,
    marketId: input.marketId,
    categoryId: input.categoryId,
    paymentMethod: input.paymentMethod,
    feeBaseAmount: feeBase,
    currency: marketCurrency
  });
  if (!fees.valid) {
    const status = fees.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_FEES";
    const result2 = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const reserves = calculateReturnReserves(
    supplierCost.convertedNetPrice,
    input.categoryId,
    marketCurrency
  );
  if (!reserves.valid) {
    const status = reserves.reason === "MISSING_CURRENCY" ? "MISSING_CURRENCY" : "MISSING_RETURN_RESERVE";
    const result2 = buildFailedResult(input, status, calculatedAt, marketCurrency);
    recordPricingAudit(input, result2, Date.now() - started);
    return result2;
  }
  const totalVariableCost = roundMoney(
    feeBase + fees.totalFees + reserves.returnCostReserve + reserves.refundCostReserve
  );
  const marginCalc = calculateContributionMargin(totalVariableCost, {
    marketId: input.marketId,
    categoryId: input.categoryId,
    channel: input.channel,
    marketplaceId: input.channel,
    supplierId: input.supplierId,
    targetMarginPercent: input._testOverrides?.targetMarginPercent,
    minimumMarginPercent: input._testOverrides?.minimumMarginPercent,
    minimumProfitAmount,
    minimumPrice: bounds.minimumPrice,
    maximumPrice: bounds.maximumPrice
  });
  const dynamic = applyDynamicPricing({
    baseNetPrice: marginCalc.customerNetPrice,
    totalVariableCost,
    minimumMarginPercent: marginCalc.minimumMarginPercent,
    minimumProfitAmount,
    minimumPrice: bounds.minimumPrice,
    maximumPrice: bounds.maximumPrice,
    competitorPrice: input.competitorPrice,
    marketAveragePrice: input.marketAveragePrice,
    lowestMarketPrice: input.lowestMarketPrice
  });
  const vatBreakdown = applyVatToNetPrice(dynamic.customerNetPrice, {
    marketId: input.marketId,
    sellerCountry: input.sellerCountry,
    customerType: input.customerType
  });
  const postRound = applyRoundingAndValidate(
    vatBreakdown,
    totalVariableCost,
    marginCalc.minimumMarginPercent,
    {
      marketId: input.marketId,
      channel: input.channel,
      currency: marketCurrency,
      minimumProfitAmount
    }
  );
  let pricingStatus = marginCalc.pricingStatus;
  if (pricingStatus === "VALID" && postRound.pricingStatus !== "VALID") {
    pricingStatus = postRound.pricingStatus;
  } else if (postRound.pricingStatus !== "VALID") {
    pricingStatus = postRound.pricingStatus;
  }
  if (dynamic.applied && pricingStatus === "VALID") {
    if (postRound.netProfit < minimumProfitAmount) pricingStatus = "BELOW_MINIMUM_PROFIT";
    if (postRound.buzzardContributionMargin < marginCalc.minimumMarginPercent) {
      pricingStatus = "BELOW_MINIMUM_MARGIN";
    }
  }
  const result = {
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId ?? input.supplierOffer.supplierSku,
    marketId: input.marketId,
    channel: input.channel,
    currency: marketCurrency,
    supplierNetPrice: supplierCost.supplierNetPrice,
    supplierGrossPrice: supplierCost.supplierGrossPrice,
    supplierCurrency: supplierCost.supplierCurrency,
    shippingCost: shipping.shippingCost,
    shippingCurrency: shipping.shippingCurrency,
    paymentFee: fees.paymentFee,
    marketplaceFee: fees.marketplaceFee,
    marketplaceFixedFee: fees.marketplaceFixedFee,
    returnCostReserve: reserves.returnCostReserve,
    refundCostReserve: reserves.refundCostReserve,
    otherVariableCosts: 0,
    taxContext: vatBreakdown.taxContext,
    vatVerified: vatBreakdown.vatVerified,
    chargeable: false,
    live: false,
    dryRun: true,
    targetMarginPercent: marginCalc.targetMarginPercent,
    minimumMarginPercent: marginCalc.minimumMarginPercent,
    minimumProfitAmount,
    maximumPrice: bounds.maximumPrice,
    minimumPrice: bounds.minimumPrice,
    customerNetPrice: postRound.customerNetPrice,
    customerVat: postRound.customerVat,
    customerGrossPrice: postRound.customerGrossPrice,
    buzzardContributionMargin: postRound.buzzardContributionMargin,
    netProfit: postRound.netProfit,
    pricingStatus,
    calculatedAt,
    totalVariableCost,
    competitivePricing: {
      competitorPrice: input.competitorPrice,
      marketAveragePrice: input.marketAveragePrice,
      lowestMarketPrice: input.lowestMarketPrice,
      recommendedCompetitivePrice: dynamic.recommendedCompetitivePrice,
      applied: dynamic.applied,
      reason: dynamic.reason
    }
  };
  recordPricingAudit(input, result, Date.now() - started);
  return result;
}
function buildFailedResult(input, status, calculatedAt, currency = "EUR") {
  return {
    productId: input.productId,
    supplierId: input.supplierId,
    supplierOfferId: input.supplierOfferId,
    marketId: input.marketId,
    channel: input.channel,
    currency,
    supplierNetPrice: 0,
    supplierGrossPrice: 0,
    supplierCurrency: input.supplierOffer?.currency ?? "",
    shippingCost: 0,
    shippingCurrency: currency,
    paymentFee: 0,
    marketplaceFee: 0,
    marketplaceFixedFee: 0,
    returnCostReserve: 0,
    refundCostReserve: 0,
    otherVariableCosts: 0,
    taxContext: failedTaxContext(),
    vatVerified: false,
    chargeable: false,
    live: false,
    dryRun: true,
    targetMarginPercent: 0,
    minimumMarginPercent: 0,
    minimumProfitAmount: getMinimumProfitAmount(),
    maximumPrice: 0,
    minimumPrice: 0,
    customerNetPrice: 0,
    customerVat: 0,
    customerGrossPrice: 0,
    buzzardContributionMargin: 0,
    netProfit: 0,
    pricingStatus: status,
    calculatedAt,
    totalVariableCost: 0
  };
}
function toQuote(result) {
  return {
    currency: result.currency,
    net: result.customerNetPrice,
    vat: result.customerVat,
    gross: result.customerGrossPrice,
    chargeable: false,
    vatVerified: result.vatVerified,
    vatRate: result.taxContext.rate,
    liveTaxService: false,
    pricingStatus: result.pricingStatus,
    breakdown: result
  };
}
function quotePrice(input) {
  const result = calculatePrice(input);
  const quote = toQuote(result);
  if (result.pricingStatus !== "VALID") {
    return pricingFail(result.pricingStatus, result.pricingStatus, quote);
  }
  return pricingOk(quote, "QUOTE_READY");
}

// lib/pricing-engine/countryQuote.ts
function quotePriceForCountry(input) {
  if (input.liveFx === true) {
    return pricingFail(
      "EXTERNAL ACCESS REQUIRED",
      "Live FX is refused; pricing engine uses local fixture rates only"
    );
  }
  const countryCode = String(input.countryCode || input.marketId || "").trim().toUpperCase();
  const market = getMarket(countryCode);
  if (!market) {
    return pricingFail("MISSING_MARKET", "MISSING_MARKET");
  }
  const localCurrency = market.currency;
  const requestedCurrency = String(input.currency || localCurrency).toUpperCase();
  const supplierCurrency = String(input.supplierOffer?.currency || "").toUpperCase();
  if (supplierCurrency) {
    const supplierFx = convertCurrencyRefusingLiveFx(
      Number(input.supplierOffer.supplierPrice) || 0,
      supplierCurrency,
      requestedCurrency
    );
    if (!supplierFx.ok) {
      return pricingFail(supplierFx.code ?? "MISSING_CURRENCY", supplierFx.error ?? "MISSING_CURRENCY");
    }
  }
  if (requestedCurrency !== localCurrency) {
    const marketFx = convertCurrencyRefusingLiveFx(1, localCurrency, requestedCurrency);
    if (!marketFx.ok) {
      return pricingFail(marketFx.code ?? "MISSING_CURRENCY", marketFx.error ?? "MISSING_CURRENCY");
    }
  }
  const quoted = quotePrice({
    ...input,
    marketId: countryCode,
    currency: requestedCurrency
  });
  const vat = resolveLocalVatRate(countryCode);
  const quote = quoted.data;
  if (!quote) {
    return pricingFail(quoted.code ?? "QUOTE_FAILED", quoted.error ?? "QUOTE_FAILED");
  }
  const countryQuote = {
    ...quote,
    vatVerified: false,
    chargeable: false,
    countryCode,
    localCurrency,
    liveFx: false,
    fxSource: requestedCurrency === (supplierCurrency || requestedCurrency) && requestedCurrency === localCurrency ? "IDENTITY" : "LOCAL_FIXTURE_RATES",
    vatSourceConflict: vat.sourceConflict,
    marketplacePayload: buildMarketplacePricePayload(quote, {
      sku: input.supplierOfferId ?? input.supplierOffer?.supplierSku,
      countryCode
    })
  };
  if (!quoted.ok) {
    return pricingFail(quoted.code ?? quote.pricingStatus, quoted.error ?? quote.pricingStatus, countryQuote);
  }
  return pricingOk(countryQuote, "QUOTE_READY");
}

// lib/pricing-engine/snapshotStore.ts
var import_module = module.require("module");
var import_fs = __toESM(module.require("fs"));
var import_os = __toESM(module.require("os"));
var import_path = __toESM(module.require("path"));

// lib/pricing-engine/snapshot.ts
function createPriceSnapshot(result) {
  return {
    snapshotId: `price_${result.productId}_${result.marketId}_${result.channel}_${Date.now()}`,
    productId: result.productId,
    supplierId: result.supplierId,
    supplierOfferId: result.supplierOfferId,
    marketId: result.marketId,
    channel: result.channel,
    currency: result.currency,
    supplierCost: result.supplierNetPrice,
    shippingCost: result.shippingCost,
    marketplaceFee: result.marketplaceFee,
    paymentFee: result.paymentFee,
    returnCostReserve: result.returnCostReserve,
    refundCostReserve: result.refundCostReserve,
    otherVariableCosts: result.otherVariableCosts,
    taxContext: result.taxContext,
    vatVerified: result.vatVerified,
    chargeable: false,
    customerNetPrice: result.customerNetPrice,
    customerVat: result.customerVat,
    customerGrossPrice: result.customerGrossPrice,
    buzzardContributionMargin: result.buzzardContributionMargin,
    calculatedAt: result.calculatedAt,
    capturedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// lib/pricing-engine/snapshotStore.ts
function resolveIsolatedStoreModule() {
  const candidates = [
    import_path.default.join(process.cwd(), "server/lib/finalWave/isolatedStore.js"),
    import_path.default.join(process.cwd(), "../server/lib/finalWave/isolatedStore.js"),
    import_path.default.join(process.cwd(), "lib/pricing-engine/../../server/lib/finalWave/isolatedStore.js")
  ];
  for (const candidate of candidates) {
    if (import_fs.default.existsSync(candidate)) return candidate;
  }
  throw new Error("ISOLATED_STORE_UNAVAILABLE");
}
function openIsolatedStore(filePath) {
  const modulePath = resolveIsolatedStoreModule();
  const require2 = (0, import_module.createRequire)(modulePath);
  const loaded = require2(modulePath);
  return loaded.openIsolatedStore(filePath);
}
var DEFAULT_PRICING_SNAPSHOT_STORE = import_path.default.join(
  import_os.default.tmpdir(),
  "buzzard-final-c293-g04-pricing-quotes.sqlite"
);
function resolveStorePath(storePath) {
  return storePath || process.env.BUZZARD_FINAL_WAVE_PRICING_STORE || DEFAULT_PRICING_SNAPSHOT_STORE;
}
function withStore(storePath, fn) {
  const db = openIsolatedStore(resolveStorePath(storePath));
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS quote_snapshots (
        snapshot_id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        market_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        currency TEXT NOT NULL,
        payload TEXT NOT NULL,
        captured_at TEXT NOT NULL
      )
    `);
    return fn(db);
  } finally {
    db.close();
  }
}
function persistQuoteSnapshot(result, storePath) {
  const snapshot = createPriceSnapshot(result);
  withStore(storePath, (db) => {
    db.prepare(
      `INSERT OR REPLACE INTO quote_snapshots
        (snapshot_id, product_id, market_id, channel, currency, payload, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      snapshot.snapshotId,
      snapshot.productId,
      snapshot.marketId,
      snapshot.channel,
      snapshot.currency,
      JSON.stringify({
        ...snapshot,
        live: false,
        dryRun: true,
        chargeable: false,
        vatVerified: false,
        published: false
      }),
      snapshot.capturedAt
    );
  });
  return { ok: true, live: false, dryRun: true, snapshot };
}
function readQuoteSnapshot(snapshotId, storePath) {
  return withStore(storePath, (db) => {
    const row = db.prepare(`SELECT payload FROM quote_snapshots WHERE snapshot_id = ?`).get(snapshotId);
    if (!row?.payload) {
      return { ok: false, live: false, dryRun: true };
    }
    const snapshot = JSON.parse(String(row.payload));
    return {
      ok: true,
      live: false,
      dryRun: true,
      snapshot: { ...snapshot, chargeable: false, published: false }
    };
  });
}

// lib/pricing-engine/security.ts
function validatePricingRequest(input) {
  if (!input.productId?.trim()) return { valid: false, reason: "PRODUCT_ID_MISSING" };
  if (!input.supplierId?.trim()) return { valid: false, reason: "SUPPLIER_ID_MISSING" };
  if (!input.marketId?.trim()) return { valid: false, reason: "MARKET_ID_MISSING" };
  if (!input.channel?.trim()) return { valid: false, reason: "CHANNEL_MISSING" };
  return { valid: true };
}

// lib/pricing-engine/finalWaveRuntime.ts
var SERVER_LOCKED_TRUE = ["chargeable", "vatVerified", "published", "live"];
var CLIENT_FORBIDDEN_WRITES = [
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
  "_testOverrides"
];
function asBoolean(value) {
  return value === true || value === "true" || value === "1";
}
function normalizeRequest(raw) {
  const supplierOfferRaw = raw.supplierOffer && typeof raw.supplierOffer === "object" ? raw.supplierOffer : {};
  const supplierPrice = Number(
    supplierOfferRaw.supplierPrice ?? raw.supplierPrice ?? raw.supplierCost
  );
  const stock = Number(supplierOfferRaw.stock ?? raw.stock ?? 1);
  const currency = String(supplierOfferRaw.currency ?? raw.supplierCurrency ?? raw.currency ?? "EUR");
  return {
    productId: String(raw.productId ?? ""),
    supplierId: String(raw.supplierId ?? ""),
    supplierOfferId: raw.supplierOfferId ? String(raw.supplierOfferId) : void 0,
    marketId: String(raw.marketId ?? raw.countryCode ?? ""),
    countryCode: String(raw.countryCode ?? raw.marketId ?? ""),
    channel: String(raw.channel ?? "direct"),
    currency: raw.currency ? String(raw.currency) : void 0,
    customerType: raw.customerType === "B2B" ? "B2B" : "B2C",
    paymentMethod: raw.paymentMethod,
    categoryId: raw.categoryId ? String(raw.categoryId) : void 0,
    sellerCountry: raw.sellerCountry ? String(raw.sellerCountry) : void 0,
    knownShippingCost: raw.knownShippingCost == null || raw.knownShippingCost === "" ? void 0 : Number(raw.knownShippingCost),
    competitorPrice: raw.competitorPrice == null ? void 0 : Number(raw.competitorPrice),
    marketAveragePrice: raw.marketAveragePrice == null ? void 0 : Number(raw.marketAveragePrice),
    lowestMarketPrice: raw.lowestMarketPrice == null ? void 0 : Number(raw.lowestMarketPrice),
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
      lastUpdated: String(supplierOfferRaw.lastUpdated ?? (/* @__PURE__ */ new Date()).toISOString()),
      supplierSku: supplierOfferRaw.supplierSku ? String(supplierOfferRaw.supplierSku) : raw.sku ? String(raw.sku) : void 0
    }
  };
}
function envelope(ok, extra = {}) {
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
    chargeable: false
  };
}
function handleFinalWavePricingQuote(raw = {}) {
  for (const field of CLIENT_FORBIDDEN_WRITES) {
    if (Object.prototype.hasOwnProperty.call(raw, field)) {
      return envelope(false, {
        code: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
        error: "PRICING_FIELDS_NOT_CLIENT_WRITABLE"
      });
    }
  }
  for (const field of SERVER_LOCKED_TRUE) {
    if (asBoolean(raw[field])) {
      return envelope(false, {
        code: "PRICING_FIELDS_NOT_CLIENT_WRITABLE",
        error: "PRICING_FIELDS_NOT_CLIENT_WRITABLE"
      });
    }
  }
  const input = normalizeRequest(raw);
  const validation = validatePricingRequest({
    productId: input.productId,
    supplierId: input.supplierId,
    marketId: input.countryCode || input.marketId,
    channel: input.channel,
    currency: input.currency
  });
  if (!validation.valid) {
    return envelope(false, { code: validation.reason, error: validation.reason });
  }
  const quoted = quotePriceForCountry(input);
  const safety = getPricingEngineSafetyStatus();
  if (!quoted.ok || !quoted.data) {
    return envelope(false, {
      code: quoted.code,
      error: quoted.error,
      data: quoted.data ?? null,
      safety: safety.data
    });
  }
  let snapshotId;
  if (input.persistSnapshot !== false) {
    try {
      const persisted = persistQuoteSnapshot(quoted.data.breakdown);
      snapshotId = persisted.snapshot.snapshotId;
    } catch (error) {
      return envelope(false, {
        code: "SNAPSHOT_STORE_FAILED",
        error: error instanceof Error ? error.message : "SNAPSHOT_STORE_FAILED",
        data: quoted.data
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
        published: false
      }
    },
    safety: safety.data
  });
}
function handleFinalWavePricingSnapshot(snapshotId, storePath) {
  const read = readQuoteSnapshot(snapshotId, storePath);
  return envelope(read.ok, {
    code: read.ok ? "SNAPSHOT_FOUND" : "SNAPSHOT_NOT_FOUND",
    data: read.snapshot ?? null
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handleFinalWavePricingQuote,
  handleFinalWavePricingSnapshot
});
