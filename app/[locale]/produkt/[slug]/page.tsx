import Page, { generateMetadata as productMetadata } from "@/app/produkt/[slug]/page";
import { getProductStaticParams } from "@/lib/products";
import { SUPPORTED_LOCALES } from "@/lib/i18n/types";

export async function generateStaticParams() {
  const slugs = getProductStaticParams();
  return SUPPORTED_LOCALES.flatMap((locale) => slugs.map((entry) => ({ locale, slug: entry.slug })));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  return productMetadata({ params: Promise.resolve({ slug }) });
}

export default async function LocaleProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  return Page({ params: Promise.resolve({ slug }) });
}
