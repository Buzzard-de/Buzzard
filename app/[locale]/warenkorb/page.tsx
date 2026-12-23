import Page from "@/app/warenkorb/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export { metadata } from "@/app/warenkorb/page";
export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
