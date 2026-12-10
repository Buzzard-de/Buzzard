import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ProductList from "@/components/ProductList";
import KfzPartsBrowse from "@/components/KfzPartsBrowse";
import { BreadcrumbNav, CategoryDocumentMeta, CategoryName, KfzDocumentMeta, KfzName, Tx } from "@/components/category/CategoryText";
import JsonLd from "@/components/seo/JsonLd";
import {
  categoryHref,
  findCategoryBySlugPath,
  getAllCategoryStaticParams,
  getCategoryBreadcrumb,
  getCategoryLabel,
  DEFAULT_LOCALE,
} from "@/lib/categories";
import {
  getKfzMains,
  getKfzStaticParams,
  isKfzSlugPath,
  parseKfzSlugPath,
  getShopL2Href,
  getKfzCompetitors,
  getCompetitorLabel,
  getKfzL3Href,
} from "@/lib/categories/kfzTree";
import { translate } from "@/lib/i18n/translations";
import { buildCategoryMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, categoryBreadcrumbItems, categoryCollectionSchema } from "@/lib/seo/structured-data";

interface CategoryPageProps {
  params: Promise<{ slug: string[] }>;
}

export async function generateStaticParams() {
  return [...getAllCategoryStaticParams(), ...getKfzStaticParams()];
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (isKfzSlugPath(slug)) {
    const { main } = parseKfzSlugPath(slug);
    if (main) {
      return { title: translate(DEFAULT_LOCALE, "category.metaKfz").replaceAll("{name}", main.name_de) };
    }
    return { title: translate(DEFAULT_LOCALE, "category.metaKfzIndex") };
  }
  const category = findCategoryBySlugPath(slug.join("/"));
  if (!category) {
    return { title: translate(DEFAULT_LOCALE, "category.metaMissing") };
  }
  return buildCategoryMetadata(category, DEFAULT_LOCALE);
}

