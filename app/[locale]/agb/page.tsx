import Page from "@/app/agb/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export { metadata } from "@/app/agb/page";
export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
