import Page from "@/app/impressum/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export { metadata } from "@/app/impressum/page";
export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
