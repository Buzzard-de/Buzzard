import { notFound } from "next/navigation";
import HomePageContent from "@/components/HomePageContent";
import { localeFromPrefix } from "@/lib/i18n/detect";
import { localeRouteParams } from "@/lib/i18n/localeStaticParams";

export function generateStaticParams() {
  return localeRouteParams();
}

export const dynamicParams = false;

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!localeFromPrefix(locale)) notFound();
  return <HomePageContent />;
}
