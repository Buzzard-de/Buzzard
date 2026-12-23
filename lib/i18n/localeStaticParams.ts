import { SUPPORTED_LOCALES } from "./types";

export function localeRouteParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}