function KfzBrowsePage({ slug }: { slug: string[] }) {
  const { main } = parseKfzSlugPath(slug);

  if (!main && slug.length > 2) {
    return (
      <section className="shop-page">
        <div className="shop-empty">
          <h1><Tx k="category.kfzNotFound" /></h1>
          <Link href="/kategorie/automotive/kfz/" className="shop-btn-primary"><Tx k="category.kfzBack" /></Link>
        </div>
      </section>
    );
  }

  if (main) {
    const shopHref = getShopL2Href(main);
    const activeCompetitors = main.active_competitors ?? [];
    return (
      <section className="page-hero">
        <div className="page-hero-inner">
          <BreadcrumbNav>
            <Link href="/"><Tx k="category.home" /></Link>
            <span><span>/</span><Link href="/kategorie/automotive/"><CategoryName id="cat-05" /></Link></span>
            <span><span>/</span><Link href="/kategorie/automotive/kfz/"><Tx k="category.kfzTree" /></Link></span>
            <span><span>/</span><span><KfzName name={main.name_de} /></span></span>
          </BreadcrumbNav>
          <KfzDocumentMeta name={main.name_de} code={main.kfz_id} />
          <h1>
            <span className="kfz-parts-id">{main.kfz_id}</span> <KfzName name={main.name_de} />
          </h1>
          <p>
            <Tx k="category.kfzSubCount" vars={{ count: main.subcategory_count }} />
            {main.l3_count ? (
              <>
                {" · "}
                <Tx k="category.kfzGroups" vars={{ count: main.l3_count }} />
              </>
            ) : null}
            {" · "}
            <KfzName name={main.kfz_name} />
          </p>
          {shopHref && (
            <p>
              <Tx k="category.kfzShopArea" />:{" "}
              <Link href={shopHref}>{main.shop_l2_id ? <CategoryName id={main.shop_l2_id} /> : null}</Link>
            </p>
          )}
          {activeCompetitors.length > 0 && (
            <p className="kfz-competitor-strip">
              <Tx k="category.kfzCompetitors" />:{" "}
              {activeCompetitors.map((id) => (
                <span key={id} className="kfz-competitor-badge">{getCompetitorLabel(id)}</span>
              ))}
            </p>
          )}
        </div>
        <section className="subpage-content kfz-l3-section">
          {main.subcategories.map((sub) => (
            <article key={sub.kfz_id} className="kfz-l3-group">
              <h3><span className="kfz-parts-id">{sub.kfz_id}</span> <KfzName name={sub.kfz_name} /></h3>
              {sub.children && sub.children.length > 0 ? (
                <div className="category-children-grid">
                  {sub.children.map((child) => (
                    <Link
                      key={child.kfz_id}
                      href={getKfzL3Href(main, child)}
                      className="category-child-card"
                    >
                      <strong>{child.kfz_id}</strong> <KfzName name={child.kfz_name} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="kfz-parts-meta"><Tx k="category.kfzNone" /></p>
              )}
            </article>
          ))}
        </section>
        {shopHref && (
          <section className="subpage-content products-page-layout">
            <Suspense fallback={<div className="products-grid layout-tablet-safe" />}>
              <ProductList categorySlug={`automotive/${main.shop_l2_slug}`} />
            </Suspense>
          </section>
        )}
      </section>
    );
  }

  return (
    <>
      <section className="page-hero">
        <div className="page-hero-inner">
          <BreadcrumbNav>
            <Link href="/"><Tx k="category.home" /></Link>
            <span><span>/</span><Link href="/kategorie/automotive/"><CategoryName id="cat-05" /></Link></span>
            <span><span>/</span><span><Tx k="category.kfzTree" /></span></span>
          </BreadcrumbNav>
          <h1><Tx k="category.kfzTree" /></h1>
          <p>
            <Tx k="category.kfzIntro" vars={{ count: getKfzMains().length }} />
            {getKfzCompetitors().length > 0 && (
              <>
                {" · "}
                <Tx k="category.kfzCompetitorCount" vars={{ count: getKfzCompetitors().length }} />
              </>
            )}
          </p>
          <Link href="/kategorie/automotive/" className="shop-btn-secondary">
            <Tx k="category.kfzShopLink" />
          </Link>
        </div>
      </section>
      <KfzPartsBrowse />
    </>
  );
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;

  if (isKfzSlugPath(slug)) {
    return <KfzBrowsePage slug={slug} />;
  }

  const category = findCategoryBySlugPath(slug.join("/"));

  if (!category) {
    return (
      <section className="shop-page">
        <div className="shop-empty">
          <h1><Tx k="category.notFound" /></h1>
          <Link href="/" className="shop-btn-primary"><Tx k="category.backHome" /></Link>
        </div>
      </section>
    );
  }

  const breadcrumb = getCategoryBreadcrumb(category.id);
  const name = getCategoryLabel(category, DEFAULT_LOCALE);
  const children = category.children ?? [];
  const description = translate(DEFAULT_LOCALE, "category.metaDescription").replaceAll("{name}", name);

  return (
    <>
      <JsonLd data={breadcrumbSchema(categoryBreadcrumbItems(breadcrumb, DEFAULT_LOCALE))} />
      <JsonLd data={categoryCollectionSchema(category, DEFAULT_LOCALE, description)} />
      <section className="page-hero">
        <div className="page-hero-inner">
          <BreadcrumbNav>
            <Link href="/"><Tx k="category.home" /></Link>
            {breadcrumb.map((crumb, index) => (
              <span key={crumb.id}>
                <span>/</span>
                {index === breadcrumb.length - 1 ? (
                  <span><CategoryName id={crumb.id} /></span>
                ) : (
                  <Link href={categoryHref(crumb)}><CategoryName id={crumb.id} /></Link>
                )}
              </span>
            ))}
          </BreadcrumbNav>
          <CategoryDocumentMeta id={category.id} crumbIds={breadcrumb.map((crumb) => crumb.id)} />
          <h1><CategoryName id={category.id} /></h1>
          {children.length > 0 && (
            <p><Tx k="category.subAvailable" vars={{ count: children.length }} /></p>
          )}
        </div>
      </section>

      {children.length > 0 && (
        <section className="subpage-content category-children-grid">
          {children.map((child) => (
            <Link key={child.id} href={categoryHref(child)} className="category-child-card">
              <CategoryName id={child.id} />
            </Link>
          ))}
        </section>
      )}

      {category.id === "cat-05" && <KfzPartsBrowse compact />}

      <section className="subpage-content products-page-layout">
        <Suspense fallback={<div className="products-grid layout-tablet-safe" />}>
          <ProductList categorySlug={slug.join("/")} />
        </Suspense>
      </section>
    </>
  );
}
