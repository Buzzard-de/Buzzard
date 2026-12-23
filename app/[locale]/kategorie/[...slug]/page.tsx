import Page, { generateMetadata as categoryMetadata } from "@/app/kategorie/[...slug]/page";
import { getAllCategoryStaticParams } from "@/lib/categories";
import { getKfzStaticParams } from "@/lib/categories/kfzTree";
import { SUPPORTED_LOCALES } from "@/lib/i18n/types";

export async function generateStaticParams() {
  const slugs = [...getAllCategoryStaticParams(), ...getKfzStaticParams()];
  return SUPPORTED_LOCALES.flatMap((locale) => slugs.map((entry) => ({ locale, slug: entry.slug })));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { slug } = await params;
  return categoryMetadata({ params: Promise.resolve({ slug }) });
}

export default async function LocaleCategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
}) {
  const { slug } = await params;
  return Page({ params: Promise.resolve({ slug }) });
}
