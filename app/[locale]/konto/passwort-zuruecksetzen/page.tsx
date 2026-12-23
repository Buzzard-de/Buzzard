import Page from "@/app/konto/passwort-zuruecksetzen/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
