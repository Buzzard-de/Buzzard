import type { Metadata } from "next";
import ProductDetailLoader from "@/components/ProductDetailLoader";
import {
  getProductBySlug,
  getProductStaticParams,
} from "@/lib/products";
import { buildProductMetadata } from "@/lib/seo/metadata";
import { translate } from "@/lib/i18n/translations";
import { DEFAULT_LOCALE } from "@/lib/categories";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getProductStaticParams();
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: translate(DEFAULT_LOCALE, "product.metaMissing") };
  return buildProductMetadata(product);
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  return <ProductDetailLoader slug={slug} staticProduct={product} />;
}
