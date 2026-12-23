import Page from "@/app/datenschutz/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export { metadata } from "@/app/datenschutz/page";
export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
