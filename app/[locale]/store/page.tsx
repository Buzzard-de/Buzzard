import Page from "@/app/store/page";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export { metadata } from "@/app/store/page";
export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default Page;
