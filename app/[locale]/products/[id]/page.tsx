import Page, { generateMetadata as legacyMetadata } from "@/app/products/[id]/page";
import { getLegacyProductParams } from "@/lib/products";
import { SUPPORTED_LOCALES } from "@/lib/i18n/types";

export async function generateStaticParams() {
  const ids = getLegacyProductParams();
  return SUPPORTED_LOCALES.flatMap((locale) => ids.map((entry) => ({ locale, id: entry.id })));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  return legacyMetadata({ params: Promise.resolve({ id }) });
}

export default async function LocaleLegacyProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  return Page({ params: Promise.resolve({ id }) });
}
